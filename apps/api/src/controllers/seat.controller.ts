import { Request, Response } from 'express';
import { query, acquireManagedClient } from '../config/database';
import { z } from 'zod';

const singleSeatSchema = z.object({
  roomId: z.string().uuid('Invalid Room ID'),
  seatTypeId: z.string().uuid('Invalid Seat Type ID'),
  seatNumber: z.string().min(1, 'Seat number must not be empty'),
});

const bulkSeatSchema = z.object({
  roomId: z.string().uuid('Invalid Room ID'),
  seatTypeId: z.string().uuid('Invalid Seat Type ID'),
  prefix: z.string().default('ST'),
  startNumber: z.number().int().min(1),
  endNumber: z.number().int().min(1),
});

/**
 * Single seat creation
 */
export const createSeat = async (req: Request, res: Response) => {
  try {
    const data = singleSeatSchema.parse(req.body);

    // Verify room access
    const params = [data.roomId, req.tenantId];
    let querySql = `
       SELECT r.id FROM rooms r
       JOIN floors f ON r.floor_id = f.id
       JOIN branches b ON f.branch_id = b.id
       WHERE r.id = $1 AND b.tenant_id = $2
    `;
    if (req.user?.branchId) {
      querySql += ` AND f.branch_id = $3`;
      params.push(req.user.branchId);
    }
    const roomCheck = await query(querySql, params);
    if (roomCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized room access.' });
    }

    const result = await query(
      `INSERT INTO seats (room_id, seat_type_id, seat_number, status)
       VALUES ($1, $2, $3, 'available')
       RETURNING *`,
      [data.roomId, data.seatTypeId, data.seatNumber]
    );

    res.status(201).json({
      success: true,
      message: 'Seat created successfully.',
      seat: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    if (err.code === '23505') { // Postgres Unique Constraint violation
      return res.status(409).json({ success: false, message: 'Seat number already exists in this room.' });
    }
    console.error('Error creating seat:', err);
    res.status(500).json({ success: false, message: 'Failed to create seat.' });
  }
};

/**
 * Bulk seat generation
 * Automatically handles sequential numbers (e.g. GF001 to GF100)
 */
export const bulkCreateSeats = async (req: Request, res: Response) => {
  const { client, releaseSafely } = await acquireManagedClient('bulkCreateSeats');
  let txFailed = false;
  try {
    const data = bulkSeatSchema.parse(req.body);

    if (data.startNumber > data.endNumber) {
      return res.status(400).json({ success: false, message: 'Start number cannot be greater than end number.' });
    }

    // Verify room access
    const params = [data.roomId, req.tenantId];
    let querySql = `
       SELECT r.id FROM rooms r
       JOIN floors f ON r.floor_id = f.id
       JOIN branches b ON f.branch_id = b.id
       WHERE r.id = $1 AND b.tenant_id = $2
    `;
    if (req.user?.branchId) {
      querySql += ` AND f.branch_id = $3`;
      params.push(req.user.branchId);
    }
    const roomCheck = await query(querySql, params);
    if (roomCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized room access.' });
    }

    await client.query('BEGIN');

    const createdSeats: string[] = [];
    const padLength = Math.max(3, data.endNumber.toString().length);

    for (let i = data.startNumber; i <= data.endNumber; i++) {
      // Zero-pad the numbers (e.g. 1 -> 001)
      const seatNumStr = i.toString().padStart(padLength, '0');
      const seatNumber = `${data.prefix}${seatNumStr}`;

      await client.query(
        `INSERT INTO seats (room_id, seat_type_id, seat_number, status)
         VALUES ($1, $2, $3, 'available')
         ON CONFLICT (room_id, seat_number) DO NOTHING`,
        [data.roomId, data.seatTypeId, seatNumber]
      );
      createdSeats.push(seatNumber);
    }

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: `Successfully generated seats.`,
      count: createdSeats.length,
      seats: createdSeats,
    });
  } catch (err: any) {
    txFailed = true;
    await client.query('ROLLBACK').catch(() => {});
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error generating bulk seats:', err);
    res.status(500).json({ success: false, message: 'Failed to generate bulk seats.' });
  } finally {
    releaseSafely(txFailed);
  }
};

