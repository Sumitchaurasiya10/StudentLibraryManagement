import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/database';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_signing_key_change_in_production';

export interface UserPayload {
  id: string;
  tenantId: string;
  roleId: string;
  name: string;
  email: string;
  role: string;
  branchId?: string;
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

/**
 * Middleware to resolve the tenant from the request headers.
 * Ensures the multi-tenant scope is correctly mapped.
 */
export const tenantResolver = async (req: Request, res: Response, next: NextFunction) => {
  const xTenantId = req.headers['x-tenant-id'] as string;

  if (!xTenantId) {
    return res.status(400).json({
      success: false,
      message: 'Bad Request: Missing X-Tenant-ID header.'
    });
  }

  try {
    // Verify tenant exists in the database
    const tenantResult = await query(
      'SELECT id, subdomain, plan_tier FROM tenants WHERE subdomain = $1',
      [xTenantId]
    );

    if (tenantResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Tenant not found for subdomain: '${xTenantId}'`
      });
    }

    // Bind tenant info to request context
    req.tenantId = tenantResult.rows[0].id;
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

    // Enforce tenant cross-talk prevention
    if (req.tenantId && payload.tenantId !== req.tenantId) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Tenant ID mismatch. Access Denied.'
      });
    }

    req.user = payload;
    next();
  });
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
    if (permissions.includes('admin:all') || permissions.includes(requiredPermission)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Forbidden: You do not have permission '${requiredPermission}' required for this resource.`
    });
  };
};
