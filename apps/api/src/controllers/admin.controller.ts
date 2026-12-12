import { Request, Response } from 'express';
import { query, pool } from '../config/database';
import { z } from 'zod';

// Zod Validation schemas
const branchSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  contactNumber: z.string().optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

const floorSchema = z.object({
  branchId: z.string().uuid('Invalid Branch ID'),
  level: z.number().int('Level must be an integer'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

const roomSchema = z.object({
  floorId: z.string().uuid('Invalid Floor ID'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

const shiftSchema = z.object({
  branchId: z.string().uuid('Invalid Branch ID'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/, 'Invalid start time format (HH:MM)'),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/, 'Invalid end time format (HH:MM)'),
});

const planSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  durationMonths: z.number().int().positive('Duration must be positive integer'),
  price: z.number().positive('Price must be positive value'),
});

/**
 * Branches controllers
 */
export const createBranch = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = branchSchema.parse(req.body);
    const dbClient = await client.connect();

    try {
      await dbClient.query('BEGIN');

      // 1. Insert Branch
      const branchResult = await dbClient.query(
        `INSERT INTO branches (tenant_id, name, address, contact_number)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [req.tenantId, data.name, data.address, data.contactNumber || null]
      );
      const branch = branchResult.rows[0];

      // 2. Resolve or create "Branch Admin" role for this tenant
      let roleRes = await dbClient.query(
        "SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Branch Admin'",
        [req.tenantId]
      );
      let roleId: string;

      if (roleRes.rows.length === 0) {
        const insertRole = await dbClient.query(
          "INSERT INTO roles (tenant_id, name, is_system_role) VALUES ($1, 'Branch Admin', true) RETURNING id",
          [req.tenantId]
        );
        roleId = insertRole.rows[0].id;

        // Seed permissions for Branch Admin
        const branchAdminPerms = [
          'student:create', 'student:read', 'student:write', 'student:delete',
          'seat:read', 'seat:write',
          'billing:collect', 'billing:read',
          'expense:write',
          'employee:read', 'employee:write', 'employee:delete'
        ];
        const permsRes = await dbClient.query(
          "SELECT id FROM permissions WHERE name = ANY($1)",
          [branchAdminPerms]
        );
        for (const p of permsRes.rows) {
          await dbClient.query(
            "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [roleId, p.id]
          );
        }
      } else {
        roleId = roleRes.rows[0].id;
      }

      // 3. Generate credentials
      const slug = data.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      let baseEmail = `admin.${slug || 'branch'}`;
      let email = `${baseEmail}@mylibrary.com`;
      
      // Check if email already exists
      const emailCheck = await dbClient.query(
        "SELECT id FROM users WHERE tenant_id = $1 AND email = $2",
        [req.tenantId, email]
      );
      if (emailCheck.rows.length > 0) {
        email = `${baseEmail}.${Math.floor(100 + Math.random() * 900)}@mylibrary.com`;
      }

      const password = Math.random().toString(36).substring(2, 10);
      const passwordHash = await bcrypt.hash(password, 10);

      // 4. Create Branch Admin User
      await dbClient.query(
        `INSERT INTO users (tenant_id, role_id, branch_id, name, email, password_hash, mobile, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, true)`,
        [
          req.tenantId,
          roleId,
          branch.id,
          `Branch Admin - ${data.name}`,
          email,
          passwordHash,
          data.contactNumber || '+919999999999'
        ]
      );

      await dbClient.query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Branch created successfully.',
        branch,
        adminUser: {
          email,
          password
        }
      });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating branch:', err);
    res.status(500).json({ success: false, message: 'Failed to create branch.' });
  }
};

export const getBranches = async (req: Request, res: Response) => {
  try {
    const branchFilter = req.user?.branchId ? ' AND b.id = $2' : '';
    const params = req.user?.branchId ? [req.tenantId, req.user.branchId] : [req.tenantId];

    const result = await query(
      `WITH branch_student_counts AS (
         SELECT branch_id, COUNT(*)::int as total_students
         FROM students
         GROUP BY branch_id
       ),
       branch_user_counts AS (
         SELECT branch_id, COUNT(*)::int as total_employees
         FROM users
         GROUP BY branch_id
       ),
       branch_seat_counts AS (
         SELECT fl.branch_id,
                COUNT(st.id)::int as total_seats,
                COUNT(CASE WHEN st.status = 'occupied' THEN 1 END)::int as occupied_seats
         FROM seats st
         JOIN rooms rm ON st.room_id = rm.id
         JOIN floors fl ON rm.floor_id = fl.id
         GROUP BY fl.branch_id
       ),
       branch_admin_users AS (
         SELECT DISTINCT ON (u.branch_id)
           u.branch_id,
           u.name as branch_admin_name,
           u.email as branch_admin_email,
           u.mobile as branch_admin_mobile
         FROM users u
         LEFT JOIN roles r ON u.role_id = r.id
         WHERE u.branch_id IS NOT NULL
         ORDER BY u.branch_id, (CASE WHEN r.name = 'Branch Admin' THEN 0 ELSE 1 END), u.created_at ASC
       )
       SELECT 
         b.*,
         COALESCE(b.status, 'active') as status,
         COALESCE(bsc.total_students, 0) as total_students,
         COALESCE(buc.total_employees, 0) as total_employees,
         COALESCE(bse.total_seats, 0) as total_seats,
         COALESCE(bse.occupied_seats, 0) as occupied_seats,
         COALESCE(bau.branch_admin_name, 'Unassigned') as branch_admin_name,
         COALESCE(bau.branch_admin_email, '') as branch_admin_email,
         COALESCE(bau.branch_admin_mobile, b.contact_number) as branch_admin_mobile
       FROM branches b 
       LEFT JOIN branch_student_counts bsc ON bsc.branch_id = b.id
       LEFT JOIN branch_user_counts buc ON buc.branch_id = b.id
       LEFT JOIN branch_seat_counts bse ON bse.branch_id = b.id
       LEFT JOIN branch_admin_users bau ON bau.branch_id = b.id
       WHERE b.tenant_id = $1 ${branchFilter}
       ORDER BY b.created_at DESC`,
      params
    );
    res.status(200).json({ success: true, branches: result.rows });
  } catch (err) {
    console.error('Error fetching branches:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch branches.' });
  }
};

export const getBranchById = async (req: Request, res: Response) => {
  try {
    const branchId = req.params.id;
    if (req.user?.branchId && req.user.branchId !== branchId) {
      return res.status(403).json({ success: false, message: 'Access denied to this branch.' });
    }

    const result = await query(
      `SELECT b.*,
         COALESCE(b.status, 'active') as status,
         (SELECT COUNT(*)::int FROM students s WHERE s.branch_id = b.id) as total_students,
         (SELECT COUNT(*)::int FROM users u WHERE u.branch_id = b.id) as total_employees,
         (SELECT COUNT(*)::int FROM seats st 
          JOIN rooms rm ON st.room_id = rm.id 
          JOIN floors fl ON rm.floor_id = fl.id 
          WHERE fl.branch_id = b.id) as total_seats,
         (SELECT COUNT(*)::int FROM seats st 
          JOIN rooms rm ON st.room_id = rm.id 
          JOIN floors fl ON rm.floor_id = fl.id 
          WHERE fl.branch_id = b.id AND st.status = 'occupied') as occupied_seats,
         COALESCE(
           (SELECT u.name FROM users u 
            JOIN roles r ON u.role_id = r.id 
            WHERE u.branch_id = b.id AND r.name = 'Branch Admin' 
            ORDER BY u.created_at ASC LIMIT 1),
           (SELECT u.name FROM users u 
            WHERE u.branch_id = b.id 
            ORDER BY u.created_at ASC LIMIT 1),
           'Unassigned'
         ) as branch_admin_name,
         COALESCE(
           (SELECT u.email FROM users u 
            JOIN roles r ON u.role_id = r.id 
            WHERE u.branch_id = b.id AND r.name = 'Branch Admin' 
            ORDER BY u.created_at ASC LIMIT 1),
           (SELECT u.email FROM users u 
            WHERE u.branch_id = b.id 
            ORDER BY u.created_at ASC LIMIT 1),
           ''
         ) as branch_admin_email,
         COALESCE(
           (SELECT u.mobile FROM users u 
            JOIN roles r ON u.role_id = r.id 
            WHERE u.branch_id = b.id AND r.name = 'Branch Admin' 
            ORDER BY u.created_at ASC LIMIT 1),
           (SELECT u.mobile FROM users u 
            WHERE u.branch_id = b.id 
            ORDER BY u.created_at ASC LIMIT 1),
           b.contact_number
         ) as branch_admin_mobile
       FROM branches b 
       WHERE b.tenant_id = $1 AND b.id = $2`,
      [req.tenantId, branchId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    res.status(200).json({ success: true, branch: result.rows[0] });
  } catch (err) {
    console.error('Error fetching branch details:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch branch details.' });
  }
};

export const updateBranch = async (req: Request, res: Response) => {
  try {
    const branchId = req.params.id;
    const data = branchSchema.partial().parse(req.body);
    
    const branchCheck = await query(
      'SELECT id FROM branches WHERE id = $1 AND tenant_id = $2',
      [branchId, req.tenantId]
    );
    if (branchCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }
    if (data.address !== undefined) {
      updates.push(`address = $${valIdx}`);
      values.push(data.address);
      valIdx++;
    }
    if (data.contactNumber !== undefined) {
      updates.push(`contact_number = $${valIdx}`);
      values.push(data.contactNumber || null);
      valIdx++;
    }
    if (data.status !== undefined) {
      updates.push(`status = $${valIdx}`);
      values.push(data.status);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(branchId);
    values.push(req.tenantId);
    
    const result = await query(
      `UPDATE branches SET ${updates.join(', ')} WHERE id = $${valIdx} AND tenant_id = $${valIdx + 1} RETURNING *`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Branch updated successfully.',
      branch: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating branch:', err);
    res.status(500).json({ success: false, message: 'Failed to update branch.' });
  }
};

export const deleteBranch = async (req: Request, res: Response) => {
  try {
    const branchId = req.params.id;
    const result = await query(
      'DELETE FROM branches WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [branchId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    res.status(200).json({ success: true, message: 'Branch deleted successfully.' });
  } catch (err) {
    console.error('Error deleting branch:', err);
    res.status(500).json({ success: false, message: 'Failed to delete branch.' });
  }
};

/**
 * Floors controllers
 */
export const createFloor = async (req: Request, res: Response) => {
  try {
    const data = floorSchema.parse(req.body);
    
    // Check branch belongs to tenant
    const branchCheck = await query(
      'SELECT id FROM branches WHERE id = $1 AND tenant_id = $2',
      [data.branchId, req.tenantId]
    );
    if (branchCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized branch access.' });
    }
    if (req.user?.branchId && data.branchId !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    const result = await query(
      `INSERT INTO floors (branch_id, level, name)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [data.branchId, data.level, data.name]
    );

    res.status(201).json({
      success: true,
      message: 'Floor created successfully.',
      floor: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating floor:', err);
    res.status(500).json({ success: false, message: 'Failed to create floor.' });
  }
};

export const getFloors = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId ? req.user.branchId : (req.query.branchId as string);
    
    let result;
    if (branchId) {
      result = await query(
        `SELECT f.* FROM floors f 
         JOIN branches b ON f.branch_id = b.id 
         WHERE b.id = $1 AND b.tenant_id = $2 
         ORDER BY f.level ASC`,
        [branchId, req.tenantId]
      );
    } else {
      result = await query(
        `SELECT f.* FROM floors f 
         JOIN branches b ON f.branch_id = b.id 
         WHERE b.tenant_id = $1 
         ORDER BY b.name, f.level ASC`,
        [req.tenantId]
      );
    }
    res.status(200).json({ success: true, floors: result.rows });
  } catch (err) {
    console.error('Error fetching floors:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch floors.' });
  }
};

export const updateFloor = async (req: Request, res: Response) => {
  try {
    const floorId = req.params.id;
    const updateFloorSchema = z.object({
      level: z.number().int('Level must be an integer').optional(),
      name: z.string().min(2, 'Name must be at least 2 characters').optional(),
    });
    
    const data = updateFloorSchema.parse(req.body);
    
    const floorCheck = await query(
      `SELECT f.id, f.branch_id FROM floors f 
       JOIN branches b ON f.branch_id = b.id 
       WHERE f.id = $1 AND b.tenant_id = $2`,
      [floorId, req.tenantId]
    );
    if (floorCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Floor not found.' });
    }
    if (req.user?.branchId && floorCheck.rows[0].branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.level !== undefined) {
      updates.push(`level = $${valIdx}`);
      values.push(data.level);
      valIdx++;
    }
    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(floorId);
    
    const result = await query(
      `UPDATE floors SET ${updates.join(', ')} WHERE id = $${valIdx} RETURNING *`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Floor updated successfully.',
      floor: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    if (err.code === '23505') {
      return res.status(400).json({ success: false, message: 'Floor level already exists in this branch.' });
    }
    console.error('Error updating floor:', err);
    res.status(500).json({ success: false, message: 'Failed to update floor.' });
  }
};

export const deleteFloor = async (req: Request, res: Response) => {
  try {
    const floorId = req.params.id;
    const floorCheck = await query(
      `SELECT f.id, f.branch_id FROM floors f 
       JOIN branches b ON f.branch_id = b.id 
       WHERE f.id = $1 AND b.tenant_id = $2`,
      [floorId, req.tenantId]
    );
    if (floorCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Floor not found.' });
    }
    if (req.user?.branchId && floorCheck.rows[0].branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    await query('DELETE FROM floors WHERE id = $1', [floorId]);

    res.status(200).json({ success: true, message: 'Floor deleted successfully.' });
  } catch (err) {
    console.error('Error deleting floor:', err);
    res.status(500).json({ success: false, message: 'Failed to delete floor.' });
  }
};

/**
 * Rooms controllers
 */
export const createRoom = async (req: Request, res: Response) => {
  try {
    const data = roomSchema.parse(req.body);
    
    // Check floor belongs to branch of tenant
    const floorCheck = await query(
      `SELECT f.id, f.branch_id FROM floors f 
       JOIN branches b ON f.branch_id = b.id 
       WHERE f.id = $1 AND b.tenant_id = $2`,
      [data.floorId, req.tenantId]
    );
    if (floorCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized floor access.' });
    }
    if (req.user?.branchId && floorCheck.rows[0].branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    const result = await query(
      `INSERT INTO rooms (floor_id, name)
       VALUES ($1, $2)
       RETURNING *`,
      [data.floorId, data.name]
    );

    res.status(201).json({
      success: true,
      message: 'Room created successfully.',
      room: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating room:', err);
    res.status(500).json({ success: false, message: 'Failed to create room.' });
  }
};

export const getRooms = async (req: Request, res: Response) => {
  try {
    const floorId = req.query.floorId as string;
    
    let result;
    if (floorId) {
      result = await query(
        `SELECT r.* FROM rooms r 
         JOIN floors f ON r.floor_id = f.id 
         JOIN branches b ON f.branch_id = b.id 
         WHERE f.id = $1 AND b.tenant_id = $2 
         ORDER BY r.name ASC`,
        [floorId, req.tenantId]
      );
    } else if (req.user?.branchId) {
      result = await query(
        `SELECT r.*, f.name as floor_name, b.name as branch_name FROM rooms r 
         JOIN floors f ON r.floor_id = f.id 
         JOIN branches b ON f.branch_id = b.id 
         WHERE b.tenant_id = $1 AND b.id = $2
         ORDER BY f.level, r.name ASC`,
        [req.tenantId, req.user.branchId]
      );
    } else {
      result = await query(
        `SELECT r.*, f.name as floor_name, b.name as branch_name FROM rooms r 
         JOIN floors f ON r.floor_id = f.id 
         JOIN branches b ON f.branch_id = b.id 
         WHERE b.tenant_id = $1 
         ORDER BY b.name, f.level, r.name ASC`,
        [req.tenantId]
      );
    }
    res.status(200).json({ success: true, rooms: result.rows });
  } catch (err) {
    console.error('Error fetching rooms:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch rooms.' });
  }
};

export const updateRoom = async (req: Request, res: Response) => {
  try {
    const roomId = req.params.id;
    const updateRoomSchema = z.object({
      floorId: z.string().uuid('Invalid Floor ID').optional(),
      name: z.string().min(2, 'Name must be at least 2 characters').optional(),
    });
    const data = updateRoomSchema.parse(req.body);

    const roomCheck = await query(
      `SELECT r.id, f.branch_id FROM rooms r 
       JOIN floors f ON r.floor_id = f.id 
       JOIN branches b ON f.branch_id = b.id 
       WHERE r.id = $1 AND b.tenant_id = $2`,
      [roomId, req.tenantId]
    );
    if (roomCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }
    if (req.user?.branchId && roomCheck.rows[0].branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    if (data.floorId) {
      const floorCheck = await query(
        `SELECT f.id, f.branch_id FROM floors f 
         JOIN branches b ON f.branch_id = b.id 
         WHERE f.id = $1 AND b.tenant_id = $2`,
        [data.floorId, req.tenantId]
      );
      if (floorCheck.rows.length === 0) {
        return res.status(400).json({ success: false, message: 'Invalid target Floor selection.' });
      }
      if (req.user?.branchId && floorCheck.rows[0].branch_id !== req.user.branchId) {
        return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only select floors belonging to their own branch.' });
      }
    }

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.floorId !== undefined) {
      updates.push(`floor_id = $${valIdx}`);
      values.push(data.floorId);
      valIdx++;
    }
    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(roomId);
    const result = await query(
      `UPDATE rooms SET ${updates.join(', ')} WHERE id = $${valIdx} RETURNING *`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Room updated successfully.',
      room: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating room:', err);
    res.status(500).json({ success: false, message: 'Failed to update room.' });
  }
};

export const deleteRoom = async (req: Request, res: Response) => {
  try {
    const roomId = req.params.id;
    const roomCheck = await query(
      `SELECT r.id, f.branch_id FROM rooms r 
       JOIN floors f ON r.floor_id = f.id 
       JOIN branches b ON f.branch_id = b.id 
       WHERE r.id = $1 AND b.tenant_id = $2`,
      [roomId, req.tenantId]
    );
    if (roomCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }
    if (req.user?.branchId && roomCheck.rows[0].branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    await query('DELETE FROM rooms WHERE id = $1', [roomId]);

    res.status(200).json({ success: true, message: 'Room deleted successfully.' });
  } catch (err) {
    console.error('Error deleting room:', err);
    res.status(500).json({ success: false, message: 'Failed to delete room.' });
  }
};

/**
 * Shifts controllers
 */
export const createShift = async (req: Request, res: Response) => {
  try {
    const data = shiftSchema.parse(req.body);
    
    // Check branch belongs to tenant
    const branchCheck = await query(
      'SELECT id FROM branches WHERE id = $1 AND tenant_id = $2',
      [data.branchId, req.tenantId]
    );
    if (branchCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized branch access.' });
    }
    if (req.user?.branchId && data.branchId !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    const result = await query(
      `INSERT INTO shifts (branch_id, name, start_time, end_time)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [data.branchId, data.name, data.startTime, data.endTime]
    );

    res.status(201).json({
      success: true,
      message: 'Shift created successfully.',
      shift: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating shift:', err);
    res.status(500).json({ success: false, message: 'Failed to create shift.' });
  }
};

export const getShifts = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId ? req.user.branchId : (req.query.branchId as string);
    
    let result;
    if (branchId) {
      result = await query(
        `SELECT s.* FROM shifts s 
         JOIN branches b ON s.branch_id = b.id 
         WHERE b.id = $1 AND b.tenant_id = $2 
         ORDER BY s.start_time ASC`,
        [branchId, req.tenantId]
      );
    } else {
      result = await query(
        `SELECT s.*, b.name as branch_name FROM shifts s 
         JOIN branches b ON s.branch_id = b.id 
         WHERE b.tenant_id = $1 
         ORDER BY b.name, s.start_time ASC`,
        [req.tenantId]
      );
    }
    res.status(200).json({ success: true, shifts: result.rows });
  } catch (err) {
    console.error('Error fetching shifts:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch shifts.' });
  }
};

export const updateShift = async (req: Request, res: Response) => {
  try {
    const shiftId = req.params.id;
    const updateShiftSchema = z.object({
      name: z.string().min(2, 'Name must be at least 2 characters').optional(),
      startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/, 'Invalid start time format (HH:MM)').optional(),
      endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/, 'Invalid end time format (HH:MM)').optional(),
    });
    const data = updateShiftSchema.parse(req.body);

    const shiftCheck = await query(
      `SELECT s.id, s.branch_id FROM shifts s 
       JOIN branches b ON s.branch_id = b.id 
       WHERE s.id = $1 AND b.tenant_id = $2`,
      [shiftId, req.tenantId]
    );
    if (shiftCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Shift not found.' });
    }
    if (req.user?.branchId && shiftCheck.rows[0].branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }
    if (data.startTime !== undefined) {
      updates.push(`start_time = $${valIdx}`);
      values.push(data.startTime);
      valIdx++;
    }
    if (data.endTime !== undefined) {
      updates.push(`end_time = $${valIdx}`);
      values.push(data.endTime);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(shiftId);
    const result = await query(
      `UPDATE shifts SET ${updates.join(', ')} WHERE id = $${valIdx} RETURNING *`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Shift updated successfully.',
      shift: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating shift:', err);
    res.status(500).json({ success: false, message: 'Failed to update shift.' });
  }
};

export const deleteShift = async (req: Request, res: Response) => {
  try {
    const shiftId = req.params.id;
    const shiftCheck = await query(
      `SELECT s.id, s.branch_id FROM shifts s 
       JOIN branches b ON s.branch_id = b.id 
       WHERE s.id = $1 AND b.tenant_id = $2`,
      [shiftId, req.tenantId]
    );
    if (shiftCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Shift not found.' });
    }
    if (req.user?.branchId && shiftCheck.rows[0].branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Branch staff can only manage spaces for their own branch.' });
    }

    await query('DELETE FROM shifts WHERE id = $1', [shiftId]);

    res.status(200).json({ success: true, message: 'Shift deleted successfully.' });
  } catch (err) {
    console.error('Error deleting shift:', err);
    res.status(500).json({ success: false, message: 'Failed to delete shift.' });
  }
};

/**
 * Plans controllers
 */
export const createPlan = async (req: Request, res: Response) => {
  try {
    const data = planSchema.parse(req.body);
    const result = await query(
      `INSERT INTO plans (tenant_id, name, duration_months, price)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.tenantId, data.name, data.durationMonths, data.price]
    );

    res.status(201).json({
      success: true,
      message: 'Subscription plan created successfully.',
      plan: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating plan:', err);
    res.status(500).json({ success: false, message: 'Failed to create plan.' });
  }
};

export const getPlans = async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT * FROM plans WHERE tenant_id = $1 ORDER BY duration_months ASC, price ASC',
      [req.tenantId]
    );
    res.status(200).json({ success: true, plans: result.rows });
  } catch (err) {
    console.error('Error fetching plans:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch plans.' });
  }
};

export const updatePlan = async (req: Request, res: Response) => {
  try {
    const planId = req.params.id;
    const data = planSchema.partial().parse(req.body);

    const planCheck = await query(
      'SELECT id FROM plans WHERE id = $1 AND tenant_id = $2',
      [planId, req.tenantId]
    );
    if (planCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Subscription plan not found.' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }
    if (data.durationMonths !== undefined) {
      updates.push(`duration_months = $${valIdx}`);
      values.push(data.durationMonths);
      valIdx++;
    }
    if (data.price !== undefined) {
      updates.push(`price = $${valIdx}`);
      values.push(data.price);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(planId);
    values.push(req.tenantId);

    const result = await query(
      `UPDATE plans SET ${updates.join(', ')} WHERE id = $${valIdx} AND tenant_id = $${valIdx + 1} RETURNING *`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Subscription plan updated successfully.',
      plan: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating plan:', err);
    res.status(500).json({ success: false, message: 'Failed to update plan.' });
  }
};

export const deletePlan = async (req: Request, res: Response) => {
  try {
    const planId = req.params.id;

    // Find a fallback plan to reassign references if any exist
    const otherPlans = await query(
      'SELECT id FROM plans WHERE tenant_id = $1 AND id != $2 LIMIT 1',
      [req.tenantId, planId]
    );

    const fallbackPlanId = otherPlans.rows[0]?.id || null;

    if (fallbackPlanId) {
      await query(
        'UPDATE student_subscriptions SET plan_id = $1 WHERE plan_id = $2',
        [fallbackPlanId, planId]
      );
    }

    const result = await query(
      'DELETE FROM plans WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [planId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Subscription plan not found.' });
    }

    res.status(200).json({ success: true, message: 'Subscription plan deleted successfully.' });
  } catch (err: any) {
    console.error('Error deleting plan:', err);
    if (err.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete plan because it is currently assigned to active student subscriptions.',
      });
    }
    res.status(500).json({ success: false, message: 'Failed to delete plan.' });
  }
};

/**
 * Seat Types controllers
 */
const seatTypeSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  hasLocker: z.boolean().default(false),
  isPremium: z.boolean().default(false),
  basePrice: z.number().positive('Base price must be a positive value'),
});

export const getSeatTypes = async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT * FROM seat_types WHERE tenant_id = $1 ORDER BY name ASC',
      [req.tenantId]
    );
    res.status(200).json({ success: true, seatTypes: result.rows });
  } catch (err) {
    console.error('Error fetching seat types:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch seat types.' });
  }
};

