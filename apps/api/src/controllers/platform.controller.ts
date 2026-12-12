import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { query, pool } from '../config/database';
import { z } from 'zod';

const createOrgSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters'),
  subdomain: z.string().min(2, 'Subdomain must be at least 2 characters').regex(/^[a-z0-9-]+$/, 'Subdomain must be lowercase alphanumeric with hyphens'),
  contact_email: z.string().email('Invalid email address'),
  contact_phone: z.string().min(10, 'Valid phone number required'),
  plan_tier: z.enum(['basic', 'standard', 'premium', 'enterprise']).default('standard'),
  max_branches: z.number().int().positive().default(5),
  max_students: z.number().int().positive().default(500),
  admin_name: z.string().min(2, 'Client Admin name required'),
  admin_email: z.string().email('Invalid admin email address'),
  admin_password: z.string().min(6, 'Admin password must be at least 6 characters'),
});

const updateOrgStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'suspended']),
});

/**
 * GET /api/platform/stats
 * Get global platform aggregate statistics
 */
export const getPlatformStats = async (req: Request, res: Response) => {
  try {
    const totalOrgsRes = await query("SELECT COUNT(*) FROM tenants");
    const activeOrgsRes = await query("SELECT COUNT(*) FROM tenants WHERE status = 'active' OR status IS NULL");
    const inactiveOrgsRes = await query("SELECT COUNT(*) FROM tenants WHERE status = 'inactive'");
    const suspendedOrgsRes = await query("SELECT COUNT(*) FROM tenants WHERE status = 'suspended'");
    
    const totalBranchesRes = await query("SELECT COUNT(*) FROM branches");
    const totalUsersRes = await query("SELECT COUNT(*) FROM users WHERE tenant_id IS NOT NULL");
    const totalStudentsRes = await query("SELECT COUNT(*) FROM students");

    const recentOrgsRes = await query(
      "SELECT id, name, subdomain, plan_tier, status, created_at FROM tenants ORDER BY created_at DESC LIMIT 5"
    );

    res.status(200).json({
      success: true,
      data: {
        totalOrganizations: parseInt(totalOrgsRes.rows[0].count),
        activeOrganizations: parseInt(activeOrgsRes.rows[0].count),
        inactiveOrganizations: parseInt(inactiveOrgsRes.rows[0].count),
        suspendedOrganizations: parseInt(suspendedOrgsRes.rows[0].count),
        totalBranches: parseInt(totalBranchesRes.rows[0].count),
        totalUsers: parseInt(totalUsersRes.rows[0].count),
        totalStudents: parseInt(totalStudentsRes.rows[0].count),
        recentOrganizations: recentOrgsRes.rows,
      }
    });
  } catch (err: any) {
    console.error('[PlatformController] getPlatformStats error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch platform statistics.' });
  }
};

/**
 * GET /api/platform/organizations
 * List all client organizations with search & status filters
 */
export const listOrganizations = async (req: Request, res: Response) => {
  try {
    const { search, status, plan, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string, 10) || 1;
    const limitNum = parseInt(limit as string, 10) || 10;
    const offset = (pageNum - 1) * limitNum;

    let queryStr = `
      SELECT t.id, t.name, t.subdomain, t.logo_url, t.plan_tier, t.status, t.contact_email, t.contact_phone, 
             t.max_branches, t.max_students, t.created_at,
             (SELECT COUNT(*) FROM branches b WHERE b.tenant_id = t.id) as branch_count,
             (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id) as user_count,
             (SELECT COUNT(*) FROM students s JOIN branches b ON s.branch_id = b.id WHERE b.tenant_id = t.id) as student_count
      FROM tenants t
      WHERE 1=1
    `;
    const queryParams: any[] = [];

    if (search) {
      queryParams.push(`%${search}%`);
      queryStr += ` AND (t.name ILIKE $${queryParams.length} OR t.subdomain ILIKE $${queryParams.length} OR t.contact_email ILIKE $${queryParams.length})`;
    }

    if (status) {
      queryParams.push(status);
      queryStr += ` AND t.status = $${queryParams.length}`;
    }

    if (plan) {
      queryParams.push(plan);
      queryStr += ` AND t.plan_tier = $${queryParams.length}`;
    }

    // Count total query
    const countRes = await query(`SELECT COUNT(*) FROM tenants t WHERE 1=1 ${search ? `AND (t.name ILIKE '%${search}%' OR t.subdomain ILIKE '%${search}%')` : ''}`, []);
    const totalCount = parseInt(countRes.rows[0]?.count || '0', 10);

    queryStr += ` ORDER BY t.created_at DESC LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`;
    queryParams.push(limitNum, offset);

    const result = await query(queryStr, queryParams);

    res.status(200).json({
      success: true,
      data: {
        organizations: result.rows,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalCount / limitNum),
        }
      }
    });
  } catch (err: any) {
    console.error('[PlatformController] listOrganizations error:', err);
    res.status(500).json({ success: false, message: 'Failed to list organizations.' });
  }
};

