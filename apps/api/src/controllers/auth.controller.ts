import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, pool } from '../config/database';
import { z } from 'zod';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_signing_key_change_in_production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'super_secret_refresh_signing_key';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
  portal: z.enum(['management', 'platform']).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token required').optional(),
});

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password, rememberMe = true, portal } = loginSchema.parse(req.body);

    // Fetch user by email across tenants (support platform admin & multi-tenant organization users)
    let userResult = await query(
      `SELECT u.*, r.name as role_name, t.status as tenant_status, t.subdomain as tenant_subdomain 
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN tenants t ON u.tenant_id = t.id
       WHERE u.email = $1 AND u.is_active = true`,
      [email]
    );

    // If multiple organizations have the same user email, match specific req.tenantId if provided
    if (userResult.rows.length > 1 && req.tenantId) {
      const tenantMatch = userResult.rows.filter(u => u.tenant_id === req.tenantId);
      if (tenantMatch.length > 0) {
        userResult.rows = tenantMatch;
      }
    }

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const user = userResult.rows[0];

    // Enforce backend portal-specific role authorization
    if (portal === 'platform' && user.role_name !== 'Platform Admin') {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: Only authorized Platform Super Admin accounts can sign in here.'
      });
    }

    if (portal === 'management' && user.role_name === 'Platform Admin') {
      return res.status(403).json({
        success: false,
        message: 'Platform Admin accounts must sign in through the Platform Administration portal.'
      });
    }

    // Enforce active tenant status for organization users
    if (user.tenant_id && user.tenant_status && user.tenant_status !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Organization account is currently ${user.tenant_status}. Please contact platform support.`
      });
    }
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // Fetch RBAC Permissions
    let permissions: string[] = [];
    if (user.role_name === 'Platform Admin') {
      permissions = ['platform:manage', 'admin:all'];
    } else if (user.role_name === 'Super Admin' || user.role_name === 'Client Admin') {
      permissions = ['admin:all'];
    } else {
      const permsResult = await query(
        `SELECT p.name 
         FROM role_permissions rp
         JOIN permissions p ON rp.permission_id = p.id
         WHERE rp.role_id = $1`,
        [user.role_id]
      );
      permissions = permsResult.rows.map((p) => p.name);
    }

    // Generate tokens
    const tokenPayload = {
      id: user.id,
      tenantId: user.tenant_id,
      roleId: user.role_id,
      name: user.name,
      email: user.email,
      role: user.role_name,
      branchId: user.branch_id,
      permissions
    };

    const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(
      { id: user.id, tenantId: user.tenant_id },
      JWT_REFRESH_SECRET,
      { expiresIn: rememberMe ? '7d' : '12h' }
    );

    // Store refresh token in user profile
    await query('UPDATE users SET refresh_token = $1 WHERE id = $2', [refreshToken, user.id]);

    // Set secure cookie for refresh token (persistent 7d if rememberMe, session cookie otherwise)
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
    });

    res.status(200).json({
      success: true,
      message: 'Authentication successful.',
      accessToken,
      refreshToken, // Included for cross-origin local storage mapping fallback
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role_name,
        branchId: user.branch_id,
        tenantId: user.tenant_id,
        tenantSubdomain: user.tenant_subdomain,
        permissions
      }
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Authentication failed.' });
  }
};

export const refresh = async (req: Request, res: Response) => {
  try {
    const parsed = refreshSchema.parse(req.body || {});
    const refreshToken = parsed.refreshToken || req.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token required.'
      });
    }

    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { id: string; tenantId: string; role?: string };

    let isStudent = decoded.role === 'student';

    // If role claim is not present, check users first, fall back to students
    if (!isStudent) {
      const userResult = await query(
        `SELECT u.*, r.name as role_name 
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE u.id = $1 AND u.tenant_id = $2 AND u.refresh_token = $3 AND u.is_active = true`,
        [decoded.id, decoded.tenantId, refreshToken]
      );
      if (userResult.rows.length === 0) {
        isStudent = true; // Try fallback to student lookup
      } else {
        const user = userResult.rows[0];

        // Fetch permissions
        let permissions: string[] = [];
        if (user.role_name === 'Super Admin') {
          permissions = ['admin:all'];
        } else {
          const permsResult = await query(
            `SELECT p.name 
             FROM role_permissions rp
             JOIN permissions p ON rp.permission_id = p.id
             WHERE rp.role_id = $1`,
            [user.role_id]
          );
          permissions = permsResult.rows.map((p) => p.name);
        }

        // Issue new access token
        const tokenPayload = {
          id: user.id,
          tenantId: user.tenant_id,
          roleId: user.role_id,
          name: user.name,
          email: user.email,
          role: user.role_name,
          branchId: user.branch_id,
          permissions
        };

        const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '15m' });

        return res.status(200).json({
          success: true,
          accessToken
        });
      }
    }

    if (isStudent) {
      const studentResult = await query(
        `SELECT s.*, b.tenant_id 
         FROM students s
         JOIN branches b ON s.branch_id = b.id
         WHERE s.id = $1 AND b.tenant_id = $2 AND s.refresh_token = $3`,
        [decoded.id, decoded.tenantId, refreshToken]
      );

      if (studentResult.rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'Invalid session or refresh token revoked.'
        });
      }

      const student = studentResult.rows[0];

      // Query 'Student' role permissions
      const studentRoleRes = await query(
        "SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Student'",
        [student.tenant_id]
      );
      let studentPermissions = ['student:portal'];
      if (studentRoleRes.rows.length > 0) {
        const roleId = studentRoleRes.rows[0].id;
        const permRes = await query(
          `SELECT p.name 
           FROM role_permissions rp
           JOIN permissions p ON rp.permission_id = p.id
           WHERE rp.role_id = $1`,
          [roleId]
        );
        const dbPerms = permRes.rows.map(r => r.name);
        studentPermissions = Array.from(new Set(['student:portal', ...dbPerms]));
      }

      const tokenPayload = {
        id: student.id,
        tenantId: student.tenant_id,
        name: student.name,
        email: student.email,
        role: 'student',
        branchId: student.branch_id,
        permissions: studentPermissions,
      };

      const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '15m' });

      return res.status(200).json({
        success: true,
        accessToken
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid session or refresh token revoked.'
    });
  } catch (err) {
    console.error('Refresh token error:', err);
    res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
  }
};

export const getProfile = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }
    const result = await query(
      `SELECT u.id, u.tenant_id, u.name, u.email, u.mobile, u.is_active, u.created_at, r.name as role_name, b.name as branch_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN branches b ON u.branch_id = b.id
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }
    res.status(200).json({ success: true, profile: result.rows[0] });
  } catch (err) {
    console.error('Error fetching profile:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch profile.' });
  }
};

const profileUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  mobile: z.string().min(10).optional(),
  password: z.string().min(6).optional(),
});

export const updateProfile = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }
    const data = profileUpdateSchema.parse(req.body);
    
    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }
    if (data.mobile !== undefined) {
      updates.push(`mobile = $${valIdx}`);
      values.push(data.mobile);
      valIdx++;
    }
    if (data.password !== undefined && data.password.trim() !== '') {
      const passwordHash = await bcrypt.hash(data.password, 10);
      updates.push(`password_hash = $${valIdx}`);
      values.push(passwordHash);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(req.user.id);
    
    const result = await query(
      `UPDATE users SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${valIdx} RETURNING id, name, email, mobile`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating profile:', err);
    res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
    if (refreshToken) {
      // Clear in Database
      const decoded = jwt.decode(refreshToken) as any;
      if (decoded && decoded.id) {
        if (decoded.role === 'student') {
          await query('UPDATE students SET refresh_token = NULL WHERE id = $1', [decoded.id]);
        } else {
          await query('UPDATE users SET refresh_token = NULL WHERE id = $1', [decoded.id]);
          // Fallback: clear students table too
          await query('UPDATE students SET refresh_token = NULL WHERE id = $1', [decoded.id]);
        }
      }
    }

    res.clearCookie('refreshToken');
    res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ success: false, message: 'Failed to complete logout.' });
  }
};

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const forgotSchema = z.object({ email: z.string().email() });
    const { email } = forgotSchema.parse(req.body);

    // Check if user exists (tenant scoped)
    const userCheck = await query(
      'SELECT id FROM users WHERE tenant_id = $1 AND email = $2',
      [req.tenantId, email]
    );

    if (userCheck.rows.length > 0) {
      // In a production server, we would generate a password reset token and dispatch an email.
      // For now, log the recovery trigger and return success to mitigate enumeration.
      console.log(`Password reset requested for: ${email} under tenant: ${req.tenantId}`);
    }

    res.status(200).json({
      success: true,
      message: 'If the email exists in our records, a recovery code has been dispatched.'
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    res.status(500).json({ success: false, message: 'Forgot password operation failed.' });
  }
};

const studentRegisterSchema = z.object({
  name: z.string().min(2),
  mobile: z.string().regex(/^\+?[1-9]\d{1,14}$/),
  email: z.string().email(),
  address: z.string().optional().nullable(),
  aadhaarNumber: z.string().regex(/^\d{12}$/).optional().nullable(),
  emergencyContact: z.string().min(5),
  assignedSeatId: z.string().uuid().optional().nullable(),
  assignedShiftId: z.string().uuid().optional().nullable(),
  password: z.string().min(6),
});