export const createSeatType = async (req: Request, res: Response) => {
  try {
    const data = seatTypeSchema.parse(req.body);
    const result = await query(
      `INSERT INTO seat_types (tenant_id, name, has_locker, is_premium, base_price)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.tenantId, data.name, data.hasLocker, data.isPremium, data.basePrice]
    );

    res.status(201).json({
      success: true,
      message: 'Seat type created successfully.',
      seatType: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating seat type:', err);
    res.status(500).json({ success: false, message: 'Failed to create seat type.' });
  }
};

export const updateSeatType = async (req: Request, res: Response) => {
  try {
    const seatTypeId = req.params.id;
    const data = seatTypeSchema.partial().parse(req.body);

    const seatTypeCheck = await query(
      'SELECT id FROM seat_types WHERE id = $1 AND tenant_id = $2',
      [seatTypeId, req.tenantId]
    );
    if (seatTypeCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Seat type not found.' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }
    if (data.hasLocker !== undefined) {
      updates.push(`has_locker = $${valIdx}`);
      values.push(data.hasLocker);
      valIdx++;
    }
    if (data.isPremium !== undefined) {
      updates.push(`is_premium = $${valIdx}`);
      values.push(data.isPremium);
      valIdx++;
    }
    if (data.basePrice !== undefined) {
      updates.push(`base_price = $${valIdx}`);
      values.push(data.basePrice);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(seatTypeId);
    values.push(req.tenantId);

    const result = await query(
      `UPDATE seat_types SET ${updates.join(', ')} WHERE id = $${valIdx} AND tenant_id = $${valIdx + 1} RETURNING *`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Seat type updated successfully.',
      seatType: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating seat type:', err);
    res.status(500).json({ success: false, message: 'Failed to update seat type.' });
  }
};

export const deleteSeatType = async (req: Request, res: Response) => {
  try {
    const seatTypeId = req.params.id;

    // Find a fallback seat type to reassign references if any exist
    const otherTypes = await query(
      'SELECT id FROM seat_types WHERE tenant_id = $1 AND id != $2 LIMIT 1',
      [req.tenantId, seatTypeId]
    );

    const fallbackTypeId = otherTypes.rows[0]?.id || null;

    if (fallbackTypeId) {
      await query(
        'UPDATE seats SET seat_type_id = $1 WHERE seat_type_id = $2',
        [fallbackTypeId, seatTypeId]
      );
      await query(
        'UPDATE student_subscriptions SET seat_type_id = $1 WHERE seat_type_id = $2',
        [fallbackTypeId, seatTypeId]
      );
      await query(
        'UPDATE waiting_list SET requested_seat_type_id = $1 WHERE requested_seat_type_id = $2',
        [fallbackTypeId, seatTypeId]
      );
    }

    const result = await query(
      'DELETE FROM seat_types WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [seatTypeId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Seat type not found.' });
    }

    res.status(200).json({ success: true, message: 'Seat type deleted successfully.' });
  } catch (err: any) {
    console.error('Error deleting seat type:', err);
    if (err.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete seat type because it is currently assigned to one or more active seats.',
      });
    }
    res.status(500).json({ success: false, message: 'Failed to delete seat type.' });
  }
};

// Zod schemas for new Admin features
const employeeCreateSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  mobile: z.string().min(10, 'Mobile must be at least 10 digits'),
  roleId: z.string().uuid('Invalid Role ID'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  branchId: z.string().uuid('Invalid Branch ID').optional().nullable(),
  salary: z.preprocess((val) => Number(val), z.number().nonnegative()).optional(),
  shiftType: z.enum(['day', 'night']).optional().default('day'),
});

const employeeUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  mobile: z.string().min(10).optional(),
  roleId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
  branchId: z.string().uuid().optional().nullable(),
  salary: z.preprocess((val) => Number(val), z.number().nonnegative()).optional(),
  shiftType: z.enum(['day', 'night']).optional(),
});

const roleCreateSchema = z.object({
  name: z.string().min(2, 'Role name must be at least 2 characters'),
  permissions: z.array(z.string().uuid()),
});

const expenseCreateSchema = z.object({
  category: z.string().min(2, 'Category required'),
  amount: z.number().positive('Amount must be positive'),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date format must be YYYY-MM-DD'),
  remarks: z.string().optional().nullable(),
});

/**
 * Permissions & Roles
 */
export const getPermissions = async (req: Request, res: Response) => {
  try {
    const result = await query(
      "SELECT * FROM permissions WHERE module != 'platform' AND name != 'platform:manage' ORDER BY module ASC, name ASC"
    );
    res.status(200).json({ success: true, permissions: result.rows });
  } catch (err) {
    console.error('Error fetching permissions:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch permissions.' });
  }
};

export const getRoles = async (req: Request, res: Response) => {
  try {
    // Ensure 'Student' role exists for this tenant
    const studentRoleCheck = await query(
      "SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Student'",
      [req.tenantId]
    );
    if (studentRoleCheck.rows.length === 0) {
      await query(
        "INSERT INTO roles (tenant_id, name, is_system_role) VALUES ($1, 'Student', false) ON CONFLICT DO NOTHING",
        [req.tenantId]
      );
    }

    const result = await query(
      `SELECT r.*, COALESCE(json_agg(p.id) FILTER (WHERE p.id IS NOT NULL), '[]') as permissions
       FROM roles r
       LEFT JOIN role_permissions rp ON r.id = rp.role_id
       LEFT JOIN permissions p ON rp.permission_id = p.id
       WHERE (r.tenant_id = $1 OR r.is_system_role = true)
         AND r.name NOT IN ('Platform Admin', 'Student')
       GROUP BY r.id
       ORDER BY r.is_system_role DESC, r.name ASC`,
      [req.tenantId]
    );
    res.status(200).json({ success: true, roles: result.rows });
  } catch (err) {
    console.error('Error fetching roles:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch roles.' });
  }
};

export const createRole = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const { name, permissions } = roleCreateSchema.parse(req.body);
    const normalizedName = name.trim().toLowerCase();
    if (normalizedName === 'platform admin' || normalizedName === 'platformadmin' || normalizedName === 'student') {
      return res.status(400).json({ success: false, message: `Creating '${name}' role is prohibited.` });
    }
    const dbClient = await client.connect();

    try {
      await dbClient.query('BEGIN');

      const roleResult = await dbClient.query(
        "INSERT INTO roles (tenant_id, name, is_system_role) VALUES ($1, $2, false) RETURNING id, name",
        [req.tenantId, name]
      );
      const roleId = roleResult.rows[0].id;

      for (const permId of permissions) {
        await dbClient.query(
          "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)",
          [roleId, permId]
        );
      }

      await dbClient.query('COMMIT');
      res.status(201).json({ success: true, message: 'Role created successfully.', role: roleResult.rows[0] });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating role:', err);
    res.status(500).json({ success: false, message: 'Failed to create role.' });
  }
};

/**
 * Update a role's permissions
 */
export const updateRole = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const roleId = req.params.id;
    const { name, permissions } = roleCreateSchema.parse(req.body);
    const dbClient = await client.connect();

    try {
      await dbClient.query('BEGIN');

      // Verify role belongs to tenant
      const roleCheck = await dbClient.query(
        "SELECT id, name, is_system_role FROM roles WHERE id = $1 AND tenant_id = $2",
        [roleId, req.tenantId]
      );
      if (roleCheck.rows.length === 0) {
        await dbClient.query('ROLLBACK');
        return res.status(404).json({ success: false, message: 'Role not found or unauthorized.' });
      }
      if (req.user?.role === 'Branch Admin' && roleCheck.rows[0].is_system_role) {
        await dbClient.query('ROLLBACK');
        return res.status(403).json({ success: false, message: 'Unauthorized: Branch Admin cannot modify system roles.' });
      }
      if (roleCheck.rows[0].name === 'Super Admin') {
        await dbClient.query('ROLLBACK');
        return res.status(400).json({ success: false, message: 'Editing Super Admin role is prohibited.' });
      }
      if (roleCheck.rows[0].name === 'Branch Admin' && name !== 'Branch Admin') {
        await dbClient.query('ROLLBACK');
        return res.status(400).json({ success: false, message: 'Renaming the Branch Admin system role is prohibited.' });
      }

      // Update role name
      await dbClient.query(
        "UPDATE roles SET name = $1 WHERE id = $2",
        [name, roleId]
      );

      // Clear existing role permissions
      await dbClient.query(
        "DELETE FROM role_permissions WHERE role_id = $1",
        [roleId]
      );

      // Insert updated permission mappings
      for (const permId of permissions) {
        await dbClient.query(
          "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)",
          [roleId, permId]
        );
      }

      await dbClient.query('COMMIT');
      res.status(200).json({ success: true, message: 'Role updated successfully.' });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating role:', err);
    res.status(500).json({ success: false, message: 'Failed to update role.' });
  }
};

/**
 * Delete a custom role
 */
export const deleteRole = async (req: Request, res: Response) => {
  try {
    const roleId = req.params.id;

    // Verify role belongs to tenant and is NOT a system role
    const roleCheck = await query(
      "SELECT id, is_system_role FROM roles WHERE id = $1 AND tenant_id = $2",
      [roleId, req.tenantId]
    );
    if (roleCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Role not found or unauthorized.' });
    }
    if (roleCheck.rows[0].is_system_role) {
      return res.status(400).json({ success: false, message: 'Deleting system roles is prohibited.' });
    }

    await query("DELETE FROM roles WHERE id = $1", [roleId]);

    res.status(200).json({ success: true, message: 'Role deleted successfully.' });
  } catch (err: any) {
    console.error('Error deleting role:', err);
    if (err.code === '23503') { // foreign key violation - RESTRICT
      return res.status(400).json({
        success: false,
        message: 'Cannot delete this role because it is currently assigned to one or more active employees. Please reassign the employees first.',
      });
    }
    res.status(500).json({ success: false, message: 'Failed to delete role.' });
  }
};


/**
 * Employees Management (Users table)
 */
import bcrypt from 'bcryptjs';

export const getEmployees = async (req: Request, res: Response) => {
  try {
    const effectiveBranchId = req.user?.branchId || (req.query.branchId as string);
    let result;
    if (effectiveBranchId) {
      const isBranchAdmin = req.user?.role === 'Branch Admin';
      let q = `SELECT u.id, u.name, u.email, u.mobile, u.is_active, u.created_at, u.branch_id, u.salary, u.shift_type, r.name as role_name, r.id as role_id, b.name as branch_name
         FROM users u
         JOIN roles r ON u.role_id = r.id
         LEFT JOIN branches b ON u.branch_id = b.id
         WHERE u.tenant_id = $1 AND u.branch_id = $2`;
      if (isBranchAdmin) {
        q += " AND r.name != 'Branch Admin'";
      }
      q += " ORDER BY u.created_at DESC";
      result = await query(q, [req.tenantId, effectiveBranchId]);
    } else {
      result = await query(
        `SELECT u.id, u.name, u.email, u.mobile, u.is_active, u.created_at, u.branch_id, u.salary, u.shift_type, r.name as role_name, r.id as role_id, b.name as branch_name
         FROM users u
         JOIN roles r ON u.role_id = r.id
         LEFT JOIN branches b ON u.branch_id = b.id
         WHERE u.tenant_id = $1
         ORDER BY u.created_at DESC`,
        [req.tenantId]
      );
    }
    res.status(200).json({ success: true, employees: result.rows });
  } catch (err) {
    console.error('Error fetching employees:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch employees.' });
  }
};

export const getEmployeeById = async (req: Request, res: Response) => {
  try {
    const employeeId = req.params.id;

    // 1. Employee baseline info + branch
    const empRes = await query(
      `SELECT u.id, u.name, u.email, u.mobile, u.is_active, u.created_at, u.branch_id, u.salary, u.shift_type,
              r.name as role_name, r.id as role_id, b.name as branch_name, b.address as branch_address
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN branches b ON u.branch_id = b.id
       WHERE u.id = $1 AND u.tenant_id = $2`,
      [employeeId, req.tenantId]
    );

    if (empRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    const employee = empRes.rows[0];

    // Branch Admin isolation
    if (req.user?.branchId && employee.branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized employee access.' });
    }

    // 2. Salary Profile
    let salaryProfile = null;
    try {
      const profileRes = await query(
        `SELECT id, employee_id, base_salary, allowances, deductions, bank_name,
                account_number as bank_account_number, account_number,
                ifsc_code as bank_ifsc, ifsc_code, pan_number
         FROM employee_salary_profiles 
         WHERE employee_id = $1`,
        [employeeId]
      );
      salaryProfile = profileRes.rows[0] || null;
    } catch (e) {
      console.warn('Salary profile fetch note:', e);
    }

    // 3. Past Payslips
    let payslips: any[] = [];
    try {
      const payslipsRes = await query(
        `SELECT id, employee_id, month_year, base_salary, allowances, deductions, bonus,
                advance_deduction, unpaid_leaves, leave_deduction, net_salary, status,
                payment_mode, payment_date, payment_date as paid_at, remarks, created_at
         FROM payslips
         WHERE employee_id = $1 
         ORDER BY month_year DESC 
         LIMIT 24`,
        [employeeId]
      );
      payslips = payslipsRes.rows;
    } catch (e) {
      console.warn('Payslips fetch note:', e);
    }

    // 4. Direct Salary Payments
    let salaryPayments: any[] = [];
    try {
      const directSalaryPaymentsRes = await query(
        `SELECT sp.*, u.name as paid_by_name
         FROM salary_payments sp
         LEFT JOIN users u ON sp.paid_by = u.id
         WHERE sp.employee_id = $1
         ORDER BY sp.payment_date DESC, sp.created_at DESC
         LIMIT 24`,
        [employeeId]
      );
      salaryPayments = directSalaryPaymentsRes.rows;
    } catch (e) {
      console.warn('Salary payments fetch note:', e);
    }

    // 5. Attendance History & Statistics
    let attendance: any[] = [];
    let attendanceStats = {
      total_records: 0,
      present_days: 0,
      absent_days: 0,
      half_days: 0,
      leave_days: 0,
      total_hours_worked: 0,
    };

    try {
      const attendanceRes = await query(
        `SELECT id, employee_id, attendance_date, status, check_in, check_out,
                check_in as check_in_time, check_out as check_out_time,
                shift_type, remarks, created_at,
                CASE 
                  WHEN check_in IS NOT NULL AND check_out IS NOT NULL 
                  THEN ROUND((EXTRACT(EPOCH FROM (check_out - check_in)) / 3600)::numeric, 1)
                  ELSE 0
                END as total_hours
         FROM employee_attendance 
         WHERE employee_id = $1 
         ORDER BY attendance_date DESC 
         LIMIT 30`,
        [employeeId]
      );
      attendance = attendanceRes.rows;

      const attendanceStatsRes = await query(
        `SELECT 
           COUNT(*) as total_records,
           COUNT(CASE WHEN status = 'present' THEN 1 END) as present_days,
           COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent_days,
           COUNT(CASE WHEN status = 'half_day' THEN 1 END) as half_days,
           COUNT(CASE WHEN status LIKE 'leave%' THEN 1 END) as leave_days,
           COALESCE(ROUND(SUM(
             CASE 
               WHEN check_in IS NOT NULL AND check_out IS NOT NULL 
               THEN (EXTRACT(EPOCH FROM (check_out - check_in)) / 3600)
               ELSE 0
             END
           )::numeric, 1), 0) as total_hours_worked
         FROM employee_attendance
         WHERE employee_id = $1`,
        [employeeId]
      );
      if (attendanceStatsRes.rows[0]) {
        attendanceStats = attendanceStatsRes.rows[0];
      }
    } catch (e) {
      console.warn('Attendance fetch note:', e);
    }

    // 6. Advances / Loans
    let advances: any[] = [];
    try {
      const advancesRes = await query(
        `SELECT id, employee_id, amount, repayment_monthly,
                repayment_monthly as monthly_deduction, remaining_balance,
                request_date, status, remarks, created_at
         FROM advance_salaries 
         WHERE employee_id = $1 
         ORDER BY created_at DESC 
         LIMIT 10`,
        [employeeId]
      );
      advances = advancesRes.rows;
    } catch (e) {
      console.warn('Advances fetch note:', e);
    }

    res.status(200).json({
      success: true,
      employee,
      salaryProfile,
      payslips,
      directSalaryPayments: salaryPayments,
      salaryPayments,
      attendance,
      attendanceStats,
      advances,
    });
  } catch (err: any) {
    console.error('Error fetching employee details:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch employee details.' });
  }
};

export const createEmployee = async (req: Request, res: Response) => {
  try {
    const data = employeeCreateSchema.parse(req.body);

    // Verify role belongs to tenant or is system
    const roleCheck = await query(
      'SELECT id FROM roles WHERE id = $1 AND (tenant_id = $2 OR is_system_role = true)',
      [data.roleId, req.tenantId]
    );
    if (roleCheck.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid role selection.' });
    }

    if (req.user?.branchId && data.branchId && data.branchId !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized branch selection.' });
    }

    const branchId = req.user?.branchId ? req.user.branchId : (data.branchId || null);

    const passwordHash = await bcrypt.hash(data.password, 10);

    const result = await query(
      `INSERT INTO users (tenant_id, role_id, branch_id, name, email, password_hash, mobile, is_active, salary, shift_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9)
       RETURNING id, name, email, mobile, branch_id, is_active, salary, shift_type`,
      [req.tenantId, data.roleId, branchId, data.name, data.email, passwordHash, data.mobile, data.salary || 0.00, data.shiftType || 'day']
    );

    res.status(201).json({
      success: true,
      message: 'Employee registered successfully.',
      employee: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    if (err.code === '23505') { // unique email error
      return res.status(409).json({ success: false, message: 'Email address already registered.' });
    }
    console.error('Error creating employee:', err);
    res.status(500).json({ success: false, message: 'Failed to create employee.' });
  }
};

export const updateEmployee = async (req: Request, res: Response) => {
  try {
    const employeeId = req.params.id;
    const data = employeeUpdateSchema.parse(req.body);

    // Verify employee belongs to tenant
    let employeeCheck;
    if (req.user?.branchId) {
      employeeCheck = await query(
        'SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND branch_id = $3',
        [employeeId, req.tenantId, req.user.branchId]
      );
    } else {
      employeeCheck = await query(
        'SELECT id FROM users WHERE id = $1 AND tenant_id = $2',
        [employeeId, req.tenantId]
      );
    }
    
    if (employeeCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee profile not found.' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${valIdx}`);
      values.push(data.name);
      valIdx++;
    }
    if (data.email !== undefined) {
      updates.push(`email = $${valIdx}`);
      values.push(data.email);
      valIdx++;
    }
    if (data.mobile !== undefined) {
      updates.push(`mobile = $${valIdx}`);
      values.push(data.mobile);
      valIdx++;
    }
    if (data.roleId !== undefined) {
      updates.push(`role_id = $${valIdx}`);
      values.push(data.roleId);
      valIdx++;
    }
    if (data.isActive !== undefined) {
      updates.push(`is_active = $${valIdx}`);
      values.push(data.isActive);
      valIdx++;
    }
    if (!req.user?.branchId && data.branchId !== undefined) {
      updates.push(`branch_id = $${valIdx}`);
      values.push(data.branchId);
      valIdx++;
    }
    if (data.salary !== undefined) {
      updates.push(`salary = $${valIdx}`);
      values.push(data.salary);
      valIdx++;
    }
    if (data.shiftType !== undefined) {
      updates.push(`shift_type = $${valIdx}`);
      values.push(data.shiftType);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(employeeId);
    const updateResult = await query(
      `UPDATE users SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${valIdx} RETURNING id, name, email, mobile, branch_id, is_active, salary, shift_type`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Employee updated successfully.',
      employee: updateResult.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating employee:', err);
    res.status(500).json({ success: false, message: 'Failed to update employee.' });
  }
};

export const deleteEmployee = async (req: Request, res: Response) => {
  try {
    const employeeId = req.params.id;

    // Prevent deleting oneself
    if (req.user?.id === employeeId) {
      return res.status(400).json({ success: false, message: 'Self deletion prohibited.' });
    }

    let result;
    if (req.user?.branchId) {
      result = await query(
        'DELETE FROM users WHERE id = $1 AND tenant_id = $2 AND branch_id = $3 RETURNING id',
        [employeeId, req.tenantId, req.user.branchId]
      );
    } else {
      result = await query(
        'DELETE FROM users WHERE id = $1 AND tenant_id = $2 RETURNING id',
        [employeeId, req.tenantId]
      );
    }

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    res.status(200).json({ success: true, message: 'Employee deleted successfully.' });
  } catch (err) {
    console.error('Error deleting employee:', err);
    res.status(500).json({ success: false, message: 'Failed to delete employee.' });
  }
};

/**
 * Expenses Management
 */
export const getExpenses = async (req: Request, res: Response) => {
  try {
    let result;
    if (req.user?.branchId) {
      result = await query(
        `SELECT e.*, u.name as logged_by_name
         FROM expenses e
         LEFT JOIN users u ON e.logged_by = u.id
         JOIN branches b ON e.branch_id = b.id
         WHERE b.tenant_id = $1 AND e.branch_id = $2
         ORDER BY e.expense_date DESC, e.created_at DESC`,
        [req.tenantId, req.user.branchId]
      );
    } else {
      result = await query(
        `SELECT e.*, u.name as logged_by_name
         FROM expenses e
         LEFT JOIN users u ON e.logged_by = u.id
         JOIN branches b ON e.branch_id = b.id
         WHERE b.tenant_id = $1
         ORDER BY e.expense_date DESC, e.created_at DESC`,
        [req.tenantId]
      );
    }
    res.status(200).json({ success: true, expenses: result.rows });
  } catch (err) {
    console.error('Error fetching expenses:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch expenses.' });
  }
};

