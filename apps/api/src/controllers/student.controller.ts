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

    // 1. Generate customized Student ID Card number (e.g. STU-2026-XXXX) with collision protection
    const year = new Date().getFullYear();
    const prefix = `STU-${year}-`;
    const existingCardsRes = await query(
      "SELECT student_id_card FROM students WHERE student_id_card LIKE $1 ORDER BY student_id_card DESC LIMIT 100",
      [`${prefix}%`]
    );
    let maxNum = 0;
    if (existingCardsRes.rows.length > 0) {
      for (const row of existingCardsRes.rows) {
        const numPart = parseInt(row.student_id_card.replace(prefix, ''), 10);
        if (!isNaN(numPart) && numPart > maxNum) {
          maxNum = numPart;
        }
      }
    }
    let studentIdCard = '';
    let nextNum = maxNum + 1;
    while (true) {
      const candidate = `${prefix}${nextNum.toString().padStart(4, '0')}`;
      const check = await query(
        'SELECT id FROM students WHERE student_id_card = $1',
        [candidate]
      );
      if (check.rows.length === 0) {
        studentIdCard = candidate;
        break;
      }
      nextNum++;
    }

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
      invalidateStudentCache(req.tenantId);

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

// In-memory caching and versioning for lightning-fast 304 responses and deduplication
interface StudentCacheEntry {
  etag: string;
  payload: any;
  expiresAt: number;
}

const studentCache = new Map<string, StudentCacheEntry>();
const tenantStudentVersions = new Map<string, number>();

/**
 * Invalidate student cache on tenant mutations (create, update, delete)
 */
export const invalidateStudentCache = (tenantId?: string) => {
  if (tenantId) {
    tenantStudentVersions.set(tenantId, Date.now());
    for (const key of studentCache.keys()) {
      if (key.startsWith(`${tenantId}:`)) {
        studentCache.delete(key);
      }
    }
  } else {
    studentCache.clear();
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

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const parsedLimit = parseInt(String(limit), 10) || 10;
    const limitNum = Math.min(1000, Math.max(1, parsedLimit));
    const offset = (pageNum - 1) * limitNum;

    const tenantId = req.tenantId || 'default';
    const version = tenantStudentVersions.get(tenantId) || 1;
    const effectiveBranchId = req.user?.branchId || branchId || 'all';
    const cacheKey = `${tenantId}:${version}:${search || ''}:${status || ''}:${shiftId || ''}:${effectiveBranchId}:${pageNum}:${limitNum}`;
    const etag = `W/"students-${cacheKey}"`;

    // In-Memory Cache Hit: avoid repeated SQL queries for identical concurrent/recent reads
    const cached = studentCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('ETag', etag);
      return res.status(200).json(cached.payload);
    }

    const params: any[] = [req.tenantId];
    let queryIndex = 2;

    let whereSql = `WHERE b.tenant_id = $1`;

    if (search) {
      whereSql += ` AND (s.name ILIKE $${queryIndex} OR s.mobile ILIKE $${queryIndex} OR s.student_id_card ILIKE $${queryIndex})`;
      params.push(`%${search}%`);
      queryIndex++;
    }

    if (status) {
      whereSql += ` AND s.status = $${queryIndex}`;
      params.push(status);
      queryIndex++;
    }

    if (shiftId) {
      whereSql += ` AND s.assigned_shift_id = $${queryIndex}`;
      params.push(shiftId);
      queryIndex++;
    }

    if (req.user?.branchId) {
      whereSql += ` AND s.branch_id = $${queryIndex}`;
      params.push(req.user.branchId);
      queryIndex++;
    } else if (branchId) {
      whereSql += ` AND s.branch_id = $${queryIndex}`;
      params.push(branchId);
      queryIndex++;
    }

    // 1. Optimized Count Query: Avoid unnecessary joins (seats, rooms, shifts)
    const countSql = `
      SELECT COUNT(*) as total 
      FROM students s
      JOIN branches b ON s.branch_id = b.id
      ${whereSql}
    `;
    const countResult = await query(countSql, params);
    const total = parseInt(countResult.rows[0].total, 10);

    // 2. Optimized Data Query with LATERAL join for latest subscription due amount
    const dataSql = `
      SELECT 
        s.id, s.branch_id, s.tenant_id, s.student_id_card, s.name, s.mobile, s.email, 
        s.address, s.aadhaar_number, s.emergency_contact, s.assigned_seat_id, 
        s.assigned_shift_id, s.status, s.admission_date, s.created_at, s.updated_at,
        b.name as branch_name, se.seat_number, sh.name as shift_name,
        se.room_id as assigned_room_id, r.floor_id as assigned_floor_id,
        st.name as seat_type_name, st.base_price as seat_type_price,
        st.is_premium as seat_type_is_premium, st.has_locker as seat_type_has_locker,
        COALESCE(sub.due_amount, 0) as current_due_amount
      FROM students s
      JOIN branches b ON s.branch_id = b.id
      LEFT JOIN seats se ON s.assigned_seat_id = se.id
      LEFT JOIN seat_types st ON se.seat_type_id = st.id
      LEFT JOIN rooms r ON se.room_id = r.id
      LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
      LEFT JOIN LATERAL (
        SELECT ss.due_amount
        FROM student_subscriptions ss
        WHERE ss.student_id = s.id
        ORDER BY ss.created_at DESC
        LIMIT 1
      ) sub ON true
      ${whereSql}
      ORDER BY s.created_at DESC
      LIMIT $${queryIndex} OFFSET $${queryIndex + 1}
    `;
    const dataParams = [...params, limitNum, offset];

    const studentsResult = await query(dataSql, dataParams);

    const responsePayload = {
      success: true,
      students: studentsResult.rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum),
      }
    };

    // Store in-memory cache with 30s TTL
    studentCache.set(cacheKey, {
      etag,
      payload: responsePayload,
      expiresAt: Date.now() + 30000,
    });

    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, no-cache');
    res.status(200).json(responsePayload);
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

      // If student has an active attendance session, update the seat reference consistently without restarting session
      if (finalSeatId !== undefined) {
        await dbClient.query(
          `UPDATE attendance_sessions SET seat_id = $1 WHERE student_id = $2 AND check_out_time IS NULL`,
          [finalSeatId, studentId]
        );
      }

      await dbClient.query('COMMIT');
      invalidateStudentCache(req.tenantId);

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

      // Free assigned seat & allocations
      if (student.assigned_seat_id) {
        await dbClient.query(
          `UPDATE seats SET status = 'available' WHERE id = $1`,
          [student.assigned_seat_id]
        );
      }
      await dbClient.query('DELETE FROM seat_allocations WHERE student_id = $1', [studentId]);

      // Delete Student
      await dbClient.query('DELETE FROM students WHERE id = $1', [studentId]);
      await dbClient.query('COMMIT');
      invalidateStudentCache(req.tenantId);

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

