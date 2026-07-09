import { Request, Response } from 'express';
import { query, pool } from '../config/database';
import { z } from 'zod';
import bcrypt from 'bcryptjs';

// Helper: Convert time string "HH:MM:SS" or "HH:MM" to minutes since midnight
const timeToMinutes = (timeStr: string): number => {
  const parts = timeStr.split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
};

// Helper: Get active minute indices for periodic daily shift window
const getActiveMinutes = (start: number, endTimeStr: string): number[] => {
  const end = timeToMinutes(endTimeStr);
  const active: number[] = [];
  if (start <= end) {
    for (let i = start; i < end; i++) active.push(i);
  } else {
    for (let i = start; i < 1440; i++) active.push(i);
    for (let i = 0; i < end; i++) active.push(i);
  }
  return active;
};

// Helper: Check if two shifts overlap in periodic daily time window
const shiftsOverlap = (s1: { start_time: string, end_time: string }, s2: { start_time: string, end_time: string }): boolean => {
  const s1Start = timeToMinutes(s1.start_time);
  const s2Start = timeToMinutes(s2.start_time);
  const minutes1 = getActiveMinutes(s1Start, s1.end_time);
  const minutes2 = getActiveMinutes(s2Start, s2.end_time);
  return minutes1.some(m => minutes2.includes(m));
};

const studentCreateSchema = z.object({
  branchId: z.string().uuid('Invalid Branch ID'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  mobile: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid mobile phone number'),
  email: z.string().email('Invalid email address').optional().nullable(),
  address: z.string().optional().nullable(),
  aadhaarNumber: z.string().regex(/^\d{12}$/, 'Aadhaar must be exactly 12 digits').optional().nullable(),
  emergencyContact: z.string().min(5, 'Emergency contact number required'),
  assignedSeatId: z.string().uuid('Invalid Seat ID').optional().nullable(),
  assignedShiftId: z.string().uuid('Invalid Shift ID').optional().nullable(),
  status: z.enum(['active', 'inactive', 'expired']).optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().nullable(),
});

export const createStudent = async (req: Request, res: Response) => {
  const client = pool; // We can use direct query or pooled clients
  try {
    const data = studentCreateSchema.parse(req.body);
    if (req.user?.branchId) {
      data.branchId = req.user.branchId;
    }

    // Verify branch belongs to tenant
    const branchCheck = await query(
      'SELECT id FROM branches WHERE id = $1 AND tenant_id = $2',
      [data.branchId, req.tenantId]
    );
    if (branchCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized branch selection.' });
    }

    // 1. Generate customized Student ID Card number (e.g. STU-2026-XXXX)
    const year = new Date().getFullYear();
    const countResult = await query(
      "SELECT count(*) as total FROM students WHERE student_id_card LIKE $1",
      [`STU-${year}-%`]
    );
    const count = parseInt(countResult.rows[0].total) + 1;
    const studentIdCard = `STU-${year}-${count.toString().padStart(4, '0')}`;

    // 2. Transaction for student registration and seat occupying
    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      // Check if seat is available (if assigned)
      if (data.assignedSeatId) {
        if (!data.assignedShiftId) {
          throw new Error('Shift must be selected if assigning a seat.');
        }

        // Fetch seat details & verify not in maintenance
        const seatCheck = await dbClient.query(
          `SELECT id, status, seat_number FROM seats WHERE id = $1`,
          [data.assignedSeatId]
        );
        if (seatCheck.rows.length === 0) {
          throw new Error('Selected seat does not exist.');
        }
        if (seatCheck.rows[0].status === 'maintenance') {
          throw new Error('Selected seat is under maintenance.');
        }

        // Fetch target shift details
        const shiftRes = await dbClient.query(
          `SELECT start_time, end_time, name FROM shifts WHERE id = $1`,
          [data.assignedShiftId]
        );
        if (shiftRes.rows.length === 0) {
          throw new Error('Selected shift does not exist.');
        }
        const targetShift = shiftRes.rows[0];

        // Fetch existing active allocations on that seat
        const activeAllocations = await dbClient.query(
          `SELECT sa.*, s.start_time, s.end_time, s.name as shift_name, stud.name as student_name
           FROM seat_allocations sa
           JOIN shifts s ON sa.shift_id = s.id
           JOIN students stud ON sa.student_id = stud.id
           WHERE sa.seat_id = $1 AND sa.status = 'active'`,
          [data.assignedSeatId]
        );

        for (const other of activeAllocations.rows) {
          if (shiftsOverlap(targetShift, other)) {
            throw new Error(`Shift overlap conflict: Seat is already assigned to ${other.student_name} during shift "${other.shift_name}" (${other.start_time} - ${other.end_time}).`);
          }
        }
      }

      // Hash Student Password (default to "password123")
      const plainPassword = data.password || 'password123';
      const passwordHash = await bcrypt.hash(plainPassword, 10);

      // Insert Student
      const studentResult = await dbClient.query(
        `INSERT INTO students (
           branch_id, student_id_card, name, mobile, email, address, 
           aadhaar_number, emergency_contact, assigned_seat_id, assigned_shift_id, password_hash, status
         ) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'active')
         RETURNING *`,
        [
          data.branchId,
          studentIdCard,
          data.name,
          data.mobile,
          data.email || null,
          data.address || null,
          data.aadhaarNumber || null,
          data.emergencyContact,
          data.assignedSeatId || null,
          data.assignedShiftId || null,
          passwordHash,
        ]
      );
      const student = studentResult.rows[0];

      // Insert seat allocation if assigned
      if (data.assignedSeatId && data.assignedShiftId) {
        await dbClient.query(
          `INSERT INTO seat_allocations (student_id, seat_id, shift_id, start_date, status)
           VALUES ($1, $2, $3, CURRENT_DATE, 'active')`,
          [student.id, data.assignedSeatId, data.assignedShiftId]
        );
      }

      await dbClient.query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Student registered successfully.',
        student: studentResult.rows[0],
      });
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
    console.error('Error registering student:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to register student.' });
  }
};