/**
 * POST /api/platform/organizations
 * Create a new Client Organization and its initial Client Admin user
 */
export const createOrganization = async (req: Request, res: Response) => {
  const client = await pool.connect();
  try {
    const data = createOrgSchema.parse(req.body);

    // Check if subdomain already exists
    const existingSubdomain = await client.query('SELECT id FROM tenants WHERE subdomain = $1', [data.subdomain]);
    if (existingSubdomain.rows.length > 0) {
      return res.status(400).json({ success: false, message: `Subdomain '${data.subdomain}' is already taken.` });
    }

    // Check if admin email already exists in users
    const existingUser = await client.query('SELECT id FROM users WHERE email = $1', [data.admin_email]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ success: false, message: `User with email '${data.admin_email}' already exists.` });
    }

    await client.query('BEGIN');

    // 1. Insert Tenant
    const insertTenantRes = await client.query(
      `INSERT INTO tenants (name, subdomain, plan_tier, status, contact_email, contact_phone, max_branches, max_students)
       VALUES ($1, $2, $3, 'active', $4, $5, $6, $7)
       RETURNING *`,
      [
        data.name,
        data.subdomain.toLowerCase(),
        data.plan_tier,
        data.contact_email,
        data.contact_phone,
        data.max_branches,
        data.max_students,
      ]
    );

    const tenant = insertTenantRes.rows[0];

    // 2. Ensure Super Admin Role exists for this tenant
    let adminRoleRes = await client.query(
      "SELECT id FROM roles WHERE tenant_id = $1 AND name IN ('Super Admin', 'Client Admin')",
      [tenant.id]
    );
    let adminRoleId: string;

    if (adminRoleRes.rows.length === 0) {
      const insertRole = await client.query(
        "INSERT INTO roles (tenant_id, name, is_system_role) VALUES ($1, 'Super Admin', true) RETURNING id",
        [tenant.id]
      );
      adminRoleId = insertRole.rows[0].id;

      const adminPermResult = await client.query("SELECT id FROM permissions WHERE name = 'admin:all'");
      if (adminPermResult.rows.length > 0) {
        await client.query(
          "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [adminRoleId, adminPermResult.rows[0].id]
        );
      }
    } else {
      adminRoleId = adminRoleRes.rows[0].id;
    }

    // 3. Hash password & Insert Client Admin User
    const passwordHash = await bcrypt.hash(data.admin_password, 10);
    const insertUserRes = await client.query(
      `INSERT INTO users (tenant_id, role_id, name, email, password_hash, initial_password, mobile, email_verified, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, true)
       RETURNING id, name, email, role_id, created_at`,
      [tenant.id, adminRoleId, data.admin_name, data.admin_email, passwordHash, data.admin_password, data.contact_phone]
    );

    const adminUser = insertUserRes.rows[0];

    // 4. Seed default branch for organization
    const insertBranchRes = await client.query(
      `INSERT INTO branches (tenant_id, name, address, contact_number)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [tenant.id, `${tenant.name} Main Branch`, 'Main Campus Address', data.contact_phone]
    );

    // Seed default employee shift settings
    await client.query(
      `INSERT INTO employee_shift_settings (tenant_id) VALUES ($1) ON CONFLICT DO NOTHING`,
      [tenant.id]
    );

    // Log Audit Event
    await client.query(
      `INSERT INTO audit_logs (tenant_id, user_id, user_role, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        tenant.id,
        req.user?.id || null,
        req.user?.role || 'Platform Admin',
        'CREATE_ORGANIZATION',
        'tenant',
        tenant.id,
        JSON.stringify({ organization_name: tenant.name, admin_email: adminUser.email }),
        req.ip || '127.0.0.1',
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Organization and Client Admin account created successfully.',
      data: {
        organization: tenant,
        adminUser: {
          id: adminUser.id,
          name: adminUser.name,
          email: adminUser.email,
        }
      }
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    if (err instanceof z.ZodError) {
      const errorMsg = err.errors.map(e => e.message).join(' | ');
      return res.status(400).json({ success: false, message: errorMsg, errors: err.errors });
    }
    console.error('[PlatformController] createOrganization error:', err);
    res.status(500).json({ success: false, message: 'Failed to create organization.' });
  } finally {
    client.release();
  }
};

/**
 * GET /api/platform/organizations/:id
 * View specific organization details & full metrics
 */