const studentLoginSchema = z.object({
  email: z.string().min(1, 'Email or identifier required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

export const studentRegister = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = studentRegisterSchema.parse(req.body);

    // Look up the default branch for this tenant
    const branchRes = await query('SELECT id FROM branches WHERE tenant_id = $1 LIMIT 1', [req.tenantId]);
    if (branchRes.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'No active branch configured under tenant.' });
    }
    const branchId = branchRes.rows[0].id;

    // Generate student card ID
    const year = new Date().getFullYear();
    const countResult = await query("SELECT count(*) as total FROM students WHERE student_id_card LIKE $1", [`STU-${year}-%`]);
    const count = parseInt(countResult.rows[0].total) + 1;
    const studentIdCard = `STU-${year}-${count.toString().padStart(4, '0')}`;

    const passwordHash = await bcrypt.hash(data.password, 10);
    const dbClient = await client.connect();

    try {
      await dbClient.query('BEGIN');

      // Check if seat is available
      if (data.assignedSeatId) {
        const seatCheck = await dbClient.query("SELECT id, status FROM seats WHERE id = $1 AND status = 'available'", [data.assignedSeatId]);
        if (seatCheck.rows.length === 0) {
          throw new Error('Seat is not available.');
        }
        await dbClient.query("UPDATE seats SET status = 'occupied' WHERE id = $1", [data.assignedSeatId]);
      }

      const result = await dbClient.query(
        `INSERT INTO students (
           branch_id, student_id_card, name, mobile, email, address,
           aadhaar_number, emergency_contact, assigned_seat_id, assigned_shift_id, password_hash
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, student_id_card, name, email`,
        [
          branchId,
          studentIdCard,
          data.name,
          data.mobile,
          data.email,
          data.address || null,
          data.aadhaarNumber || null,
          data.emergencyContact,
          data.assignedSeatId || null,
          data.assignedShiftId || null,
          passwordHash,
        ]
      );

      await dbClient.query('COMMIT');
      res.status(201).json({ success: true, message: 'Student registered successfully.', student: result.rows[0] });
    } catch (txErr: any) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Student registration error:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to register student.' });
  }
};

export const studentLogin = async (req: Request, res: Response) => {
  try {
    const { email, password, rememberMe = true } = studentLoginSchema.parse(req.body);

    const result = await query(
      `SELECT s.*, b.tenant_id, t.subdomain as tenant_subdomain 
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       LEFT JOIN tenants t ON b.tenant_id = t.id
       WHERE b.tenant_id = $1 AND (LOWER(s.email) = LOWER($2) OR s.mobile = $2 OR LOWER(s.student_id_card) = LOWER($2))`,
      [req.tenantId, email.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const student = result.rows[0];
    if (!student.password_hash) {
      return res.status(400).json({ success: false, message: 'Online access not configured for this account.' });
    }

    const isValid = await bcrypt.compare(password, student.password_hash);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    // Query 'Student' role permissions
    const studentRoleRes = await query(
      "SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Student'",
      [student.tenant_id]
    );
    let studentPermissions = ['student:portal'];
    if (studentRoleRes.rows.length > 0) {
      const roleId = studentRoleRes.rows[0].id;
      const permRes = await query(
        `SELECT p.name 
         FROM role_permissions rp
         JOIN permissions p ON rp.permission_id = p.id
         WHERE rp.role_id = $1`,
        [roleId]
      );
      const dbPerms = permRes.rows.map(r => r.name);
      studentPermissions = Array.from(new Set(['student:portal', ...dbPerms]));
    }

    // Generate student-scoped token
    const tokenPayload = {
      id: student.id,
      tenantId: student.tenant_id,
      name: student.name,
      email: student.email,
      role: 'student',
      branchId: student.branch_id,
      permissions: studentPermissions,
    };

    const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(
      { id: student.id, tenantId: student.tenant_id, role: 'student' },
      JWT_REFRESH_SECRET,
      { expiresIn: rememberMe ? '7d' : '12h' }
    );

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
    });

    // Store refresh token in student profile
    await query('UPDATE students SET refresh_token = $1 WHERE id = $2', [refreshToken, student.id]);

    res.status(200).json({
      success: true,
      token: accessToken,
      accessToken,
      refreshToken,
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        mobile: student.mobile,
        studentIdCard: student.student_id_card,
        role: 'student',
        branchId: student.branch_id,
        tenantId: student.tenant_id,
        tenantSubdomain: student.tenant_subdomain,
      }
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Student login error:', err);
    res.status(500).json({ success: false, message: 'Student login failed.' });
  }
};