export const getStudents = async (req: Request, res: Response) => {
  try {
    const {
      search,
      status,
      shiftId,
      branchId,
      page = 1,
      limit = 10
    } = req.query;

    const pageNum = Number(page);
    const limitNum = Number(limit);
    const offset = (pageNum - 1) * limitNum;

    const params: any[] = [req.tenantId];
    let queryIndex = 2;

    let filterSql = `
      FROM students s
      JOIN branches b ON s.branch_id = b.id
      LEFT JOIN seats se ON s.assigned_seat_id = se.id
      LEFT JOIN seat_types st ON se.seat_type_id = st.id
      LEFT JOIN rooms r ON se.room_id = r.id
      LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
      WHERE b.tenant_id = $1
    `;

    if (search) {
      filterSql += ` AND (s.name ILIKE $${queryIndex} OR s.mobile ILIKE $${queryIndex} OR s.student_id_card ILIKE $${queryIndex})`;
      params.push(`%${search}%`);
      queryIndex++;
    }

    if (status) {
      filterSql += ` AND s.status = $${queryIndex}`;
      params.push(status);
      queryIndex++;
    }

    if (shiftId) {
      filterSql += ` AND s.assigned_shift_id = $${queryIndex}`;
      params.push(shiftId);
      queryIndex++;
    }

    if (req.user?.branchId) {
      filterSql += ` AND s.branch_id = $${queryIndex}`;
      params.push(req.user.branchId);
      queryIndex++;
    } else if (branchId) {
      filterSql += ` AND s.branch_id = $${queryIndex}`;
      params.push(branchId);
      queryIndex++;
    }

    // Count query
    const countResult = await query(`SELECT COUNT(*) as total ${filterSql}`, params);
    const total = parseInt(countResult.rows[0].total);

    // Data query
    const dataSql = `
      SELECT s.*, b.name as branch_name, se.seat_number, sh.name as shift_name,
             se.room_id as assigned_room_id, r.floor_id as assigned_floor_id,
             st.name as seat_type_name, st.base_price as seat_type_price,
             st.is_premium as seat_type_is_premium, st.has_locker as seat_type_has_locker
      ${filterSql}
      ORDER BY s.created_at DESC
      LIMIT $${queryIndex} OFFSET $${queryIndex + 1}
    `;
    params.push(limitNum, offset);

    const studentsResult = await query(dataSql, params);

    res.status(200).json({
      success: true,
      students: studentsResult.rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum),
      }
    });
  } catch (err) {
    console.error('Error fetching students:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch students.' });
  }
};