export const getOrganizationDetails = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const tenantRes = await query('SELECT * FROM tenants WHERE id = $1', [id]);
    if (tenantRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }

    const tenant = tenantRes.rows[0];

    const branchesRes = await query('SELECT * FROM branches WHERE tenant_id = $1 ORDER BY created_at DESC', [id]);
    const usersRes = await query(
      `SELECT u.id, u.name, u.email, u.mobile, u.is_active, u.initial_password, r.name as role_name, u.created_at 
       FROM users u 
       JOIN roles r ON u.role_id = r.id 
       WHERE u.tenant_id = $1 
       ORDER BY u.created_at ASC`,
      [id]
    );

    const studentCountRes = await query(
      'SELECT COUNT(*) FROM students s JOIN branches b ON s.branch_id = b.id WHERE b.tenant_id = $1',
      [id]
    );

    res.status(200).json({
      success: true,
      data: {
        organization: tenant,
        branches: branchesRes.rows,
        users: usersRes.rows,
        metrics: {
          totalBranches: branchesRes.rows.length,
          totalUsers: usersRes.rows.length,
          totalStudents: parseInt(studentCountRes.rows[0].count),
        }
      }
    });
  } catch (err: any) {
    console.error('[PlatformController] getOrganizationDetails error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch organization details.' });
  }
};

const resetUserPasswordSchema = z.object({
  new_password: z.string().min(6, 'Password must be at least 6 characters long'),
});

/**
 * PATCH /api/platform/organizations/:id/users/:userId/password
 * Reset or update password for an organization user/admin
 */
export const resetUserPassword = async (req: Request, res: Response) => {
  try {
    const { id: tenantId, userId } = req.params;
    const { new_password } = resetUserPasswordSchema.parse(req.body);

    const userRes = await query('SELECT id, name, email FROM users WHERE id = $1 AND tenant_id = $2', [userId, tenantId]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found for this organization.' });
    }

    const passwordHash = await bcrypt.hash(new_password, 10);
    await query(
      'UPDATE users SET password_hash = $1, initial_password = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND tenant_id = $4',
      [passwordHash, new_password, userId, tenantId]
    );

    // Audit Log
    await query(
      `INSERT INTO audit_logs (tenant_id, user_id, user_role, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        tenantId,
        req.user?.id || null,
        req.user?.role || 'Platform Admin',
        'RESET_USER_PASSWORD',
        'user',
        userId,
        JSON.stringify({ reset_for_user: userRes.rows[0].email }),
        req.ip || '127.0.0.1',
      ]
    );

    res.status(200).json({
      success: true,
      message: `Password for ${userRes.rows[0].name} updated successfully.`,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('[PlatformController] resetUserPassword error:', err);
    res.status(500).json({ success: false, message: 'Failed to reset user password.' });
  }
};

/**
 * PATCH /api/platform/organizations/:id/status
 * Activate, deactivate, or suspend an organization
 */
export const updateOrganizationStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = updateOrgStatusSchema.parse(req.body);

    const tenantRes = await query('SELECT id, name FROM tenants WHERE id = $1', [id]);
    if (tenantRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }

    const updatedRes = await query(
      'UPDATE tenants SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      [status, id]
    );

    // Audit log entry
    await query(
      `INSERT INTO audit_logs (tenant_id, user_id, user_role, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        req.user?.id || null,
        req.user?.role || 'Platform Admin',
        'UPDATE_ORGANIZATION_STATUS',
        'tenant',
        id,
        JSON.stringify({ new_status: status }),
        req.ip || '127.0.0.1',
      ]
    );

    res.status(200).json({
      success: true,
      message: `Organization status updated to '${status}'.`,
      data: updatedRes.rows[0]
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('[PlatformController] updateOrganizationStatus error:', err);
    res.status(500).json({ success: false, message: 'Failed to update organization status.' });
  }
};

/**
 * GET /api/platform/audit-logs
 * System-wide audit log trail for Platform Admins
 */
export const getPlatformAuditLogs = async (req: Request, res: Response) => {
  try {
    const { page = '1', limit = '20', tenantId, action } = req.query;

    const pageNum = parseInt(page as string, 10) || 1;
    const limitNum = parseInt(limit as string, 10) || 20;
    const offset = (pageNum - 1) * limitNum;

    let queryStr = `
      SELECT a.id, a.tenant_id, a.user_id, a.user_role, a.action, a.entity_type, a.entity_id, a.details, a.ip_address, a.created_at,
             t.name as tenant_name,
             u.name as user_name, u.email as user_email
      FROM audit_logs a
      LEFT JOIN tenants t ON a.tenant_id = t.id
      LEFT JOIN users u ON a.user_id = u.id
      WHERE 1=1
    `;
    const queryParams: any[] = [];

    if (tenantId) {
      queryParams.push(tenantId);
      queryStr += ` AND a.tenant_id = $${queryParams.length}`;
    }

    if (action) {
      queryParams.push(`%${action}%`);
      queryStr += ` AND a.action ILIKE $${queryParams.length}`;
    }

    queryStr += ` ORDER BY a.created_at DESC LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`;
    queryParams.push(limitNum, offset);

    const result = await query(queryStr, queryParams);

    res.status(200).json({
      success: true,
      data: {
        logs: result.rows,
        pagination: {
          page: pageNum,
          limit: limitNum,
        }
      }
    });
  } catch (err: any) {
    console.error('[PlatformController] getPlatformAuditLogs error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs.' });
  }
};