export const createExpense = async (req: Request, res: Response) => {
  try {
    const data = expenseCreateSchema.parse(req.body);

    let branchId;
    if (req.user?.branchId) {
      branchId = req.user.branchId;
    } else {
      const branchRes = await query('SELECT id FROM branches WHERE tenant_id = $1 LIMIT 1', [req.tenantId]);
      if (branchRes.rows.length === 0) {
        return res.status(400).json({ success: false, message: 'No active branch configured under tenant.' });
      }
      branchId = branchRes.rows[0].id;
    }

    const result = await query(
      `INSERT INTO expenses (branch_id, category, amount, expense_date, remarks, logged_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [branchId, data.category, data.amount, data.expenseDate, data.remarks || null, req.user?.id || null]
    );

    res.status(201).json({
      success: true,
      message: 'Expense logged successfully.',
      expense: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error logging expense:', err);
    res.status(500).json({ success: false, message: 'Failed to log expense.' });
  }
};

export const deleteExpense = async (req: Request, res: Response) => {
  try {
    const expenseId = req.params.id;

    let result;
    if (req.user?.branchId) {
      result = await query(
        `DELETE FROM expenses WHERE id = $1 AND branch_id = $2 RETURNING id`,
        [expenseId, req.user.branchId]
      );
    } else {
      result = await query(
        `DELETE FROM expenses WHERE id = $1 AND branch_id IN (
           SELECT id FROM branches WHERE tenant_id = $2
         ) RETURNING id`,
        [expenseId, req.tenantId]
      );
    }

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Expense log not found.' });
    }

    res.status(200).json({ success: true, message: 'Expense deleted successfully.' });
  } catch (err) {
    console.error('Error deleting expense:', err);
    res.status(500).json({ success: false, message: 'Failed to delete expense.' });
  }
};

/**
 * Announcements & Notifications (Mock Send Reminders)
 */
export const sendBulkNotification = async (req: Request, res: Response) => {
  try {
    const notificationSchema = z.object({
      title: z.string().min(2),
      body: z.string().min(5),
      channel: z.enum(['email', 'sms', 'whatsapp', 'push']),
    });

    const { title, body, channel } = notificationSchema.parse(req.body);

    // In a real SaaS center, this would fetch all active student emails/phones and dispatch Twilio/SendGrid templates.
    // For now, log the trigger event in the logs console and return success.
    const isBranchAdmin = !!req.user?.branchId;
    const scopeMsg = isBranchAdmin ? 'to all active members of your branch' : 'to all active members';
    console.log(`[Notification Dispatcher] Sent [${channel}] to active users${isBranchAdmin ? ` of branch ${req.user?.branchId}` : ''}. Title: "${title}" | Message: "${body}"`);

    res.status(200).json({
      success: true,
      message: `Bulk notification dispatched successfully via ${channel.toUpperCase()} ${scopeMsg}.`,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    res.status(500).json({ success: false, message: 'Failed to send bulk notification.' });
  }
};

// -------------------------------------------------------------
// Global Date-Range Calculation Helper (Asia/Kolkata timezone)
// -------------------------------------------------------------
interface DateRangeConfig {
  preset: string;
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  label: string;
  formattedSubtitle: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

function parseDateRange(preset?: string, customStart?: string, customEnd?: string): DateRangeConfig {
  const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
  const now = new Date();
  const istNow = new Date(now.getTime() + istOffsetMs);

  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth(); // 0-indexed
  const d = istNow.getUTCDate();

  const toIstMidnight = (year: number, month: number, day: number) => {
    return new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - istOffsetMs);
  };
  const toIstEndOfDay = (year: number, month: number, day: number) => {
    return new Date(Date.UTC(year, month, day, 23, 59, 59, 999) - istOffsetMs);
  };

  let start: Date;
  let end: Date;
  let activePreset = preset || 'last_30_days';
  let label = '';

  if (activePreset === 'custom' && customStart && customEnd) {
    const [sy, sm, sd] = customStart.split('-').map(Number);
    const [ey, em, ed] = customEnd.split('-').map(Number);
    start = toIstMidnight(sy, sm - 1, sd);
    end = toIstEndOfDay(ey, em - 1, ed);
    label = 'Custom Range';
  } else {
    switch (activePreset) {
      case 'today':
        start = toIstMidnight(y, m, d);
        end = toIstEndOfDay(y, m, d);
        label = 'Today';
        break;
      case 'yesterday':
        start = toIstMidnight(y, m, d - 1);
        end = toIstEndOfDay(y, m, d - 1);
        label = 'Yesterday';
        break;
      case 'last_7_days':
        start = toIstMidnight(y, m, d - 6);
        end = toIstEndOfDay(y, m, d);
        label = 'Last 7 Days';
        break;
      case 'last_3_months':
        start = toIstMidnight(y, m - 3, d);
        end = toIstEndOfDay(y, m, d);
        label = 'Last 3 Months';
        break;
      case 'last_6_months':
        start = toIstMidnight(y, m - 6, d);
        end = toIstEndOfDay(y, m, d);
        label = 'Last 6 Months';
        break;
      case 'last_1_year':
        start = toIstMidnight(y - 1, m, d);
        end = toIstEndOfDay(y, m, d);
        label = 'Last 1 Year';
        break;
      case 'this_month':
        start = toIstMidnight(y, m, 1);
        end = toIstEndOfDay(y, m, d);
        label = 'This Month';
        break;
      case 'previous_month': {
        start = toIstMidnight(y, m - 1, 1);
        const lastDayOfPrevMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
        end = toIstEndOfDay(y, m - 1, lastDayOfPrevMonth);
        label = 'Previous Month';
        break;
      }
      case 'this_year':
        start = toIstMidnight(y, 0, 1);
        end = toIstEndOfDay(y, m, d);
        label = 'This Year';
        break;
      case 'all_time':
        start = toIstMidnight(2020, 0, 1);
        end = toIstEndOfDay(y, m, d);
        label = 'All Time';
        break;
      case 'last_30_days':
      default:
        activePreset = 'last_30_days';
        start = toIstMidnight(y, m, d - 29);
        end = toIstEndOfDay(y, m, d);
        label = 'Last 30 Days';
        break;
    }
  }

  const durationMs = Math.max(1000, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs + 1);

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const startIst = new Date(start.getTime() + istOffsetMs);
  const endIst = new Date(end.getTime() + istOffsetMs);
  let formattedSubtitle = '';
  if (startIst.getUTCFullYear() === endIst.getUTCFullYear() && startIst.getUTCMonth() === endIst.getUTCMonth() && startIst.getUTCDate() === endIst.getUTCDate()) {
    formattedSubtitle = `${months[startIst.getUTCMonth()]} ${startIst.getUTCDate()}, ${startIst.getUTCFullYear()}`;
  } else if (startIst.getUTCFullYear() === endIst.getUTCFullYear()) {
    formattedSubtitle = `${months[startIst.getUTCMonth()]} ${startIst.getUTCDate()} – ${months[endIst.getUTCMonth()]} ${endIst.getUTCDate()}, ${endIst.getUTCFullYear()}`;
  } else {
    formattedSubtitle = `${months[startIst.getUTCMonth()]} ${startIst.getUTCDate()}, ${startIst.getUTCFullYear()} – ${months[endIst.getUTCMonth()]} ${endIst.getUTCDate()}, ${endIst.getUTCFullYear()}`;
  }

  const startIso = `${startIst.getUTCFullYear()}-${String(startIst.getUTCMonth() + 1).padStart(2, '0')}-${String(startIst.getUTCDate()).padStart(2, '0')}`;
  const endIso = `${endIst.getUTCFullYear()}-${String(endIst.getUTCMonth() + 1).padStart(2, '0')}-${String(endIst.getUTCDate()).padStart(2, '0')}`;

  return {
    preset: activePreset,
    start,
    end,
    prevStart,
    prevEnd,
    label,
    formattedSubtitle,
    startDate: startIso,
    endDate: endIso
  };
}

export const getDashboardStats = async (req: Request, res: Response) => {
  try {
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const tenantId = req.tenantId;

    // Enforce branch-level data scoping: Non-Super-Admins are strictly bound to their assigned branchId
    const branchId = isSuperAdmin ? (req.query.branchId as string | undefined) : (req.user?.branchId as string | undefined);
    const { startDate, endDate, preset } = req.query as { startDate?: string; endDate?: string; preset?: string };

    // Parse date range in Asia/Kolkata
    const range = parseDateRange(preset, startDate, endDate);
    const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
    const now = new Date();
    const istNow = new Date(now.getTime() + istOffsetMs);
    const todayStart = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), 0, 0, 0, 0) - istOffsetMs);

    // -------------------------------------------------------------
    // Consolidated High-Performance Query Bundle (Fits in Connection Pool)
    // -------------------------------------------------------------
    const [
      coreCountsRes,
      paymentsSummaryRes,
      expensesSummaryRes,
      payrollSummaryRes,
      subsSummaryRes,
      attendanceSummaryRes,
      seatDistributionRes,
      catExpensesRes,
      recentLogsRes,
      recentSalariesRes,
      recentFeesRes
    ] = await Promise.all([
      // 1. Consolidated Core Entity Counts (Branches, Employees, Students, Seats)
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM branches WHERE tenant_id = $1) as total_branches,
           (SELECT COUNT(*)::int FROM users u JOIN roles r ON u.role_id = r.id JOIN branches b ON u.branch_id = b.id WHERE b.tenant_id = $1 AND r.name = 'Employee' AND ($2::uuid IS NULL OR u.branch_id = $2::uuid)) as total_employees,
           (SELECT COUNT(CASE WHEN s.status = 'active' THEN 1 END)::int FROM students s JOIN branches b ON s.branch_id = b.id WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR s.branch_id = $2::uuid)) as active_students,
           (SELECT COUNT(*)::int FROM students s JOIN branches b ON s.branch_id = b.id WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR s.branch_id = $2::uuid)) as total_students,
           (SELECT COUNT(CASE WHEN s.status = 'expired' THEN 1 END)::int FROM students s JOIN branches b ON s.branch_id = b.id WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR s.branch_id = $2::uuid)) as expired_students,
           (SELECT COUNT(*)::int FROM seats se JOIN rooms r ON se.room_id = r.id JOIN floors f ON r.floor_id = f.id JOIN branches b ON f.branch_id = b.id WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR b.id = $2::uuid)) as total_seats,
           (SELECT COUNT(CASE WHEN se.status = 'occupied' THEN 1 END)::int FROM seats se JOIN rooms r ON se.room_id = r.id JOIN floors f ON r.floor_id = f.id JOIN branches b ON f.branch_id = b.id WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR b.id = $2::uuid)) as occupied_seats,
           (SELECT COUNT(CASE WHEN se.status = 'available' THEN 1 END)::int FROM seats se JOIN rooms r ON se.room_id = r.id JOIN floors f ON r.floor_id = f.id JOIN branches b ON f.branch_id = b.id WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR b.id = $2::uuid)) as available_seats`,
        [tenantId, branchId || null]
      ),

      // 2. Consolidated Payments (Period, Prev Period, Today, Lifetime)
      query(
        `SELECT 
           COALESCE(SUM(CASE WHEN p.payment_date >= $2 AND p.payment_date <= $3 THEN p.amount END), 0) as period_collection,
           COALESCE(SUM(CASE WHEN p.payment_date >= $4 AND p.payment_date <= $5 THEN p.amount END), 0) as prev_collection,
           COALESCE(SUM(CASE WHEN p.payment_date >= $6 THEN p.amount END), 0) as today_collection,
           COALESCE(SUM(p.amount), 0) as all_time_revenue
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND p.payment_status = 'completed'
           AND ($7::uuid IS NULL OR s.branch_id = $7::uuid)`,
        [tenantId, range.start, range.end, range.prevStart, range.prevEnd, todayStart, branchId || null]
      ),

      // 3. Consolidated Expenses (Period, Prev Period, Lifetime)
      query(
        `SELECT
           COALESCE(SUM(CASE WHEN e.expense_date >= $2::date AND e.expense_date <= $3::date THEN e.amount END), 0) as period_expenses,
           COALESCE(SUM(CASE WHEN e.expense_date >= $4::date AND e.expense_date <= $5::date THEN e.amount END), 0) as prev_expenses,
           COALESCE(SUM(e.amount), 0) as all_time_expenses
         FROM expenses e
         JOIN branches b ON e.branch_id = b.id
         WHERE b.tenant_id = $1 AND e.category != 'salary'
           AND ($6::uuid IS NULL OR e.branch_id = $6::uuid)`,
        [tenantId, range.startDate, range.endDate, range.prevStart.toISOString().split('T')[0], range.prevEnd.toISOString().split('T')[0], branchId || null]
      ),

      // 4. Consolidated Payroll (Period, Prev Period, Lifetime)
      query(
        `SELECT 
           COALESCE(SUM(CASE WHEN p.payment_date >= $2 AND p.payment_date <= $3 THEN p.net_salary END), 0) as period_payroll,
           COALESCE(SUM(CASE WHEN p.payment_date >= $4 AND p.payment_date <= $5 THEN p.net_salary END), 0) as prev_payroll,
           COALESCE(SUM(p.net_salary), 0) as all_time_payroll
         FROM payslips p
         JOIN users u ON p.employee_id = u.id
         LEFT JOIN branches b ON u.branch_id = b.id
         WHERE u.tenant_id = $1 AND p.status = 'paid'
           AND ($6::uuid IS NULL OR u.branch_id = $6::uuid)`,
        [tenantId, range.start, range.end, range.prevStart, range.prevEnd, branchId || null]
      ),

      // 5. Consolidated Subscriptions (Pending Dues & Upcoming Renewals)
      query(
        `SELECT 
           COALESCE(SUM(ss.due_amount), 0) as pending_collections,
           COUNT(CASE WHEN ss.end_date <= CURRENT_DATE + INTERVAL '7 days' THEN 1 END)::int as pending_renewals
         FROM student_subscriptions ss
         JOIN students s ON ss.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND ss.status = 'active'
           AND ($2::uuid IS NULL OR s.branch_id = $2::uuid)`,
        [tenantId, branchId || null]
      ),

      // 6. Consolidated Attendance (Today Check-ins & Currently Present)
      query(
        `SELECT 
           COUNT(DISTINCT a.student_id)::int as today_checkins,
           COUNT(CASE WHEN a.check_out_time IS NULL THEN 1 END)::int as currently_present
         FROM attendance_sessions a
         JOIN students s ON a.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND a.check_in_time >= $2
           AND ($3::uuid IS NULL OR s.branch_id = $3::uuid)`,
        [tenantId, todayStart, branchId || null]
      ),

      // 7. Seat Distribution Breakdown
      query(
        `SELECT se.status, COUNT(*)::int as count 
         FROM seats se 
         JOIN rooms r ON se.room_id = r.id 
         JOIN floors f ON r.floor_id = f.id 
         JOIN branches b ON f.branch_id = b.id
         WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR b.id = $2::uuid)
         GROUP BY se.status`,
        [tenantId, branchId || null]
      ),

      // 8. Category Expense Breakdown for Selected Period
      query(
        `SELECT e.category, COALESCE(SUM(e.amount), 0) as total 
         FROM expenses e 
         JOIN branches b ON e.branch_id = b.id
         WHERE b.tenant_id = $1 AND e.category != 'salary' AND e.expense_date >= $2::date AND e.expense_date <= $3::date
           AND ($4::uuid IS NULL OR e.branch_id = $4::uuid) 
         GROUP BY e.category`,
        [tenantId, range.startDate, range.endDate, branchId || null]
      ),

      // 9. Recent Activity Logs (Union of payments, attendance, payroll)
      query(
        `(
          SELECT 'Check-In' as action, s.name || ' checked into seat ' || COALESCE(se.seat_number, 'N/A') || ' (' || COALESCE(sh.name, 'N/A') || ')' as detail, a.check_in_time as event_time
          FROM attendance_sessions a
          JOIN students s ON a.student_id = s.id
          LEFT JOIN seats se ON s.assigned_seat_id = se.id
          LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
          JOIN branches b ON s.branch_id = b.id
          WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR s.branch_id = $2::uuid)
        )
        UNION ALL
        (
          SELECT 'Fee Collected' as action, 'Collected ₹' || p.amount || ' from ' || s.name || ' for ' || pl.name as detail, p.payment_date as event_time
          FROM payments p
          JOIN student_subscriptions ss ON p.subscription_id = ss.id
          JOIN students s ON ss.student_id = s.id
          JOIN plans pl ON ss.plan_id = pl.id
          JOIN branches b ON s.branch_id = b.id
          WHERE b.tenant_id = $1 AND ($2::uuid IS NULL OR s.branch_id = $2::uuid)
        )
        UNION ALL
        (
          SELECT 'Salary Paid' as action, 'Paid ₹' || p.net_salary || ' to ' || u.name as detail, p.payment_date as event_time
          FROM payslips p
          JOIN users u ON p.employee_id = u.id
          LEFT JOIN branches b ON u.branch_id = b.id
          WHERE u.tenant_id = $1 AND p.status = 'paid' AND ($2::uuid IS NULL OR u.branch_id = $2::uuid)
        )
        ORDER BY event_time DESC LIMIT 6`,
        [tenantId, branchId || null]
      ),

      // 10. Recent Salary Payments
      query(
        `SELECT p.id, u.name as employee_name, p.month_year, p.net_salary, p.payment_mode, p.payment_date
         FROM payslips p 
         JOIN users u ON p.employee_id = u.id 
         LEFT JOIN branches b ON u.branch_id = b.id
         WHERE u.tenant_id = $1 AND p.status = 'paid' AND ($2::uuid IS NULL OR u.branch_id = $2::uuid)
         ORDER BY p.payment_date DESC LIMIT 5`,
        [tenantId, branchId || null]
      ),

      // 11. Recent Fee Collections
      query(
        `SELECT p.id, s.name as student_name, pl.name as plan_name, p.amount, p.payment_mode, p.payment_date
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         JOIN plans pl ON ss.plan_id = pl.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND p.payment_status = 'completed' AND ($2::uuid IS NULL OR s.branch_id = $2::uuid)
         ORDER BY p.payment_date DESC LIMIT 5`,
        [tenantId, branchId || null]
      )
    ]);

    // -------------------------------------------------------------
    // Metric Calculations
    // -------------------------------------------------------------
    const coreCounts = coreCountsRes.rows[0] || {};
    const totalBranches = parseInt(coreCounts.total_branches || '0', 10);
    const activeStudentsCount = parseInt(coreCounts.active_students || '0', 10);
    const totalStudents = parseInt(coreCounts.total_students || '0', 10);
    const expiredStudentsCount = parseInt(coreCounts.expired_students || '0', 10);
    const totalEmployees = parseInt(coreCounts.total_employees || '0', 10);

    const totalSeats = parseInt(coreCounts.total_seats || '0', 10);
    const occupiedSeats = parseInt(coreCounts.occupied_seats || '0', 10);
    const availableSeats = parseInt(coreCounts.available_seats || '0', 10);
    const seatOccupancyPercent = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;

    const paySummary = paymentsSummaryRes.rows[0] || {};
    const expSummary = expensesSummaryRes.rows[0] || {};
    const payrSummary = payrollSummaryRes.rows[0] || {};
    const subSummary = subsSummaryRes.rows[0] || {};

    // Period-dependent financial figures
    const periodCollection = parseFloat(paySummary.period_collection || '0');
    const prevCollection = parseFloat(paySummary.prev_collection || '0');
    const periodExpenses = parseFloat(expSummary.period_expenses || '0');
    const prevExpenses = parseFloat(expSummary.prev_expenses || '0');
    const periodPayroll = parseFloat(payrSummary.period_payroll || '0');
    const prevPayroll = parseFloat(payrSummary.prev_payroll || '0');
    const periodNetProfit = periodCollection - periodExpenses - periodPayroll;
    const prevNetProfit = prevCollection - prevExpenses - prevPayroll;

    // Lifetime figures
    const todayCollection = parseFloat(paySummary.today_collection || '0');
    const allTimeRevenue = parseFloat(paySummary.all_time_revenue || '0');
    const allTimeExpenses = parseFloat(expSummary.all_time_expenses || '0');
    const allTimePayroll = parseFloat(payrSummary.all_time_payroll || '0');
    const allTimeNetProfit = allTimeRevenue - allTimeExpenses - allTimePayroll;
    const pendingCollectionsVal = parseFloat(subSummary.pending_collections || '0');

    // Growth Percentage Calculator
    const calcGrowth = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? '+100%' : '+0%';
      const pct = Math.round(((curr - prev) / prev) * 100);
      return `${pct >= 0 ? '+' : ''}${pct}%`;
    };

    const collectionsGrowth = calcGrowth(periodCollection, prevCollection);
    const expensesGrowth = calcGrowth(periodExpenses, prevExpenses);
    const netProfitGrowth = calcGrowth(periodNetProfit, prevNetProfit);

    // -------------------------------------------------------------
    // Dynamic Chart Data Generation (Financial Graph)
    // -------------------------------------------------------------
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const daysSpan = Math.max(1, Math.round((range.end.getTime() - range.start.getTime()) / (24 * 60 * 60 * 1000)));

    let financialData: Array<{ name: string; Revenue: number; Expenses: number; Payroll: number; Profit: number }> = [];

    if (daysSpan <= 7) {
      // 7-Day breakdown: Day-by-day points
      const daysCount = Math.max(1, Math.min(daysSpan, 7));
      const dailyBuckets: Array<{ label: string; dayKey: string; rev: number }> = [];
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

      for (let i = daysCount - 1; i >= 0; i--) {
        const dObj = new Date(range.end.getTime() + istOffsetMs);
        dObj.setUTCDate(dObj.getUTCDate() - i);
        const yVal = dObj.getUTCFullYear();
        const mVal = dObj.getUTCMonth();
        const dVal = dObj.getUTCDate();
        const dayKey = `${yVal}-${String(mVal + 1).padStart(2, '0')}-${String(dVal).padStart(2, '0')}`;
        const label = `${dayNames[dObj.getUTCDay()]} ${dVal}`;
        dailyBuckets.push({ label, dayKey, rev: 0 });
      }

      const dailyRevRes = await query(
        `SELECT TO_CHAR(p.payment_date AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') as day_key,
                COALESCE(SUM(p.amount), 0) as total
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND p.payment_status = 'completed' AND p.payment_date >= $2 AND p.payment_date <= $3
         ${branchId ? 'AND s.branch_id = $4' : ''}
         GROUP BY day_key`,
        branchId ? [tenantId, range.start, range.end, branchId] : [tenantId, range.start, range.end]
      );

      dailyRevRes.rows.forEach((r: any) => {
        const bucket = dailyBuckets.find(b => b.dayKey === r.day_key);
        if (bucket) bucket.rev = parseFloat(r.total || '0');
      });

      financialData = dailyBuckets.map(b => ({
        name: b.label,
        Revenue: b.rev,
        Expenses: 0,
        Payroll: 0,
        Profit: b.rev
      }));
    } else if (daysSpan <= 35) {
      // ~30 Days: 6 evenly spaced time interval buckets
      const bucketCount = 6;
      const stepMs = (range.end.getTime() - range.start.getTime()) / bucketCount;
      const buckets: Array<{ label: string; start: Date; end: Date; rev: number }> = [];

      for (let i = 0; i < bucketCount; i++) {
        const bStart = new Date(range.start.getTime() + i * stepMs);
        const bEnd = new Date(Math.min(range.end.getTime(), range.start.getTime() + (i + 1) * stepMs - 1));
        const sIst = new Date(bStart.getTime() + istOffsetMs);
        const eIst = new Date(bEnd.getTime() + istOffsetMs);
        const label = `${months[sIst.getUTCMonth()]} ${sIst.getUTCDate()}`;
        buckets.push({ label, start: bStart, end: bEnd, rev: 0 });
      }

      const periodPaymentsRes = await query(
        `SELECT p.payment_date, p.amount
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND p.payment_status = 'completed' AND p.payment_date >= $2 AND p.payment_date <= $3
         ${branchId ? 'AND s.branch_id = $4' : ''}`,
        branchId ? [tenantId, range.start, range.end, branchId] : [tenantId, range.start, range.end]
      );

      periodPaymentsRes.rows.forEach((r: any) => {
        const pDate = new Date(r.payment_date);
        const amt = parseFloat(r.amount || '0');
        const b = buckets.find(bkt => pDate >= bkt.start && pDate <= bkt.end);
        if (b) b.rev += amt;
      });

      financialData = buckets.map(b => ({
        name: b.label,
        Revenue: b.rev,
        Expenses: 0,
        Payroll: 0,
        Profit: b.rev
      }));
    } else {
      // Monthly points for longer ranges
      const monthsBack = Math.min(12, Math.max(3, Math.ceil(daysSpan / 30)));
      const monthsList: Array<{ label: string; monthKey: string }> = [];

      for (let i = monthsBack - 1; i >= 0; i--) {
        const curM = new Date(range.end.getTime() + istOffsetMs);
        curM.setUTCMonth(curM.getUTCMonth() - i);
        const label = months[curM.getUTCMonth()];
        const monthKey = `${curM.getUTCFullYear()}-${String(curM.getUTCMonth() + 1).padStart(2, '0')}`;
        monthsList.push({ label, monthKey });
      }

      const revByMonthRes = await query(
        `SELECT TO_CHAR(p.payment_date AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') as month_key,
                COALESCE(SUM(p.amount), 0) as revenue
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND p.payment_status = 'completed' AND p.payment_date >= $2 AND p.payment_date <= $3
         ${branchId ? 'AND s.branch_id = $4' : ''}
         GROUP BY month_key`,
        branchId ? [tenantId, range.start, range.end, branchId] : [tenantId, range.start, range.end]
      );

      financialData = monthsList.map(m => {
        const revRow = revByMonthRes.rows.find((r: any) => r.month_key === m.monthKey);
        const revenue = parseFloat(revRow?.revenue || '0');
        return {
          name: m.label,
          Revenue: revenue,
          Expenses: 0,
          Payroll: 0,
          Profit: revenue
        };
      });
    }

    // -------------------------------------------------------------
    // Student Growth Graph Data (Historical Admission Trend - Single Query)
    // -------------------------------------------------------------
    const targetMonths: Array<{ label: string; date: Date }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i + 1);
      d.setDate(0);
      d.setHours(23, 59, 59, 999);
      const monthLabel = d.toLocaleString('default', { month: 'short' });
      targetMonths.push({ label: monthLabel, date: d });
    }

    const growthRes = await query(
      `SELECT 
         COUNT(CASE WHEN s.admission_date <= $2 THEN 1 END)::int as m0,
         COUNT(CASE WHEN s.admission_date <= $3 THEN 1 END)::int as m1,
         COUNT(CASE WHEN s.admission_date <= $4 THEN 1 END)::int as m2,
         COUNT(CASE WHEN s.admission_date <= $5 THEN 1 END)::int as m3,
         COUNT(CASE WHEN s.admission_date <= $6 THEN 1 END)::int as m4,
         COUNT(CASE WHEN s.admission_date <= $7 THEN 1 END)::int as m5
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       WHERE b.tenant_id = $1 AND ($8::uuid IS NULL OR s.branch_id = $8::uuid)`,
      [
        tenantId,
        targetMonths[0].date,
        targetMonths[1].date,
        targetMonths[2].date,
        targetMonths[3].date,
        targetMonths[4].date,
        targetMonths[5].date,
        branchId || null
      ]
    );

    const growthRow = growthRes.rows[0] || {};
    const studentGrowthData = targetMonths.map((m, idx) => ({
      name: m.label,
      Students: parseInt(growthRow[`m${idx}`] || '0', 10)
    }));

    // -------------------------------------------------------------
    // Category Expense Breakdown for Selected Period
    // -------------------------------------------------------------
    const breakdownMap: { [key: string]: number } = {
      Payroll: periodPayroll,
      Electricity: 0,
      Internet: 0,
      Maintenance: 0,
      Rent: 0,
      Stationery: 0,
      Marketing: 0,
      Miscellaneous: 0
    };

    catExpensesRes.rows.forEach((row: any) => {
      const category = row.category;
      const totalVal = parseFloat(row.total || '0');
      const lower = category.toLowerCase();
      if (lower === 'electricity') breakdownMap.Electricity = totalVal;
      else if (lower === 'internet') breakdownMap.Internet = totalVal;
      else if (lower === 'maintenance') breakdownMap.Maintenance = totalVal;
      else if (lower === 'rent') breakdownMap.Rent = totalVal;
      else if (lower === 'stationery') breakdownMap.Stationery = totalVal;
      else if (lower === 'marketing') breakdownMap.Marketing = totalVal;
      else breakdownMap.Miscellaneous += totalVal;
    });

    const expenseBreakdown = Object.keys(breakdownMap).map(key => ({
      category: key,
      amount: breakdownMap[key]
    }));

    // -------------------------------------------------------------
    // Cross-Branch Comparison Data (Optimized Pre-Aggregated CTEs)
    // -------------------------------------------------------------
    const comparisonRes = await query(
      `WITH branch_student_counts AS (
         SELECT branch_id, COUNT(*)::int as active_students_count
         FROM students
         WHERE status = 'active'
         GROUP BY branch_id
       ),
       branch_revenue AS (
         SELECT s.branch_id, COALESCE(SUM(p.amount), 0) as period_revenue
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         WHERE p.payment_status = 'completed' AND p.payment_date >= $2 AND p.payment_date <= $3
         GROUP BY s.branch_id
       ),
       branch_seat_counts AS (
         SELECT f.branch_id, 
                COUNT(se.id)::int as total_seats,
                COUNT(CASE WHEN se.status = 'occupied' THEN 1 END)::int as occupied_seats
         FROM seats se
         JOIN rooms r ON se.room_id = r.id
         JOIN floors f ON r.floor_id = f.id
         GROUP BY f.branch_id
       ),
       branch_dues AS (
         SELECT s.branch_id, COALESCE(SUM(ss.due_amount), 0) as pending_collections
         FROM student_subscriptions ss
         JOIN students s ON ss.student_id = s.id
         WHERE ss.status = 'active'
         GROUP BY s.branch_id
       )
       SELECT 
         b.id,
         b.name,
         COALESCE(bsc.active_students_count, 0) as active_students_count,
         COALESCE(br.period_revenue, 0) as period_revenue,
         COALESCE(bse.total_seats, 0) as total_seats,
         COALESCE(bse.occupied_seats, 0) as occupied_seats,
         COALESCE(bd.pending_collections, 0) as pending_collections
       FROM branches b
       LEFT JOIN branch_student_counts bsc ON bsc.branch_id = b.id
       LEFT JOIN branch_revenue br ON br.branch_id = b.id
       LEFT JOIN branch_seat_counts bse ON bse.branch_id = b.id
       LEFT JOIN branch_dues bd ON bd.branch_id = b.id
       WHERE b.tenant_id = $1 AND ($4::uuid IS NULL OR b.id = $4::uuid)
       ORDER BY b.name ASC`,
      [tenantId, range.start, range.end, branchId || null]
    );

    const branchComparisonData = comparisonRes.rows.map((row: any) => {
      const tSeats = parseInt(row.total_seats || '0', 10);
      const oSeats = parseInt(row.occupied_seats || '0', 10);
      const occupancyPercent = tSeats > 0 ? Math.round((oSeats / tSeats) * 100) : 0;
      return {
        id: row.id,
        name: row.name,
        activeStudentsCount: parseInt(row.active_students_count || '0', 10),
        monthlyRevenue: parseFloat(row.period_revenue || '0'),
        periodRevenue: parseFloat(row.period_revenue || '0'),
        totalSeats: tSeats,
        occupiedSeats: oSeats,
        occupancyPercent,
        pendingCollections: parseFloat(row.pending_collections || '0')
      };
    });

    // Seat Distribution Mapping
    const distributionMap: { [key: string]: number } = { available: 0, occupied: 0, reserved: 0, maintenance: 0 };
    seatDistributionRes.rows.forEach((row: any) => {
      distributionMap[row.status] = parseInt(row.count || '0', 10);
    });
    const seatDistributionData = [
      { name: 'Available', value: distributionMap.available },
      { name: 'Occupied', value: distributionMap.occupied },
      { name: 'Reserved', value: distributionMap.reserved },
      { name: 'Maintenance', value: distributionMap.maintenance }
    ];

    // Expiry Warnings
    const expiryRes = await query(
      `SELECT ss.id, s.name, se.seat_number, ss.end_date, (ss.end_date - CURRENT_DATE) as days_left
       FROM student_subscriptions ss JOIN students s ON ss.student_id = s.id LEFT JOIN seats se ON s.assigned_seat_id = se.id JOIN branches b ON s.branch_id = b.id
       WHERE b.tenant_id = $1 AND ss.status = 'active' AND ss.end_date <= CURRENT_DATE + INTERVAL '7 days' ${branchId ? 'AND s.branch_id = $2' : ''}
       ORDER BY ss.end_date ASC LIMIT 5`,
      branchId ? [tenantId, branchId] : [tenantId]
    );
    const expiryWarnings = expiryRes.rows.map((row: any) => {
      const daysLeft = parseInt(row.days_left || '0', 10);
      let expiryText = '';
      if (daysLeft === 0) expiryText = 'Expires Today';
      else if (daysLeft < 0) expiryText = 'Expired';
      else expiryText = `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
      return {
        id: row.id,
        name: row.name,
        seat: row.seat_number || 'No Seat',
        expiry: expiryText,
        status: daysLeft <= 1 ? 'critical' : 'warning'
      };
    });

    const timeAgo = (dateStr: string) => {
      const seconds = Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / 1000);
      if (seconds < 60) return 'Just now';
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes} min${minutes > 1 ? 's' : ''} ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
      const days = Math.floor(hours / 24);
      return `${days} day${days > 1 ? 's' : ''} ago`;
    };

    const recentLogs = recentLogsRes.rows.map((row: any, idx: number) => ({
      id: idx + 1,
      action: row.action,
      detail: row.detail,
      time: timeAgo(row.event_time)
    }));

    const recentSalaryPayments = recentSalariesRes.rows.map((row: any) => ({
      id: row.id,
      employeeName: row.employee_name,
      monthYear: row.month_year,
      netSalary: parseFloat(row.net_salary || '0'),
      paymentMode: row.payment_mode,
      paymentDate: row.payment_date
    }));

    const recentFeeCollections = recentFeesRes.rows.map((row: any) => ({
      id: row.id,
      studentName: row.student_name,
      planName: row.plan_name,
      amount: parseFloat(row.amount || '0'),
      paymentMode: row.payment_mode,
      paymentDate: row.payment_date
    }));

    // Send unified, optimized dashboard payload
    res.status(200).json({
      success: true,
      stats: {
        // Lifetime / current-state metrics
        totalBranches,
        totalStudents,
        activeStudentsCount,
        expiredStudentsCount,
        totalEmployees,
        availableSeats,
        occupiedSeats,
        totalSeats,
        seatOccupancyPercent,
        todayCollection,
        allTimeRevenue,
        allTimeExpenses,
        allTimePayroll,
        allTimeNetProfit,
        pendingCollectionsVal,
        seatDistributionData,
        todayCheckInsCount: parseInt(attendanceSummaryRes.rows[0]?.today_checkins || '0', 10),
        currentlyPresentCount: parseInt(attendanceSummaryRes.rows[0]?.currently_present || '0', 10),
        pendingRenewalsCount: parseInt(subsSummaryRes.rows[0]?.pending_renewals || '0', 10),
        expiryWarnings,
        recentLogs,
        recentSalaryPayments,
        recentFeeCollections,

        // Period-dependent metrics
        periodCollection,
        periodRevenue: periodCollection,
        totalRevenue: periodCollection,
        periodExpenses,
        totalExpenses: periodExpenses,
        periodPayroll,
        totalPayroll: periodPayroll,
        periodNetProfit,
        netProfit: periodNetProfit,
        monthlyRevenueVal: periodCollection,
        monthlyExpensesVal: periodExpenses,
        monthlyPayrollVal: periodPayroll,
        monthlyNetProfit: periodNetProfit,
        collectionsGrowth,
        expensesGrowth,
        netProfitGrowth,

        // Charts & breakdowns
        financialData,
        studentGrowthData,
        expenseBreakdown,
        branchComparisonData,

        // Summary & Range objects for toolbar & banner
        range: {
          preset: range.preset,
          startDate: range.startDate,
          endDate: range.endDate,
          label: range.label,
          formattedSubtitle: range.formattedSubtitle
        },
        summary: {
          preset: range.preset,
          startDate: range.startDate,
          endDate: range.endDate,
          label: range.label,
          formattedSubtitle: range.formattedSubtitle,
          collections: periodCollection,
          collectionsGrowth,
          expenses: periodExpenses,
          expensesGrowth,
          netProfit: periodNetProfit,
          netProfitGrowth
        }
      }
    });
  } catch (err: any) {
    console.error('Error fetching dashboard stats:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch dashboard stats.' });
  }
};

const paySalarySchema = z.object({
  employeeId: z.string().uuid('Invalid Employee ID'),
  amount: z.preprocess((val) => Number(val), z.number().positive('Amount must be positive')),
  bonus: z.preprocess((val) => val ? Number(val) : 0, z.number().nonnegative()).optional(),
  incentive: z.preprocess((val) => val ? Number(val) : 0, z.number().nonnegative()).optional(),
  paymentMode: z.enum(['cash', 'bank_transfer', 'cheque', 'upi']),
  remarks: z.string().optional(),
});

/**
 * Record an employee salary payment (logs both in salary_payments and branch expenses)
 */
export const paySalary = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = paySalarySchema.parse(req.body);
    const tenantId = req.tenantId;
    const adminId = req.user?.id;
    const isSuperAdmin = !req.user?.branchId;
    const adminBranchId = req.user?.branchId;

    // Verify employee exists and belongs to correct tenant and branch
    let employeeQuery = 'SELECT id, name, branch_id FROM users WHERE id = $1 AND tenant_id = $2';
    const employeeParams = [data.employeeId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      employeeQuery += ' AND branch_id = $3';
      employeeParams.push(adminBranchId);
    }
    const employeeRes = await query(employeeQuery, employeeParams);
    if (employeeRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found or belongs to another branch.' });
    }
    const employee = employeeRes.rows[0];
    const employeeBranchId = employee.branch_id;
    if (!employeeBranchId) {
      return res.status(400).json({ success: false, message: 'Employee is not assigned to any branch.' });
    }

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      // Record Salary Payment
      const salaryRes = await dbClient.query(
        `INSERT INTO salary_payments (employee_id, amount, bonus, incentive, payment_mode, status, remarks, paid_by)
         VALUES ($1, $2, $3, $4, $5, 'paid', $6, $7)
         RETURNING *`,
        [data.employeeId, data.amount, data.bonus || 0, data.incentive || 0, data.paymentMode, data.remarks || null, adminId]
      );

      // Record automatically as a branch Expense
      const totalAmount = data.amount + (data.bonus || 0) + (data.incentive || 0);
      const expenseRemarks = `Salary paid to ${employee.name} (Base: ₹${data.amount}, Bonus: ₹${data.bonus || 0}, Incentive: ₹${data.incentive || 0}). ${data.remarks || ''}`.trim();
      await dbClient.query(
        `INSERT INTO expenses (branch_id, category, amount, expense_date, remarks, logged_by)
         VALUES ($1, 'salary', $2, CURRENT_DATE, $3, $4)`,
        [employeeBranchId, totalAmount, expenseRemarks, adminId]
      );

      await dbClient.query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Salary payment recorded successfully and logged as a branch expense.',
        payment: salaryRes.rows[0],
      });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error logging salary payment:', err);
    res.status(500).json({ success: false, message: 'Failed to record salary payment.' });
  }
};

const paySalaryBulkSchema = z.object({
  bonus: z.preprocess((val) => val ? Number(val) : 0, z.number().nonnegative()).optional(),
  incentive: z.preprocess((val) => val ? Number(val) : 0, z.number().nonnegative()).optional(),
  paymentMode: z.enum(['cash', 'bank_transfer', 'cheque', 'upi']),
  remarks: z.string().optional(),
});

/**
 * Record bulk salary payments for all active employees in a branch (or tenant)
 */
export const paySalaryBulk = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = paySalaryBulkSchema.parse(req.body);
    const tenantId = req.tenantId;
    const adminId = req.user?.id;
    const isSuperAdmin = !req.user?.branchId;
    const adminBranchId = req.user?.branchId;

    // Fetch all active employees with salary > 0 in the branch/tenant, excluding Super Admin
    let empQuery = `
      SELECT u.id, u.name, u.branch_id, u.salary 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.tenant_id = $1 AND u.is_active = true AND u.salary > 0 AND r.name != 'Super Admin'
    `;
    const params = [tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      empQuery += ' AND u.branch_id = $2';
      params.push(adminBranchId);
    }

    const empRes = await query(empQuery, params);
    if (empRes.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'No active employees with a configured salary found.' });
    }

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      const payments = [];
      for (const employee of empRes.rows) {
        const salaryAmount = parseFloat(employee.salary);
        const employeeBranchId = employee.branch_id;
        if (!employeeBranchId) continue;

        const bonus = data.bonus || 0;
        const incentive = data.incentive || 0;
        const totalAmount = salaryAmount + bonus + incentive;

        // Record Salary Payment
        const salaryRes = await dbClient.query(
          `INSERT INTO salary_payments (employee_id, amount, bonus, incentive, payment_mode, status, remarks, paid_by)
           VALUES ($1, $2, $3, $4, $5, 'paid', $6, $7)
           RETURNING *`,
          [employee.id, salaryAmount, bonus, incentive, data.paymentMode, data.remarks || 'Bulk salary disburse', adminId]
        );

        // Record automatically as a branch Expense
        const expenseRemarks = `Bulk salary paid to ${employee.name} (Base: ₹${salaryAmount}, Bonus: ₹${bonus}, Incentive: ₹${incentive}). ${data.remarks || ''}`.trim();
        await dbClient.query(
          `INSERT INTO expenses (branch_id, category, amount, expense_date, remarks, logged_by)
           VALUES ($1, 'salary', $2, CURRENT_DATE, $3, $4)`,
          [employeeBranchId, totalAmount, expenseRemarks, adminId]
        );
        payments.push(salaryRes.rows[0]);
      }

      await dbClient.query('COMMIT');
      res.status(201).json({
        success: true,
        message: `Bulk salary payments recorded successfully for ${payments.length} employees.`,
        payments,
      });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error logging bulk salary payments:', err);
    res.status(500).json({ success: false, message: 'Failed to record bulk salary payments.' });
  }
};

const paySalarySelectedSchema = z.object({
  employeeIds: z.array(z.string().uuid('Invalid Employee ID')),
  bonus: z.preprocess((val) => val ? Number(val) : 0, z.number().nonnegative()).optional(),
  incentive: z.preprocess((val) => val ? Number(val) : 0, z.number().nonnegative()).optional(),
  paymentMode: z.enum(['cash', 'bank_transfer', 'cheque', 'upi']),
  remarks: z.string().optional(),
});

/**
 * Record salary payments for selected active employees in a branch (or tenant)
 */
export const paySalarySelected = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = paySalarySelectedSchema.parse(req.body);
    const tenantId = req.tenantId;
    const adminId = req.user?.id;
    const isSuperAdmin = !req.user?.branchId;
    const adminBranchId = req.user?.branchId;

    if (data.employeeIds.length === 0) {
      return res.status(400).json({ success: false, message: 'No employees selected.' });
    }

    // Verify all selected employees exist, are active, and belong to correct tenant and branch, excluding Super Admin
    let verifyQuery = `
      SELECT u.id, u.name, u.branch_id, u.salary 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = ANY($1) AND u.tenant_id = $2 AND u.is_active = true AND r.name != 'Super Admin'
    `;
    const verifyParams: any[] = [data.employeeIds, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      verifyQuery += ' AND u.branch_id = $3';
      verifyParams.push(adminBranchId);
    }

    const verifyRes = await query(verifyQuery, verifyParams);
    if (verifyRes.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid active employees found for payment.' });
    }

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      const payments = [];
      for (const employee of verifyRes.rows) {
        const salaryAmount = parseFloat(employee.salary);
        const employeeBranchId = employee.branch_id;
        if (!employeeBranchId) continue;

        const bonus = data.bonus || 0;
        const incentive = data.incentive || 0;
        const totalAmount = salaryAmount + bonus + incentive;

        // Record Salary Payment
        const salaryRes = await dbClient.query(
          `INSERT INTO salary_payments (employee_id, amount, bonus, incentive, payment_mode, status, remarks, paid_by)
           VALUES ($1, $2, $3, $4, $5, 'paid', $6, $7)
           RETURNING *`,
          [employee.id, salaryAmount, bonus, incentive, data.paymentMode, data.remarks || 'Selected employee payroll disburse', adminId]
        );

        // Record automatically as a branch Expense
        const expenseRemarks = `Salary paid to ${employee.name} (Base: ₹${salaryAmount}, Bonus: ₹${bonus}, Incentive: ₹${incentive}). ${data.remarks || ''}`.trim();
        await dbClient.query(
          `INSERT INTO expenses (branch_id, category, amount, expense_date, remarks, logged_by)
           VALUES ($1, 'salary', $2, CURRENT_DATE, $3, $4)`,
          [employeeBranchId, totalAmount, expenseRemarks, adminId]
        );
        payments.push(salaryRes.rows[0]);
      }

      await dbClient.query('COMMIT');
      res.status(201).json({
        success: true,
        message: `Salary payments successfully recorded for ${payments.length} selected employees.`,
        payments,
      });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error logging selected salary payments:', err);
    res.status(500).json({ success: false, message: 'Failed to record selected salary payments.' });
  }
};

/**
 * Fetch salary payments history list scoped by permissions
 */
export const getSalaryPayments = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const isSuperAdmin = !req.user?.branchId;
    const adminBranchId = req.user?.branchId;

    let getQuery = `
      SELECT sp.*, u.name as employee_name, u.email as employee_email, u.mobile as employee_mobile, 
             b.name as branch_name, p.name as paid_by_name
      FROM salary_payments sp
      JOIN users u ON sp.employee_id = u.id
      LEFT JOIN branches b ON u.branch_id = b.id
      LEFT JOIN users p ON sp.paid_by = p.id
      WHERE u.tenant_id = $1
    `;
    const params = [tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      getQuery += ' AND u.branch_id = $2';
      params.push(adminBranchId);
    }
    getQuery += ' ORDER BY sp.payment_date DESC, sp.created_at DESC';

    const result = await query(getQuery, params);
    res.status(200).json({ success: true, salaryPayments: result.rows });
  } catch (err) {
    console.error('Error fetching salary payments:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch salary payments.' });
  }
};