/**
 * Fetch complete student details by ID (profile, branch, seat, shift, subscriptions, payments, attendance, leaves, seat changes)
 */
export const getStudentById = async (req: Request, res: Response) => {
  try {
    const studentId = req.params.id;

    // 1. Fetch student master profile
    const studentRes = await query(
      `SELECT s.id, s.student_id_card, s.name, s.mobile, s.email, s.address, s.aadhaar_number, s.emergency_contact,
              s.status, s.admission_date, s.branch_id, s.assigned_seat_id, s.assigned_shift_id, s.created_at,
              b.name as branch_name, b.address as branch_address,
              se.seat_number, st.name as seat_type, st.has_locker,
              sh.name as shift_name, sh.start_time as shift_start_time, sh.end_time as shift_end_time,
              f.name as floor_name, r.name as room_name
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       LEFT JOIN seats se ON s.assigned_seat_id = se.id
       LEFT JOIN seat_types st ON se.seat_type_id = st.id
       LEFT JOIN rooms r ON se.room_id = r.id
       LEFT JOIN floors f ON r.floor_id = f.id
       LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
       WHERE s.id = $1 AND b.tenant_id = $2`,
      [studentId, req.tenantId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const student = studentRes.rows[0];

    // Branch Admin isolation
    if (req.user?.branchId && student.branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Access restricted to branch students.' });
    }

    // 2. Subscriptions history
    let subscriptions: any[] = [];
    try {
      const subsRes = await query(
        `SELECT ss.*, p.name as plan_name, p.price as plan_price, p.duration_months,
                st.name as seat_type_name
         FROM student_subscriptions ss
         JOIN plans p ON ss.plan_id = p.id
         LEFT JOIN seat_types st ON ss.seat_type_id = st.id
         WHERE ss.student_id = $1
         ORDER BY ss.created_at DESC`,
        [studentId]
      );
      subscriptions = subsRes.rows;
    } catch (e) {
      console.warn('Subscriptions fetch note:', e);
    }

    // 3. Payments & Receipts
    let payments: any[] = [];
    try {
      const paymentsRes = await query(
        `SELECT p.*, pl.name as plan_name, r.receipt_number, r.receipt_pdf_url
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN plans pl ON ss.plan_id = pl.id
         LEFT JOIN receipts r ON p.id = r.payment_id
         WHERE ss.student_id = $1
         ORDER BY p.payment_date DESC`,
        [studentId]
      );
      payments = paymentsRes.rows;
    } catch (e) {
      console.warn('Payments fetch note:', e);
    }

    // 4. Attendance Sessions & Aggregate Stats
    let attendance: any[] = [];
    let attendanceStats = { total_sessions: 0, days_attended: 0, total_hours_spent: 0 };
    try {
      const attendanceRes = await query(
        `SELECT a.*, se.seat_number
         FROM attendance_sessions a
         LEFT JOIN seats se ON a.seat_id = se.id
         WHERE a.student_id = $1
         ORDER BY a.check_in_time DESC
         LIMIT 30`,
        [studentId]
      );
      attendance = attendanceRes.rows;

      const attendanceStatsRes = await query(
        `SELECT 
           COUNT(*) as total_sessions,
           COUNT(DISTINCT DATE(check_in_time)) as days_attended,
           ROUND(COALESCE(SUM(EXTRACT(EPOCH FROM (COALESCE(check_out_time, check_in_time) - check_in_time))/3600), 0)::numeric, 1) as total_hours_spent
         FROM attendance_sessions
         WHERE student_id = $1 AND is_valid_session = true`,
        [studentId]
      );
      if (attendanceStatsRes.rows[0]) {
        attendanceStats = attendanceStatsRes.rows[0];
      }
    } catch (e) {
      console.warn('Attendance sessions fetch note:', e);
    }

    // 5. Leave Requests
    let leaves: any[] = [];
    try {
      const leavesRes = await query(
        `SELECT * FROM student_leaves 
         WHERE student_id = $1 
         ORDER BY created_at DESC 
         LIMIT 15`,
        [studentId]
      );
      leaves = leavesRes.rows;
    } catch (e) {
      console.warn('Student leaves fetch note:', e);
    }

    // 6. Seat Change Requests
    let seatChanges: any[] = [];
    try {
      const seatChangesRes = await query(
        `SELECT scr.*, 
                cs.seat_number as current_seat_number,
                rs.seat_number as requested_seat_number
         FROM seat_change_requests scr
         JOIN seats cs ON scr.current_seat_id = cs.id
         LEFT JOIN seats rs ON scr.requested_seat_id = rs.id
         WHERE scr.student_id = $1
         ORDER BY scr.created_at DESC 
         LIMIT 15`,
        [studentId]
      );
      seatChanges = seatChangesRes.rows;
    } catch (e) {
      console.warn('Seat changes fetch note:', e);
    }

    // Financial calculations
    const totalPaid = payments.reduce((sum: number, p: any) => sum + (parseFloat(p.amount) || 0), 0);
    const totalDue = subscriptions.reduce((sum: number, s: any) => sum + (parseFloat(s.due_amount) || 0), 0);

    res.status(200).json({
      success: true,
      student,
      subscriptions,
      payments,
      attendance,
      attendanceStats,
      leaves,
      seatChanges,
      financialSummary: {
        totalPaid,
        totalDue,
      },
    });
  } catch (err: any) {
    console.error('Error fetching student details:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve student details.' });
  }
};

const changeStudentPasswordSchema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const changeStudentPassword = async (req: Request, res: Response) => {
  try {
    const studentId = req.params.id;
    const { password } = changeStudentPasswordSchema.parse(req.body);

    const studentResult = await query(
      `SELECT s.id, s.name, s.branch_id, b.tenant_id 
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       WHERE s.id = $1`,
      [studentId]
    );

    if (studentResult.rows.length === 0 || studentResult.rows[0].tenant_id !== req.tenantId) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const student = studentResult.rows[0];

    // Branch isolation check for branch admins
    if (req.user?.branchId && student.branch_id !== req.user.branchId) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Access restricted to branch students.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Update password and invalidate active refresh tokens to terminate any compromised sessions
    await query(
      `UPDATE students 
       SET password_hash = $1, refresh_token = NULL, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`,
      [passwordHash, studentId]
    );

    invalidateStudentCache(req.tenantId);

    res.status(200).json({
      success: true,
      message: `Password for ${student.name} updated successfully.`,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: err.errors[0]?.message || 'Invalid password provided.',
        errors: err.errors,
      });
    }
    console.error('Error changing student password:', err);
    res.status(500).json({ success: false, message: 'Failed to update student password.' });
  }
};