export const updateStudent = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const studentId = req.params.id;
    const data = studentCreateSchema.partial().parse(req.body);

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      // Fetch existing student state
      const currentStudentResult = await dbClient.query(
        `SELECT s.*, b.tenant_id FROM students s
         JOIN branches b ON s.branch_id = b.id
         WHERE s.id = $1`,
         [studentId]
      );

      if (currentStudentResult.rows.length === 0 || currentStudentResult.rows[0].tenant_id !== req.tenantId) {
        throw new Error('Student not found or unauthorized.');
      }

      const currentStudent = currentStudentResult.rows[0];

      if (req.user?.branchId && currentStudent.branch_id !== req.user.branchId) {
        throw new Error('Unauthorized student access for this branch.');
      }

      // Handle Seat Status Changes if reassigned, shift updated, or status deactivated
      const targetSeatId = data.hasOwnProperty('assignedSeatId') ? data.assignedSeatId : currentStudent.assigned_seat_id;
      const targetShiftId = data.hasOwnProperty('assignedShiftId') ? data.assignedShiftId : currentStudent.assigned_shift_id;
      const targetStatus = data.status || currentStudent.status;

      const isDeactivating = (data.status === 'inactive' || data.status === 'expired') && currentStudent.status === 'active';
      const isReactivating = data.status === 'active' && currentStudent.status !== 'active';

      let finalSeatId = currentStudent.assigned_seat_id;

      if (isDeactivating) {
        // Expire current allocation
        await dbClient.query(
          `UPDATE seat_allocations 
           SET status = 'expired', end_date = CURRENT_DATE 
           WHERE student_id = $1 AND status = 'active'`,
          [studentId]
        );
        finalSeatId = null;
      } else if (targetSeatId && targetStatus === 'active' && (
        (data.hasOwnProperty('assignedSeatId') && data.assignedSeatId !== currentStudent.assigned_seat_id) ||
        (data.hasOwnProperty('assignedShiftId') && data.assignedShiftId !== currentStudent.assigned_shift_id) ||
        isReactivating
      )) {
        if (!targetShiftId) {
          throw new Error('Shift must be selected if assigning a seat.');
        }

        // Fetch seat details & verify not in maintenance
        const seatCheck = await dbClient.query(
          `SELECT id, status FROM seats WHERE id = $1`,
          [targetSeatId]
        );
        if (seatCheck.rows.length === 0) {
          throw new Error('Selected seat does not exist.');
        }
        if (seatCheck.rows[0].status === 'maintenance') {
          throw new Error('Selected seat is under maintenance.');
        }

        // Fetch target shift details
        const shiftRes = await dbClient.query(
          `SELECT start_time, end_time, name FROM shifts WHERE id = $1`,
          [targetShiftId]
        );
        if (shiftRes.rows.length === 0) {
          throw new Error('Selected shift does not exist.');
        }
        const targetShift = shiftRes.rows[0];

        // Fetch existing active allocations on that seat (excluding current student)
        const activeAllocations = await dbClient.query(
          `SELECT sa.*, s.start_time, s.end_time, s.name as shift_name, stud.name as student_name
           FROM seat_allocations sa
           JOIN shifts s ON sa.shift_id = s.id
           JOIN students stud ON sa.student_id = stud.id
           WHERE sa.seat_id = $1 AND sa.status = 'active' AND sa.student_id != $2`,
          [targetSeatId, studentId]
        );

        for (const other of activeAllocations.rows) {
          if (shiftsOverlap(targetShift, other)) {
            throw new Error(`Shift overlap conflict: Seat is already assigned to ${other.student_name} during shift "${other.shift_name}" (${other.start_time} - ${other.end_time}).`);
          }
        }

        // Expire old allocation if any
        await dbClient.query(
          `UPDATE seat_allocations 
           SET status = 'expired', end_date = CURRENT_DATE 
           WHERE student_id = $1 AND status = 'active'`,
          [studentId]
        );

        // Insert new allocation
        await dbClient.query(
          `INSERT INTO seat_allocations (student_id, seat_id, shift_id, start_date, status)
           VALUES ($1, $2, $3, CURRENT_DATE, 'active')`,
          [studentId, targetSeatId, targetShiftId]
        );

        finalSeatId = targetSeatId;
      } else if (data.hasOwnProperty('assignedSeatId') && !data.assignedSeatId) {
        // Explicitly clearing seat allocation
        await dbClient.query(
          `UPDATE seat_allocations 
           SET status = 'expired', end_date = CURRENT_DATE 
           WHERE student_id = $1 AND status = 'active'`,
          [studentId]
        );
        finalSeatId = null;
      }

      // If seat is cleared, shift must also be cleared on the student profile
      let resolvedShiftId = targetShiftId;
      if (finalSeatId === null) {
        resolvedShiftId = null;
      }

      // Build Dynamic update parameters
      const updates: string[] = [];
      const values: any[] = [];
      let valIndex = 1;

      const fields = [
        { name: 'name', val: data.name },
        { name: 'mobile', val: data.mobile },
        { name: 'email', val: data.email },
        { name: 'address', val: data.address },
        { name: 'aadhaar_number', val: data.aadhaarNumber },
        { name: 'emergency_contact', val: data.emergencyContact },
        { name: 'assigned_shift_id', val: resolvedShiftId },
        { name: 'status', val: data.status },
      ];

      if (data.password && data.password.trim() !== '') {
        const passwordHash = await bcrypt.hash(data.password, 10);
        fields.push({ name: 'password_hash', val: passwordHash });
      }

      fields.forEach((f) => {
        if (f.val !== undefined) {
          updates.push(`${f.name} = $${valIndex}`);
          values.push(f.val);
          valIndex++;
        }
      });

      // Inject resolved Seat update manually
      updates.push(`assigned_seat_id = $${valIndex}`);
      values.push(finalSeatId);
      valIndex++;

      // Execute update query
      values.push(studentId);
      const updateQuery = `
        UPDATE students 
        SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP
        WHERE id = $${valIndex}
        RETURNING *
      `;

      const result = await dbClient.query(updateQuery, values);
      await dbClient.query('COMMIT');

      res.status(200).json({
        success: true,
        message: 'Student record updated successfully.',
        student: result.rows[0],
      });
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
    console.error('Error updating student record:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to update student.' });
  }
};

