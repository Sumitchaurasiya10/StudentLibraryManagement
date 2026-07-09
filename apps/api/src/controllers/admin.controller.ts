import { Request, Response } from 'express';
import { query, pool } from '../config/database';
import { z } from 'zod';

// Zod Validation schemas
const branchSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  contactNumber: z.string().optional(),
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
    let result;
    if (req.user?.branchId) {
      result = await query(
        'SELECT * FROM branches WHERE tenant_id = $1 AND id = $2 ORDER BY created_at DESC',
        [req.tenantId, req.user.branchId]
      );
    } else {
      result = await query(
        'SELECT * FROM branches WHERE tenant_id = $1 ORDER BY created_at DESC',
        [req.tenantId]
      );
    }
    res.status(200).json({ success: true, branches: result.rows });
  } catch (err) {
    console.error('Error fetching branches:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch branches.' });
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
        message: 'Cannot delete plan because it is currently assigned to one or more active student subscriptions.',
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
    const result = await query('SELECT * FROM permissions ORDER BY module ASC, name ASC');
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
       WHERE r.tenant_id = $1 OR r.is_system_role = true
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
    let result;
    if (req.user?.branchId) {
      const isBranchAdmin = req.user.role === 'Branch Admin';
      let q = `SELECT u.id, u.name, u.email, u.mobile, u.is_active, u.created_at, u.branch_id, u.salary, u.shift_type, r.name as role_name, r.id as role_id, b.name as branch_name
         FROM users u
         JOIN roles r ON u.role_id = r.id
         LEFT JOIN branches b ON u.branch_id = b.id
         WHERE u.tenant_id = $1 AND u.branch_id = $2`;
      if (isBranchAdmin) {
        q += " AND r.name != 'Branch Admin'";
      }
      q += " ORDER BY u.created_at DESC";
      result = await query(q, [req.tenantId, req.user.branchId]);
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

export const getDashboardStats = async (req: Request, res: Response) => {
  try {
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const tenantId = req.tenantId;

    // Enforce branch-level data scoping: Non-Super-Admins are strictly bound to their assigned branchId
    const branchId = isSuperAdmin ? (req.query.branchId as string | undefined) : (req.user?.branchId as string | undefined);

    // 1. Total Branches
    const totalBranchesRes = await query(
      'SELECT COUNT(*) as count FROM branches WHERE tenant_id = $1',
      [tenantId]
    );
    const totalBranches = parseInt(totalBranchesRes.rows[0]?.count || '0', 10);

    // 2. Active Students Count
    let activeStudentsQuery = `
      SELECT COUNT(*) as count 
      FROM students s
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND s.status = 'active'
    `;
    const activeStudentsParams: any[] = [tenantId];
    if (branchId) {
      activeStudentsQuery += ` AND s.branch_id = $2`;
      activeStudentsParams.push(branchId);
    }
    const activeStudentsRes = await query(activeStudentsQuery, activeStudentsParams);
    const activeStudentsCount = parseInt(activeStudentsRes.rows[0]?.count || '0', 10);

    // 3. Total Students
    let totalStudentsQuery = `
      SELECT COUNT(*) as count 
      FROM students s
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1
    `;
    const totalStudentsParams: any[] = [tenantId];
    if (branchId) {
      totalStudentsQuery += ` AND s.branch_id = $2`;
      totalStudentsParams.push(branchId);
    }
    const totalStudentsRes = await query(totalStudentsQuery, totalStudentsParams);
    const totalStudents = parseInt(totalStudentsRes.rows[0]?.count || '0', 10);

    // 4. Expired Students Count
    let expiredStudentsQuery = `
      SELECT COUNT(*) as count 
      FROM students s
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND s.status = 'expired'
    `;
    const expiredStudentsParams: any[] = [tenantId];
    if (branchId) {
      expiredStudentsQuery += ` AND s.branch_id = $2`;
      expiredStudentsParams.push(branchId);
    }
    const expiredStudentsRes = await query(expiredStudentsQuery, expiredStudentsParams);
    const expiredStudentsCount = parseInt(expiredStudentsRes.rows[0]?.count || '0', 10);

    // 5. Total Employees Count (Users with Employee role)
    let totalEmployeesQuery = `
      SELECT COUNT(*) as count 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      JOIN branches b ON u.branch_id = b.id
      WHERE b.tenant_id = $1 AND r.name = 'Employee'
    `;
    const totalEmployeesParams: any[] = [tenantId];
    if (branchId) {
      totalEmployeesQuery += ` AND u.branch_id = $2`;
      totalEmployeesParams.push(branchId);
    }
    const totalEmployeesRes = await query(totalEmployeesQuery, totalEmployeesParams);
    const totalEmployees = parseInt(totalEmployeesRes.rows[0]?.count || '0', 10);

    // 6. Monthly Revenue (Current Month)
    let monthlyRevenueQuery = `
      SELECT COALESCE(SUM(p.amount), 0) as total 
      FROM payments p
      JOIN student_subscriptions ss ON p.subscription_id = ss.id
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND p.payment_status = 'completed' AND p.payment_date >= DATE_TRUNC('month', CURRENT_DATE)
    `;
    const monthlyRevenueParams: any[] = [tenantId];
    if (branchId) {
      monthlyRevenueQuery += ` AND s.branch_id = $2`;
      monthlyRevenueParams.push(branchId);
    }
    const monthlyRevenueRes = await query(monthlyRevenueQuery, monthlyRevenueParams);
    const monthlyRevenueVal = parseFloat(monthlyRevenueRes.rows[0]?.total || '0');

    // 7. Total Revenue (All Time completed payments)
    let totalRevenueQuery = `
      SELECT COALESCE(SUM(p.amount), 0) as total 
      FROM payments p
      JOIN student_subscriptions ss ON p.subscription_id = ss.id
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND p.payment_status = 'completed'
    `;
    const totalRevenueParams: any[] = [tenantId];
    if (branchId) {
      totalRevenueQuery += ` AND s.branch_id = $2`;
      totalRevenueParams.push(branchId);
    }
    const totalRevenueRes = await query(totalRevenueQuery, totalRevenueParams);
    const totalRevenue = parseFloat(totalRevenueRes.rows[0]?.total || '0');

    // 8. Total Expenses (All Time, excluding salary)
    let totalExpensesQuery = `
      SELECT COALESCE(SUM(e.amount), 0) as total 
      FROM expenses e
      JOIN branches b ON e.branch_id = b.id
      WHERE b.tenant_id = $1 AND e.category != 'salary'
    `;
    const totalExpensesParams: any[] = [tenantId];
    if (branchId) {
      totalExpensesQuery += ` AND e.branch_id = $2`;
      totalExpensesParams.push(branchId);
    }
    const totalExpensesRes = await query(totalExpensesQuery, totalExpensesParams);
    const totalExpenses = parseFloat(totalExpensesRes.rows[0]?.total || '0');

    // 9.5 Total Payroll (Salary Paid)
    let totalPayrollQuery = `
      SELECT COALESCE(SUM(p.net_salary), 0) as total
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE u.tenant_id = $1 AND p.status = 'paid'
    `;
    const totalPayrollParams: any[] = [tenantId];
    if (branchId) {
      totalPayrollQuery += ` AND u.branch_id = $2`;
      totalPayrollParams.push(branchId);
    }
    const totalPayrollRes = await query(totalPayrollQuery, totalPayrollParams);
    const totalPayroll = parseFloat(totalPayrollRes.rows[0]?.total || '0');

    // 9. Net Profit (Revenue - Payroll - Other Expenses)
    const netProfit = totalRevenue - totalPayroll - totalExpenses;

    // 9.6 Monthly Payroll (Paid in current month)
    let monthlyPayrollQuery = `
      SELECT COALESCE(SUM(p.net_salary), 0) as total
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE u.tenant_id = $1 AND p.status = 'paid' AND p.payment_date >= DATE_TRUNC('month', CURRENT_DATE)
    `;
    const monthlyPayrollParams: any[] = [tenantId];
    if (branchId) {
      monthlyPayrollQuery += ` AND u.branch_id = $2`;
      monthlyPayrollParams.push(branchId);
    }
    const monthlyPayrollRes = await query(monthlyPayrollQuery, monthlyPayrollParams);
    const monthlyPayrollVal = parseFloat(monthlyPayrollRes.rows[0]?.total || '0');

    // 9.7 Monthly Expenses (Logged in current month, excluding salary)
    let monthlyExpensesQuery = `
      SELECT COALESCE(SUM(e.amount), 0) as total
      FROM expenses e
      JOIN branches b ON e.branch_id = b.id
      WHERE b.tenant_id = $1 AND e.category != 'salary' AND e.expense_date >= DATE_TRUNC('month', CURRENT_DATE)
    `;
    const monthlyExpensesParams: any[] = [tenantId];
    if (branchId) {
      monthlyExpensesQuery += ` AND e.branch_id = $2`;
      monthlyExpensesParams.push(branchId);
    }
    const monthlyExpensesRes = await query(monthlyExpensesQuery, monthlyExpensesParams);
    const monthlyExpensesVal = parseFloat(monthlyExpensesRes.rows[0]?.total || '0');

    // 9.8 Monthly Net Profit (Revenue - Payroll - Other Expenses)
    const monthlyNetProfit = monthlyRevenueVal - monthlyPayrollVal - monthlyExpensesVal;

    // 10. Seat Occupancy & Available Seats
    let seatOccupancyQuery = `
      SELECT 
        COUNT(*) as total_seats,
        COUNT(CASE WHEN se.status = 'occupied' THEN 1 END) as occupied_seats,
        COUNT(CASE WHEN se.status = 'available' THEN 1 END) as available_seats
      FROM seats se
      JOIN rooms r ON se.room_id = r.id
      JOIN floors f ON r.floor_id = f.id
      JOIN branches b ON f.branch_id = b.id
      WHERE b.tenant_id = $1
    `;
    const seatOccupancyParams: any[] = [tenantId];
    if (branchId) {
      seatOccupancyQuery += ` AND b.id = $2`;
      seatOccupancyParams.push(branchId);
    }
    const seatOccupancyRes = await query(seatOccupancyQuery, seatOccupancyParams);
    const totalSeats = parseInt(seatOccupancyRes.rows[0]?.total_seats || '0', 10);
    const occupiedSeats = parseInt(seatOccupancyRes.rows[0]?.occupied_seats || '0', 10);
    const availableSeats = parseInt(seatOccupancyRes.rows[0]?.available_seats || '0', 10);
    const seatOccupancyPercent = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;

    // 11. Today's Collection
    let todayCollectionQuery = `
      SELECT COALESCE(SUM(p.amount), 0) as total 
      FROM payments p
      JOIN student_subscriptions ss ON p.subscription_id = ss.id
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND p.payment_status = 'completed' AND p.payment_date >= CURRENT_DATE
    `;
    const todayCollectionParams: any[] = [tenantId];
    if (branchId) {
      todayCollectionQuery += ` AND s.branch_id = $2`;
      todayCollectionParams.push(branchId);
    }
    const todayCollectionRes = await query(todayCollectionQuery, todayCollectionParams);
    const todayCollection = parseFloat(todayCollectionRes.rows[0]?.total || '0');

    // 12. Pending Collections (Dues from active subscriptions)
    let pendingCollectionsQuery = `
      SELECT COALESCE(SUM(ss.due_amount), 0) as total 
      FROM student_subscriptions ss
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND ss.status = 'active'
    `;
    const pendingCollectionsParams: any[] = [tenantId];
    if (branchId) {
      pendingCollectionsQuery += ` AND s.branch_id = $2`;
      pendingCollectionsParams.push(branchId);
    }
    const pendingCollectionsRes = await query(pendingCollectionsQuery, pendingCollectionsParams);
    const pendingCollectionsVal = parseFloat(pendingCollectionsRes.rows[0]?.total || '0');

    // 13. Seat Distribution (Pie chart)
    let seatDistributionQuery = `
      SELECT se.status, COUNT(*) as count
      FROM seats se
      JOIN rooms r ON se.room_id = r.id
      JOIN floors f ON r.floor_id = f.id
      JOIN branches b ON f.branch_id = b.id
      WHERE b.tenant_id = $1
    `;
    const seatDistributionParams: any[] = [tenantId];
    if (branchId) {
      seatDistributionQuery += ` AND b.id = $2`;
      seatDistributionParams.push(branchId);
    }
    seatDistributionQuery += ` GROUP BY se.status`;
    const seatDistributionRes = await query(seatDistributionQuery, seatDistributionParams);
    
    const distributionMap: { [key: string]: number } = {
      available: 0,
      occupied: 0,
      reserved: 0,
      maintenance: 0
    };
    seatDistributionRes.rows.forEach((row: any) => {
      distributionMap[row.status] = parseInt(row.count || '0', 10);
    });
    const seatDistributionData = [
      { name: 'Available', value: distributionMap.available },
      { name: 'Occupied', value: distributionMap.occupied },
      { name: 'Reserved', value: distributionMap.reserved },
      { name: 'Maintenance', value: distributionMap.maintenance }
    ];

    // 14. Financial Graph Data (Last 6 Months)
    const monthsList: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      monthsList.push(d.toLocaleString('default', { month: 'short' }));
    }

    // Revenue by month
    let revByMonthQuery = `
      SELECT TO_CHAR(p.payment_date, 'Mon') as month, SUM(p.amount) as revenue
      FROM payments p
      JOIN student_subscriptions ss ON p.subscription_id = ss.id
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND p.payment_status = 'completed' AND p.payment_date >= CURRENT_DATE - INTERVAL '6 months'
    `;
    const revByMonthParams: any[] = [tenantId];
    if (branchId) {
      revByMonthQuery += ` AND s.branch_id = $2`;
      revByMonthParams.push(branchId);
    }
    revByMonthQuery += ` GROUP BY TO_CHAR(p.payment_date, 'Mon'), DATE_TRUNC('month', p.payment_date) ORDER BY DATE_TRUNC('month', p.payment_date)`;
    const revByMonthRes = await query(revByMonthQuery, revByMonthParams);

    // Expenses by month (excluding salary)
    let expByMonthQuery = `
      SELECT TO_CHAR(e.expense_date, 'Mon') as month, SUM(e.amount) as expenses
      FROM expenses e
      JOIN branches b ON e.branch_id = b.id
      WHERE b.tenant_id = $1 AND e.category != 'salary' AND e.expense_date >= CURRENT_DATE - INTERVAL '6 months'
    `;
    const expByMonthParams: any[] = [tenantId];
    if (branchId) {
      expByMonthQuery += ` AND e.branch_id = $2`;
      expByMonthParams.push(branchId);
    }
    expByMonthQuery += ` GROUP BY TO_CHAR(e.expense_date, 'Mon'), DATE_TRUNC('month', e.expense_date) ORDER BY DATE_TRUNC('month', e.expense_date)`;
    const expByMonthRes = await query(expByMonthQuery, expByMonthParams);

    // Payroll by month (Last 6 Months)
    let payByMonthQuery = `
      SELECT TO_CHAR(p.payment_date, 'Mon') as month, SUM(p.net_salary) as payroll
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE u.tenant_id = $1 AND p.status = 'paid' AND p.payment_date >= CURRENT_DATE - INTERVAL '6 months'
    `;
    const payByMonthParams: any[] = [tenantId];
    if (branchId) {
      payByMonthQuery += ` AND u.branch_id = $2`;
      payByMonthParams.push(branchId);
    }
    payByMonthQuery += ` GROUP BY TO_CHAR(p.payment_date, 'Mon'), DATE_TRUNC('month', p.payment_date) ORDER BY DATE_TRUNC('month', p.payment_date)`;
    const payByMonthRes = await query(payByMonthQuery, payByMonthParams);

    // Map month names to revenue, expenses, payroll and profit
    const financialData = monthsList.map(month => {
      const revRow = revByMonthRes.rows.find((r: any) => r.month === month);
      const expRow = expByMonthRes.rows.find((e: any) => e.month === month);
      const payRow = payByMonthRes.rows.find((p: any) => p.month === month);
      
      const revenue = parseFloat(revRow?.revenue || '0');
      const expenses = parseFloat(expRow?.expenses || '0');
      const payroll = parseFloat(payRow?.payroll || '0');
      const profit = revenue - expenses - payroll;

      return {
        name: month,
        Revenue: revenue,
        Expenses: expenses,
        Payroll: payroll,
        Profit: profit
      };
    });

    // 14.5 Student Growth Graph Data (Last 6 Months)
    const studentGrowthData = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i + 1);
      d.setDate(0); // 0th day of next month is the last day of target month
      d.setHours(23, 59, 59, 999);
      
      const monthLabel = d.toLocaleString('default', { month: 'short' });
      
      let growthQuery = `
        SELECT COUNT(*) as count
        FROM students s
        JOIN branches b ON s.branch_id = b.id
        WHERE b.tenant_id = $1 AND s.admission_date <= $2
      `;
      const growthParams: any[] = [tenantId, d];
      if (branchId) {
        growthQuery += ` AND s.branch_id = $3`;
        growthParams.push(branchId);
      }
      const growthRes = await query(growthQuery, growthParams);
      const studentCount = parseInt(growthRes.rows[0]?.count || '0', 10);
      
      studentGrowthData.push({
        name: monthLabel,
        Students: studentCount
      });
    }

    // Category Expense Breakdown (Current Month, excluding salary)
    let catExpensesQuery = `
      SELECT e.category, COALESCE(SUM(e.amount), 0) as total
      FROM expenses e
      JOIN branches b ON e.branch_id = b.id
      WHERE b.tenant_id = $1 AND e.category != 'salary' AND e.expense_date >= DATE_TRUNC('month', CURRENT_DATE)
    `;
    const catExpensesParams: any[] = [tenantId];
    if (branchId) {
      catExpensesQuery += ` AND e.branch_id = $2`;
      catExpensesParams.push(branchId);
    }
    catExpensesQuery += ` GROUP BY e.category`;
    const catExpensesRes = await query(catExpensesQuery, catExpensesParams);

    const breakdownMap: { [key: string]: number } = {
      Payroll: monthlyPayrollVal,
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

    // Recent Salary Payments (Last 5)
    let recentSalariesQuery = `
      SELECT p.id, u.name as employee_name, p.month_year, p.net_salary, p.payment_mode, p.payment_date
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE u.tenant_id = $1 AND p.status = 'paid'
    `;
    const recentSalariesParams: any[] = [tenantId];
    if (branchId) {
      recentSalariesQuery += ` AND u.branch_id = $2`;
      recentSalariesParams.push(branchId);
    }
    recentSalariesQuery += ` ORDER BY p.payment_date DESC LIMIT 5`;
    const recentSalariesRes = await query(recentSalariesQuery, recentSalariesParams);
    const recentSalaryPayments = recentSalariesRes.rows.map((row: any) => ({
      id: row.id,
      employeeName: row.employee_name,
      monthYear: row.month_year,
      netSalary: parseFloat(row.net_salary || '0'),
      paymentMode: row.payment_mode,
      paymentDate: row.payment_date
    }));

    // Recent Fee Collections (Last 5)
    let recentFeesQuery = `
      SELECT p.id, s.name as student_name, pl.name as plan_name, p.amount, p.payment_mode, p.payment_date
      FROM payments p
      JOIN student_subscriptions ss ON p.subscription_id = ss.id
      JOIN students s ON ss.student_id = s.id
      JOIN plans pl ON ss.plan_id = pl.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND p.payment_status = 'completed'
    `;
    const recentFeesParams: any[] = [tenantId];
    if (branchId) {
      recentFeesQuery += ` AND s.branch_id = $2`;
      recentFeesParams.push(branchId);
    }
    recentFeesQuery += ` ORDER BY p.payment_date DESC LIMIT 5`;
    const recentFeesRes = await query(recentFeesQuery, recentFeesParams);
    const recentFeeCollections = recentFeesRes.rows.map((row: any) => ({
      id: row.id,
      studentName: row.student_name,
      planName: row.plan_name,
      amount: parseFloat(row.amount || '0'),
      paymentMode: row.payment_mode,
      paymentDate: row.payment_date
    }));

    // 15. Expiry warnings (Subscriptions ending soon - 7 days)
    let expiryQuery = `
      SELECT ss.id, s.name, se.seat_number, ss.end_date,
             (ss.end_date - CURRENT_DATE) as days_left
      FROM student_subscriptions ss
      JOIN students s ON ss.student_id = s.id
      LEFT JOIN seats se ON s.assigned_seat_id = se.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND ss.status = 'active' AND ss.end_date <= CURRENT_DATE + INTERVAL '7 days'
    `;
    const expiryParams: any[] = [tenantId];
    if (branchId) {
      expiryQuery += ` AND s.branch_id = $2`;
      expiryParams.push(branchId);
    }
    expiryQuery += ` ORDER BY ss.end_date ASC LIMIT 5`;
    const expiryRes = await query(expiryQuery, expiryParams);
    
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

    // 16. Pending renewals count (next 7 days count)
    let pendingRenewalsQuery = `
      SELECT COUNT(*) as count
      FROM student_subscriptions ss
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND ss.status = 'active' AND ss.end_date <= CURRENT_DATE + INTERVAL '7 days'
    `;
    const pendingRenewalsParams: any[] = [tenantId];
    if (branchId) {
      pendingRenewalsQuery += ` AND s.branch_id = $2`;
      pendingRenewalsParams.push(branchId);
    }
    const pendingRenewalsRes = await query(pendingRenewalsQuery, pendingRenewalsParams);
    const pendingRenewalsCount = parseInt(pendingRenewalsRes.rows[0]?.count || '0', 10);

    // 17. Recent Desk Activity (Union of recent payments, attendance logs, and salary payments)
    let recentLogsQuery = `
      (
        SELECT 'Check-In' as action, s.name || ' checked into seat ' || COALESCE(se.seat_number, 'N/A') || ' (' || COALESCE(sh.name, 'N/A') || ')' as detail, a.check_in_time as event_time
        FROM attendance_sessions a
        JOIN students s ON a.student_id = s.id
        LEFT JOIN seats se ON s.assigned_seat_id = se.id
        LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
        JOIN branches b ON s.branch_id = b.id
        WHERE b.tenant_id = $1
        ${branchId ? 'AND s.branch_id = $2' : ''}
      )
      UNION ALL
      (
        SELECT 'Fee Collected' as action, 'Collected ₹' || p.amount || ' from ' || s.name || ' for ' || pl.name as detail, p.payment_date as event_time
        FROM payments p
        JOIN student_subscriptions ss ON p.subscription_id = ss.id
        JOIN students s ON ss.student_id = s.id
        JOIN plans pl ON ss.plan_id = pl.id
        JOIN branches b ON s.branch_id = b.id
        WHERE b.tenant_id = $1
        ${branchId ? 'AND s.branch_id = $2' : ''}
      )
      UNION ALL
      (
        SELECT 'Salary Paid' as action, 'Paid ₹' || p.net_salary || ' to ' || u.name as detail, p.payment_date as event_time
        FROM payslips p
        JOIN users u ON p.employee_id = u.id
        LEFT JOIN branches b ON u.branch_id = b.id
        WHERE u.tenant_id = $1 AND p.status = 'paid'
        ${branchId ? 'AND u.branch_id = $2' : ''}
      )
      ORDER BY event_time DESC
      LIMIT 6
    `;
    const recentLogsParams = branchId ? [tenantId, branchId] : [tenantId];
    const recentLogsRes = await query(recentLogsQuery, recentLogsParams);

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

    // Today's total check-ins
    let todayCheckInsQuery = `
      SELECT COUNT(DISTINCT a.student_id) as count 
      FROM attendance_sessions a
      JOIN students s ON a.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND a.check_in_time >= CURRENT_DATE
    `;
    const todayCheckInsParams: any[] = [tenantId];
    if (branchId) {
      todayCheckInsQuery += ` AND s.branch_id = $2`;
      todayCheckInsParams.push(branchId);
    }
    const todayCheckInsRes = await query(todayCheckInsQuery, todayCheckInsParams);
    const todayCheckInsCount = parseInt(todayCheckInsRes.rows[0]?.count || '0', 10);

    // Currently present students (checked in, check_out is null)
    let currentlyPresentQuery = `
      SELECT COUNT(*) as count 
      FROM attendance_sessions a
      JOIN students s ON a.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND a.check_out_time IS NULL AND a.check_in_time >= CURRENT_DATE
    `;
    const currentlyPresentParams: any[] = [tenantId];
    if (branchId) {
      currentlyPresentQuery += ` AND s.branch_id = $2`;
      currentlyPresentParams.push(branchId);
    }
    const currentlyPresentRes = await query(currentlyPresentQuery, currentlyPresentParams);
    const currentlyPresentCount = parseInt(currentlyPresentRes.rows[0]?.count || '0', 10);

    // Cross-Branch Comparison Data (Only computed when branchId is NOT specified)
    let branchComparisonData: any[] = [];
    if (!branchId) {
      const comparisonQuery = `
        SELECT 
          b.id,
          b.name,
          (SELECT COUNT(*) FROM students s WHERE s.branch_id = b.id AND s.status = 'active') as active_students_count,
          (SELECT COALESCE(SUM(p.amount), 0) FROM payments p 
           JOIN student_subscriptions ss ON p.subscription_id = ss.id 
           JOIN students s ON ss.student_id = s.id 
           WHERE s.branch_id = b.id AND p.payment_status = 'completed' AND p.payment_date >= DATE_TRUNC('month', CURRENT_DATE)) as monthly_revenue,
          (SELECT COUNT(*) FROM seats se 
           JOIN rooms r ON se.room_id = r.id 
           JOIN floors f ON r.floor_id = f.id 
           WHERE f.branch_id = b.id) as total_seats,
          (SELECT COUNT(*) FROM seats se 
           JOIN rooms r ON se.room_id = r.id 
           JOIN floors f ON r.floor_id = f.id 
           WHERE f.branch_id = b.id AND se.status = 'occupied') as occupied_seats,
          (SELECT COALESCE(SUM(ss.due_amount), 0) FROM student_subscriptions ss 
           JOIN students s ON ss.student_id = s.id 
           WHERE s.branch_id = b.id AND ss.status = 'active') as pending_collections
        FROM branches b
        WHERE b.tenant_id = $1
        ORDER BY b.name ASC
      `;
      const comparisonRes = await query(comparisonQuery, [tenantId]);
      branchComparisonData = comparisonRes.rows.map((row: any) => {
        const tSeats = parseInt(row.total_seats || '0', 10);
        const oSeats = parseInt(row.occupied_seats || '0', 10);
        const occupancyPercent = tSeats > 0 ? Math.round((oSeats / tSeats) * 100) : 0;
        
        return {
          id: row.id,
          name: row.name,
          activeStudentsCount: parseInt(row.active_students_count || '0', 10),
          monthlyRevenue: parseFloat(row.monthly_revenue || '0'),
          totalSeats: tSeats,
          occupiedSeats: oSeats,
          occupancyPercent,
          pendingCollections: parseFloat(row.pending_collections || '0'),
        };
      });
    }

    res.status(200).json({
      success: true,
      stats: {
        totalBranches,
        totalStudents,
        activeStudentsCount,
        expiredStudentsCount,
        totalEmployees,
        totalRevenue,
        totalExpenses,
        netProfit,
        totalPayroll,
        availableSeats,
        occupiedSeats,
        totalSeats,
        seatOccupancyPercent,
        todayCollection,
        monthlyRevenueVal,
        pendingCollectionsVal,
        seatDistributionData,
        financialData,
        studentGrowthData,
        expiryWarnings,
        recentLogs,
        branchComparisonData,
        todayCheckInsCount,
        currentlyPresentCount,
        pendingRenewalsCount,
        monthlyPayrollVal,
        monthlyExpensesVal,
        monthlyNetProfit,
        expenseBreakdown,
        recentSalaryPayments,
        recentFeeCollections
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