/**
 * Fetch seats lists
 */
const timeToMinutes = (timeStr: string): number => {
  const parts = timeStr.split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
};

/**
 * Fetch seats lists
 */
export const getSeatsByRoom = async (req: Request, res: Response) => {
  try {
    const roomId = req.params.roomId;

    // Verify room access
    const params = [roomId, req.tenantId];
    let querySql = `
       SELECT r.id, f.branch_id FROM rooms r
       JOIN floors f ON r.floor_id = f.id
       JOIN branches b ON f.branch_id = b.id
       WHERE r.id = $1 AND b.tenant_id = $2
    `;
    if (req.user?.branchId) {
      querySql += ` AND f.branch_id = $3`;
      params.push(req.user.branchId);
    }
    const roomCheck = await query(querySql, params);
    if (roomCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized room access.' });
    }
    const branchId = roomCheck.rows[0].branch_id;

    // Fetch all shifts for the branch
    const shiftsRes = await query(
      `SELECT * FROM shifts WHERE branch_id = $1`,
      [branchId]
    );
    const shifts = shiftsRes.rows;

    // Determine the currently active shift
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0]; // "HH:MM:SS"
    
    let activeShiftId = req.query.shiftId as string;
    if (!activeShiftId && shifts.length > 0) {
      const activeShift = shifts.find(shift => {
        const startMin = timeToMinutes(shift.start_time);
        let endMin = timeToMinutes(shift.end_time);
        const currentMin = timeToMinutes(timeStr);
        if (startMin < endMin) {
          return currentMin >= startMin && currentMin <= endMin;
        } else {
          return currentMin >= startMin || currentMin <= endMin;
        }
      });
      if (activeShift) {
        activeShiftId = activeShift.id;
      } else {
        activeShiftId = '';
      }
    }

    // Fetch all physical seats in this room
    const seatsResult = await query(
      `SELECT s.*, st.name as type_name, st.base_price, st.has_locker, st.is_premium
       FROM seats s
       JOIN seat_types st ON s.seat_type_id = st.id
       WHERE s.room_id = $1
       ORDER BY s.seat_number ASC`,
      [roomId]
    );
    const seats = seatsResult.rows;

    // Fetch active allocations on all seats in this room
    const seatIds = seats.map(s => s.id);
    let allocationsMap: { [seatId: string]: any[] } = {};
    if (seatIds.length > 0) {
      const allocationsResult = await query(
        `SELECT sa.id as allocation_id, sa.seat_id, sa.shift_id, sa.start_date, sa.end_date, sa.status as allocation_status,
                stud.id as student_id, stud.name as student_name, stud.email as student_email,
                stud.mobile as student_mobile, stud.student_id_card as student_id_card, stud.status as student_status,
                sh.name as shift_name, sh.start_time, sh.end_time
         FROM seat_allocations sa
         JOIN students stud ON sa.student_id = stud.id
         JOIN shifts sh ON sa.shift_id = sh.id
         WHERE sa.seat_id = ANY($1::uuid[]) AND sa.status = 'active'

         UNION ALL

         SELECT stud.id as allocation_id, stud.assigned_seat_id as seat_id, stud.assigned_shift_id as shift_id, stud.admission_date as start_date, CURRENT_DATE as end_date, 'active' as allocation_status,
                stud.id as student_id, stud.name as student_name, stud.email as student_email,
                stud.mobile as student_mobile, stud.student_id_card as student_id_card, stud.status as student_status,
                sh.name as shift_name, sh.start_time, sh.end_time
         FROM students stud
         JOIN shifts sh ON stud.assigned_shift_id = sh.id
         WHERE stud.assigned_seat_id = ANY($1::uuid[]) AND stud.status = 'active'
           AND NOT EXISTS (
             SELECT 1 FROM seat_allocations sa2 
             WHERE sa2.student_id = stud.id AND sa2.seat_id = stud.assigned_seat_id AND sa2.status = 'active'
           )`,
        [seatIds]
      );
      allocationsResult.rows.forEach(row => {
        if (!allocationsMap[row.seat_id]) {
          allocationsMap[row.seat_id] = [];
        }
        allocationsMap[row.seat_id].push(row);
      });
    }

    // Extract student IDs of occupant(s) for the selected activeShiftId to fetch recent attendance logs
    const occupantIds: string[] = [];
    const seatsWithDetails = seats.map((seat: any) => {
      const allocations = allocationsMap[seat.id] || [];
      const shiftAllocation = allocations.find(a => a.shift_id === activeShiftId);
      
      let occupant_id = null;
      let occupant_name = null;
      let occupant_email = null;
      let occupant_mobile = null;
      let occupant_student_id = null;
      let occupant_status = null;
      let occupant_shift_name = null;
      
      if (shiftAllocation) {
        occupant_id = shiftAllocation.student_id;
        occupant_name = shiftAllocation.student_name;
        occupant_email = shiftAllocation.student_email;
        occupant_mobile = shiftAllocation.student_mobile;
        occupant_student_id = shiftAllocation.student_id_card;
        occupant_status = shiftAllocation.student_status;
        occupant_shift_name = shiftAllocation.shift_name;
        occupantIds.push(occupant_id);
      }

      const calculatedStatus = seat.status === 'maintenance' ? 'maintenance' : (shiftAllocation ? 'occupied' : 'available');

      return {
        ...seat,
        status: calculatedStatus,
        occupant_id,
        occupant_name,
        occupant_email,
        occupant_mobile,
        occupant_student_id,
        occupant_status,
        occupant_shift_name,
        allocations: allocations.map(a => ({
          allocation_id: a.allocation_id,
          student_id: a.student_id,
          student_name: a.student_name,
          student_id_card: a.student_id_card,
          shift_id: a.shift_id,
          shift_name: a.shift_name,
          start_time: a.start_time,
          end_time: a.end_time
        }))
      };
    });

    let attendanceLogsMap: { [studentId: string]: any[] } = {};

    if (occupantIds.length > 0) {
      const attendanceResult = await query(
        `SELECT id, student_id, check_in_time AS check_in, check_out_time AS check_out, status, device_source
         FROM attendance_sessions
         WHERE student_id = ANY($1)
         ORDER BY check_in_time DESC`,
        [occupantIds]
      );

      attendanceResult.rows.forEach((log: any) => {
        if (!attendanceLogsMap[log.student_id]) {
          attendanceLogsMap[log.student_id] = [];
        }
        if (attendanceLogsMap[log.student_id].length < 5) {
          attendanceLogsMap[log.student_id].push(log);
        }
      });
    }

    // Attach attendance logs to each seat
    const finalSeats = seatsWithDetails.map((seat: any) => {
      return {
        ...seat,
        attendance_logs: seat.occupant_id ? (attendanceLogsMap[seat.occupant_id] || []) : []
      };
    });

    res.status(200).json({ success: true, seats: finalSeats, activeShiftId, shifts });
  } catch (err) {
    console.error('Error fetching seats:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch seats.' });
  }
};

