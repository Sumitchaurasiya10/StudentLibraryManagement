import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/database';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_signing_key_change_in_production';

export interface UserPayload {
  id: string;
  tenantId?: string | null;
  roleId: string;
  name: string;
  email: string;
  role: string;
  branchId?: string | null;
  permissions: string[];
}

// Extend express Request interface
declare global {
  namespace Express {
    interface Request {
      user?: UserPayload;
      tenantId?: string;
    }
  }
}

// In-memory tenant lookup cache to prevent redundant DB hits on every request
interface CachedTenant {
  id: string;
  subdomain: string;
  plan_tier: string;
  status: string;
  cachedAt: number;
}
const tenantCache = new Map<string, CachedTenant>();
const TENANT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes TTL

export const clearTenantCache = (identifier?: string) => {
  if (identifier) {
    tenantCache.delete(identifier.toLowerCase());
  } else {
    tenantCache.clear();
  }
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Middleware to resolve the tenant from request headers or query params.
 * Uses in-memory caching to eliminate redundant database round-trips.
 */
export const tenantResolver = async (req: Request, res: Response, next: NextFunction) => {
  // Allow platform-level routes to bypass mandatory X-Tenant-ID header
  if (req.path.startsWith('/platform') || req.path.startsWith('/auth/platform')) {
    return next();
  }

  let xTenantId = (req.headers['x-tenant-id'] as string) || (req.query.tenant as string);

  if (!xTenantId || xTenantId === 'undefined' || xTenantId === 'null' || xTenantId.trim() === '') {
    xTenantId = 'demo';
  }

  const cacheKey = xTenantId.toLowerCase().trim();
  const now = Date.now();
  const cached = tenantCache.get(cacheKey);

  if (cached && (now - cached.cachedAt < TENANT_CACHE_TTL_MS)) {
    if (cached.status && cached.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Organization account is currently ${cached.status}. Please contact platform support.`
      });
    }
    req.tenantId = cached.id;
    return next();
  }

  try {
    // Fast path: use primary key index for UUID, or unique index for subdomain
    const isUuid = UUID_REGEX.test(cacheKey);
    const sql = isUuid
      ? 'SELECT id, subdomain, plan_tier, status FROM tenants WHERE id = $1'
      : 'SELECT id, subdomain, plan_tier, status FROM tenants WHERE subdomain = $1';

    const tenantResult = await query(sql, [isUuid ? cacheKey : cacheKey]);

    if (tenantResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Tenant not found for identifier: '${xTenantId}'`
      });
    }

    const tenant = tenantResult.rows[0];

    // Store in cache under both ID and subdomain
    const cachedEntry: CachedTenant = {
      id: tenant.id,
      subdomain: tenant.subdomain,
      plan_tier: tenant.plan_tier,
      status: tenant.status,
      cachedAt: now
    };
    tenantCache.set(tenant.id.toLowerCase(), cachedEntry);
    tenantCache.set(tenant.subdomain.toLowerCase(), cachedEntry);

    if (tenant.status && tenant.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Organization account is currently ${tenant.status}. Please contact platform support.`
      });
    }

    req.tenantId = tenant.id;
    next();
  } catch (error) {
    console.error('Error resolving tenant:', error);
    res.status(500).json({
      success: false,
      message: 'Internal Server Error: Failed to resolve tenant context.'
    });
  }
};

/**
 * Middleware to verify the JWT access token.
 */
export const authenticateJWT = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Missing access token.'
    });
  }

  const token = authHeader.split(' ')[1];

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Invalid or expired access token.'
      });
    }

    const payload = decoded as UserPayload;

    // For non-platform users, bind req.tenantId to payload.tenantId to guarantee isolated, mismatch-free tenant execution
    const isPlatformAdmin = payload.role === 'Platform Admin' || payload.permissions?.includes('platform:manage');
    if (!isPlatformAdmin && payload.tenantId) {
      req.tenantId = payload.tenantId;
    }

    req.user = payload;
    next();
  });
};

/**
 * Middleware strictly restricting access to Platform Admins.
 */
export const requirePlatformAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthorized.' });
  }

  const isPlatformAdmin = req.user.role === 'Platform Admin' || req.user.permissions?.includes('platform:manage');

  if (!isPlatformAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Platform Admin privileges required.'
    });
  }

  next();
};

/**
 * Middleware ensuring Client Admin / users can only operate on their own organization.
 */
export const requireOrganizationAccess = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthorized.' });
  }

  // Platform Admin bypasses tenant isolation constraints
  if (req.user.role === 'Platform Admin' || req.user.permissions?.includes('platform:manage')) {
    return next();
  }

  const targetTenantId = req.params.tenantId || req.body.tenant_id || req.query.tenantId;

  if (targetTenantId && targetTenantId !== req.user.tenantId) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: You cannot access data belonging to another organization.'
    });
  }

  next();
};

/**
 * Middleware ensuring Branch Admin can only operate on their assigned branch.
 */
export const requireBranchAccess = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthorized.' });
  }

  // Platform Admin & Client Admin bypass branch-level restrictions
  const isOrgAdmin =
    req.user.role === 'Platform Admin' ||
    req.user.role === 'Super Admin' ||
    req.user.role === 'Client Admin' ||
    req.user.permissions?.includes('admin:all') ||
    req.user.permissions?.includes('platform:manage');

  if (isOrgAdmin) {
    return next();
  }

  // Branch Admin / Employee check
  const targetBranchId = req.params.branchId || req.body.branch_id || req.body.branchId || req.query.branchId;

  if (req.user.branchId && targetBranchId && targetBranchId !== req.user.branchId) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: You do not have authorization for this branch.'
    });
  }

  next();
};

/**
 * Middleware to check for required permissions (RBAC).
 */
export const checkPermission = (requiredPermission: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized.'
      });
    }

    const { permissions } = req.user;

    // Admins can bypass standard RBAC if granted wildcard
    if (
      permissions.includes('admin:all') ||
      permissions.includes('platform:manage') ||
      permissions.includes(requiredPermission)
    ) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Forbidden: You do not have permission '${requiredPermission}' required for this resource.`
    });
  };
};