export const deleteStudent = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const studentId = req.params.id;
    const dbClient = await client.connect();

    try {
      await dbClient.query('BEGIN');

      // Check student and authorization
      const checkResult = await dbClient.query(
        `SELECT s.id, s.assigned_seat_id, s.branch_id, b.tenant_id 
         FROM students s
         JOIN branches b ON s.branch_id = b.id
         WHERE s.id = $1`,
        [studentId]
      );

      if (checkResult.rows.length === 0 || checkResult.rows[0].tenant_id !== req.tenantId) {
        throw new Error('Student profile not found or unauthorized.');
      }

      const student = checkResult.rows[0];
      if (req.user?.branchId && student.branch_id !== req.user.branchId) {
        throw new Error('Unauthorized student access for this branch.');
      }

      // Free assigned seat
      if (student.assigned_seat_id) {
        await dbClient.query(
          `UPDATE seats SET status = 'available' WHERE id = $1`,
          [student.assigned_seat_id]
        );
      }

      // Delete Student
      await dbClient.query('DELETE FROM students WHERE id = $1', [studentId]);
      await dbClient.query('COMMIT');

      res.status(200).json({
        success: true,
        message: 'Student account deleted successfully.'
      });
    } catch (txErr: any) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    console.error('Error deleting student:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to delete student.' });
  }
};

export const bulkExportStudents = async (req: Request, res: Response) => {
  try {
    const params: any[] = [req.tenantId];
    let querySql = `
       SELECT s.student_id_card, s.name, s.mobile, s.email, s.status, se.seat_number, sh.name as shift_name
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       LEFT JOIN seats se ON s.assigned_seat_id = se.id
       LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
       WHERE b.tenant_id = $1
    `;
    if (req.user?.branchId) {
      querySql += ` AND s.branch_id = $2`;
      params.push(req.user.branchId);
    }
    querySql += ` ORDER BY s.name ASC`;
    const result = await query(querySql, params);

    // Simple CSV generator
    const headers = 'ID Card,Name,Mobile,Email,Status,Seat,Shift\n';
    const rows = result.rows.map(r => 
      `"${r.student_id_card}","${r.name}","${r.mobile}","${r.email || ''}","${r.status}","${r.seat_number || ''}","${r.shift_name || ''}"`
    ).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="students-export.csv"');
    res.status(200).send(headers + rows);
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ success: false, message: 'Failed to export CSV.' });
  }
};