/**
 * Update single seat status
 */
export const updateSeatStatus = async (req: Request, res: Response) => {
  try {
    const seatId = req.params.id;
    const statusSchema = z.object({
      status: z.enum(['available', 'occupied', 'reserved', 'maintenance']),
    });
    
    const { status } = statusSchema.parse(req.body);

    // Verify seat belongs to tenant
    const params = [seatId, req.tenantId];
    let querySql = `
       SELECT s.id FROM seats s
       JOIN rooms r ON s.room_id = r.id
       JOIN floors f ON r.floor_id = f.id
       JOIN branches b ON f.branch_id = b.id
       WHERE s.id = $1 AND b.tenant_id = $2
    `;
    if (req.user?.branchId) {
      querySql += ` AND f.branch_id = $3`;
      params.push(req.user.branchId);
    }
    const seatCheck = await query(querySql, params);
    if (seatCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized seat access.' });
    }

    const result = await query(
      `UPDATE seats SET status = $1 WHERE id = $2 RETURNING *`,
      [status, seatId]
    );

    res.status(200).json({
      success: true,
      message: 'Seat status updated successfully.',
      seat: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating seat status:', err);
    res.status(500).json({ success: false, message: 'Failed to update seat status.' });
  }
};

/**
 * Bulk update seat types by range or specific seat numbers
 */
export const bulkUpdateSeatTypes = async (req: Request, res: Response) => {
  try {
    const data = z.object({
      roomId: z.string().uuid('Invalid Room ID'),
      seatTypeId: z.string().uuid('Invalid Seat Type ID'),
      prefix: z.string().optional().default(''),
      startNumber: z.number().int().min(1).optional(),
      endNumber: z.number().int().min(1).optional(),
      specificSeats: z.string().optional(),
    }).parse(req.body);

    // Verify room access
    const params = [data.roomId, req.tenantId];
    let querySql = `
       SELECT r.id FROM rooms r
       JOIN floors f ON r.floor_id = f.id
       JOIN branches b ON f.branch_id = b.id
       WHERE r.id = $1 AND b.tenant_id = $2
    `;
    if (req.user?.branchId) {
      querySql += ` AND f.branch_id = $3`;
      params.push(req.user.branchId);
    }
    const roomCheck = await query(querySql, params);
    if (roomCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized room access.' });
    }

    // Verify seat type access
    const seatTypeCheck = await query(
      `SELECT id FROM seat_types WHERE id = $1 AND tenant_id = $2`,
      [data.seatTypeId, req.tenantId]
    );
    if (seatTypeCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Seat type not found or unauthorized.' });
    }

    // Determine target seats
    const targetSeats: string[] = [];

    if (data.startNumber !== undefined && data.endNumber !== undefined) {
      if (data.startNumber > data.endNumber) {
        return res.status(400).json({ success: false, message: 'Start number cannot be greater than end number.' });
      }
      const padLength = Math.max(3, data.endNumber.toString().length);
      const prefix = data.prefix ?? '';
      for (let i = data.startNumber; i <= data.endNumber; i++) {
        const seatNumStr = i.toString().padStart(padLength, '0');
        targetSeats.push(`${prefix}${seatNumStr}`);
      }
    }

    if (data.specificSeats) {
      const parts = data.specificSeats.split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);
      targetSeats.push(...parts);
    }

    if (targetSeats.length === 0) {
      return res.status(400).json({ success: false, message: 'Please specify a range or specific seat numbers.' });
    }

    // Perform bulk update
    const result = await query(
      `UPDATE seats
       SET seat_type_id = $1
       WHERE room_id = $2 AND seat_number = ANY($3::text[])
       RETURNING seat_number`,
      [data.seatTypeId, data.roomId, targetSeats]
    );

    const updatedSeats = result.rows.map(row => row.seat_number);

    res.status(200).json({
      success: true,
      message: `Successfully updated ${updatedSeats.length} seats.`,
      count: updatedSeats.length,
      seats: updatedSeats,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error bulk updating seat types:', err);
    res.status(500).json({ success: false, message: 'Failed to update seat types in bulk.' });
  }
};

/**
 * Delete a seat by ID
 */
export const deleteSeat = async (req: Request, res: Response) => {
  try {
    const seatId = req.params.id;

    // Verify seat belongs to tenant
    const params = [seatId, req.tenantId];
    let querySql = `
       SELECT s.id, s.status, s.seat_number FROM seats s
       JOIN rooms r ON s.room_id = r.id
       JOIN floors f ON r.floor_id = f.id
       JOIN branches b ON f.branch_id = b.id
       WHERE s.id = $1 AND b.tenant_id = $2
    `;
    if (req.user?.branchId) {
      querySql += ` AND f.branch_id = $3`;
      params.push(req.user.branchId);
    }
    const seatCheck = await query(querySql, params);
    if (seatCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Seat not found or unauthorized.' });
    }
    const seat = seatCheck.rows[0];

    // Block deletion if seat is occupied
    if (seat.status === 'occupied') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete an occupied seat. Please reallocate the student first.',
      });
    }

    await query('DELETE FROM seats WHERE id = $1', [seatId]);

    res.status(200).json({
      success: true,
      message: `Seat ${seat.seat_number} deleted successfully.`,
    });
  } catch (err: any) {
    console.error('Error deleting seat:', err);
    res.status(500).json({ success: false, message: 'Failed to delete seat.' });
  }
};

