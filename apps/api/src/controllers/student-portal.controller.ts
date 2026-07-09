import { Request, Response } from 'express';
import { query, pool } from '../config/database';
import { z } from 'zod';
import { sendPaymentReceiptEmail } from '../services/notify.service';
import bcrypt from 'bcryptjs';
import { emitToUser } from '../services/socket.service';
import { createNotification } from '../services/notification.service';

/**
 * Fetch Student Dashboard Data
 */
export const getStudentDashboard = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized access.' });
    }

    const studentRes = await query(
      `SELECT s.id, s.student_id_card, s.name, s.mobile, s.email, s.address, s.status, s.admission_date, s.branch_id,
              b.name as branch_name,
              se.seat_number, st.name as seat_type, st.has_locker,
              sh.name as shift_name, sh.start_time, sh.end_time,
              f.name as floor_name, r.name as room_name
       FROM students s
       LEFT JOIN branches b ON s.branch_id = b.id
       LEFT JOIN seats se ON s.assigned_seat_id = se.id
       LEFT JOIN seat_types st ON se.seat_type_id = st.id
       LEFT JOIN rooms r ON se.room_id = r.id
       LEFT JOIN floors f ON r.floor_id = f.id
       LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
       WHERE s.id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const student = studentRes.rows[0];

    // 2. Fetch Subscription status
    const subsRes = await query(
      `SELECT ss.*, p.name as plan_name
       FROM student_subscriptions ss
       JOIN plans p ON ss.plan_id = p.id
       WHERE ss.student_id = $1
       ORDER BY ss.end_date DESC LIMIT 1`,
      [studentId]
    );
    const activeSubscription = subsRes.rows[0] || null;

    // 3. Fetch Payments history
    const paymentsRes = await query(
      `SELECT p.*, pl.name as plan_name
       FROM payments p
       JOIN student_subscriptions ss ON p.subscription_id = ss.id
       JOIN plans pl ON ss.plan_id = pl.id
       WHERE ss.student_id = $1
       ORDER BY p.payment_date DESC`,
      [studentId]
    );

    // 4. Fetch Attendance history
    const attendanceRes = await query(
      `SELECT *, check_in_time AS check_in, check_out_time AS check_out 
       FROM attendance_sessions 
       WHERE student_id = $1 
       ORDER BY check_in_time DESC LIMIT 30`,
      [studentId]
    );

    // 5. Fetch Complaints
    const complaintsRes = await query(
      `SELECT * FROM complaints 
       WHERE student_id = $1 
       ORDER BY created_at DESC`,
      [studentId]
    );

    // 6. Fetch Notifications
    const notificationsRes = await query(
      `SELECT * FROM notifications 
       WHERE student_id = $1 
       ORDER BY created_at DESC LIMIT 10`,
      [studentId]
    );

    res.status(200).json({
      success: true,
      student,
      activeSubscription,
      payments: paymentsRes.rows,
      attendance: attendanceRes.rows,
      complaints: complaintsRes.rows,
      notifications: notificationsRes.rows,
    });
  } catch (err) {
    console.error('Error loading student portal:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve portal dashboard.' });
  }
};

/**
 * Process Online Plan Renewal
 */
const renewSchema = z.object({
  planId: z.string().uuid('Invalid Plan ID'),
  seatTypeId: z.string().uuid('Invalid Seat Type ID').optional().nullable(),
  paymentMode: z.enum(['upi', 'card', 'net_banking']),
});

export const renewPlanOnline = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { planId, seatTypeId, paymentMode } = renewSchema.parse(req.body);

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      // Fetch Student details
      const studentRes = await dbClient.query(
        `SELECT id, name, email, student_id_card, assigned_seat_id, branch_id 
         FROM students WHERE id = $1`,
        [studentId]
      );
      const student = studentRes.rows[0];

      // Fetch pricing plan
      const planRes = await dbClient.query(
        `SELECT id, name, duration_months, price FROM plans WHERE id = $1`,
        [planId]
      );
      if (planRes.rows.length === 0) {
        throw new Error('Pricing plan not found.');
      }
      const plan = planRes.rows[0];

      // Resolve seat type
      let selectedSeatTypeId = seatTypeId || null;
      let seatTypePrice = 0;

      if (selectedSeatTypeId) {
        const stRes = await dbClient.query(
          `SELECT id, base_price FROM seat_types WHERE id = $1`,
          [selectedSeatTypeId]
        );
        if (stRes.rows.length > 0) {
          seatTypePrice = Number(stRes.rows[0].base_price);
        }
      } else if (student.assigned_seat_id) {
        const studentSeatTypeResult = await dbClient.query(
          `SELECT st.id, st.base_price FROM seats se
           JOIN seat_types st ON se.seat_type_id = st.id
           WHERE se.id = $1`,
          [student.assigned_seat_id]
        );
        if (studentSeatTypeResult.rows.length > 0) {
          seatTypePrice = Number(studentSeatTypeResult.rows[0].base_price);
          selectedSeatTypeId = studentSeatTypeResult.rows[0].id;
        }
      }

      // Calculate total amount (Plan price + Seat type price per duration month)
      const totalPrice = Number(plan.price) + (seatTypePrice * plan.duration_months);

      // Calculate dates (append if they have an active plan)
      const activeSubCheck = await dbClient.query(
        `SELECT end_date FROM student_subscriptions 
         WHERE student_id = $1 AND status = 'active' 
         ORDER BY end_date DESC LIMIT 1`,
        [studentId]
      );

      let startDate = new Date();
      if (activeSubCheck.rows.length > 0) {
        const latestEnd = new Date(activeSubCheck.rows[0].end_date);
        if (latestEnd > startDate) {
          startDate = new Date(latestEnd);
          startDate.setDate(startDate.getDate() + 1);
        }
      }

      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + plan.duration_months);

      // Create subscription
      const subRes = await dbClient.query(
        `INSERT INTO student_subscriptions (student_id, plan_id, seat_type_id, start_date, end_date, due_amount, status)
         VALUES ($1, $2, $3, $4, $5, 0.00, 'active')
         RETURNING *`,
        [studentId, plan.id, selectedSeatTypeId, startDate, endDate]
      );
      const subscription = subRes.rows[0];

      // Create Payment log (completed online)
      const transactionId = `TXN-ONL-${Date.now().toString().slice(-8)}`;
      const paymentRes = await dbClient.query(
        `INSERT INTO payments (subscription_id, transaction_id, amount, payment_mode, payment_status, remarks)
         VALUES ($1, $2, $3, $4, 'completed', 'Online student portal checkout')
         RETURNING *`,
        [subscription.id, transactionId, totalPrice, paymentMode]
      );

      const payment = paymentRes.rows[0];

      // Create Receipt
      const receiptNumber = `REC-${Date.now().toString().slice(-8)}`;
      await dbClient.query(
        `INSERT INTO receipts (receipt_number, payment_id, student_id, amount, payment_method, receipt_pdf_url)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [receiptNumber, payment.id, studentId, totalPrice, paymentMode, `/receipts/${receiptNumber}.pdf`]
      );

      // Enforce occupied seat status
      if (student.assigned_seat_id) {
        await dbClient.query("UPDATE seats SET status = 'occupied' WHERE id = $1", [student.assigned_seat_id]);
      }

      // Update student status to active
      await dbClient.query("UPDATE students SET status = 'active' WHERE id = $1", [studentId]);

      // Notify branch admins/employees about the subscription renewal
      if (student.branch_id) {
        const adminsRes = await dbClient.query(
          `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
          [student.branch_id]
        );

        for (const admin of adminsRes.rows) {
          const adminId = admin.id;
          const notifyTitle = 'Student Membership Renewed';
          const notifyBody = `Student '${student.name}' (${student.student_id_card}) has renewed subscription online. Total Paid: ₹${totalPrice}.`;

          await dbClient.query(
            `INSERT INTO notifications (user_id, title, body, type, category, channel, status)
             VALUES ($1, $2, $3, 'success', 'payments', 'push', 'sent')`,
            [adminId, notifyTitle, notifyBody]
          );

          emitToUser(adminId, 'notification', {
            title: notifyTitle,
            body: notifyBody,
            type: 'success',
            category: 'payments',
            created_at: new Date().toISOString(),
            is_read: false
          });
        }
      }

      await dbClient.query('COMMIT');

      // Real-time socket event
      emitToUser(studentId, 'notification', {
        title: 'Plan Renewed Successfully',
        body: `Your plan '${plan.name}' is now active. Receipt ${receiptNumber} generated.`
      });

      // Dispatch Receipt Invoice
      if (student.email) {
        sendPaymentReceiptEmail(student.email, {
          invoiceNumber: transactionId,
          studentName: student.name,
          studentIdCard: student.student_id_card,
          planName: plan.name,
          amountPaid: totalPrice,
          dueAmount: 0,
          paymentMode,
          endDate: endDate.toISOString().split('T')[0]
        }).catch((e) => console.error('Failed to send receipt for online renewal:', e));
      }

      res.status(200).json({
        success: true,
        message: 'Subscription renewed online successfully.',
        subscription,
        payment: paymentRes.rows[0]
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
    console.error('Online renewal failed:', err);
    res.status(500).json({ success: false, message: err.message || 'Renewal checkout processing failed.' });
  }
};

/**
 * Student raises Leave Request
 */
const leaveSchema = z.object({
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date format (YYYY-MM-DD)'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid end date format (YYYY-MM-DD)'),
});

export const requestLeave = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { reason, startDate, endDate } = leaveSchema.parse(req.body);

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      return res.status(400).json({ success: false, message: 'End date cannot be before start date.' });
    }

    const studentInfo = await query("SELECT name, branch_id FROM students WHERE id = $1", [studentId]);
    const studentName = studentInfo.rows[0]?.name || 'Student';
    const branchId = studentInfo.rows[0]?.branch_id;

    const result = await query(
      `INSERT INTO student_leaves (student_id, reason, start_date, end_date, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [studentId, reason, startDate, endDate]
    );

    const leave = result.rows[0];

    // Create workflow history
    await query(
      `INSERT INTO student_leave_history (leave_id, action, user_name, comments)
       VALUES ($1, 'submitted', $2, 'Leave request submitted by student.')`,
      [leave.id, studentName]
    );

    // Notify branch admins/employees about the leave request
    if (branchId) {
      const staffRes = await query(
        `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
        [branchId]
      );
      for (const staff of staffRes.rows) {
        const staffId = staff.id;
        const notifyTitle = 'New Leave Request';
        const notifyBody = `Student '${studentName}' has submitted a leave request from ${startDate} to ${endDate}. Reason: ${reason}`;

        await createNotification({
          userId: staffId,
          title: notifyTitle,
          body: notifyBody,
          type: 'info',
          category: 'requests'
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Leave request submitted successfully.',
      leave,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Request leave failed:', err);
    res.status(500).json({ success: false, message: 'Failed to submit leave request.' });
  }
};

/**
 * Fetch Student's own Leave Requests
 */
export const getStudentLeaves = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const leavesRes = await query(
      `SELECT * FROM student_leaves WHERE student_id = $1 ORDER BY created_at DESC`,
      [studentId]
    );

    const leaves = leavesRes.rows;
    if (leaves.length > 0) {
      const leaveIds = leaves.map(l => l.id);
      const historyRes = await query(
        `SELECT * FROM student_leave_history 
         WHERE leave_id = ANY($1) 
         ORDER BY created_at ASC`,
        [leaveIds]
      );
      
      const historyMap: { [key: string]: any[] } = {};
      historyRes.rows.forEach(h => {
        if (!historyMap[h.leave_id]) {
          historyMap[h.leave_id] = [];
        }
        historyMap[h.leave_id].push(h);
      });

      leaves.forEach(l => {
        l.history = historyMap[l.id] || [];
      });
    }

    res.status(200).json({ success: true, leaves });
  } catch (err) {
    console.error('Fetch student leaves failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch leave history.' });
  }
};

/**
 * Student raises Seat Change Request
 */
const seatChangeSchema = z.object({
  requestedSeatId: z.string().uuid('Invalid requested seat ID').optional().nullable(),
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
});

export const requestSeatChange = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { requestedSeatId, reason } = seatChangeSchema.parse(req.body);

    // Get student details and current seat ID
    const studentRes = await query(
      `SELECT name, branch_id, assigned_seat_id FROM students WHERE id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { name: studentName, branch_id, assigned_seat_id: currentSeatId } = studentRes.rows[0];
    if (!currentSeatId) {
      return res.status(400).json({ success: false, message: 'You do not have a seat currently assigned to request a change.' });
    }

    if (requestedSeatId && currentSeatId === requestedSeatId) {
      return res.status(400).json({ success: false, message: 'Requested seat cannot be your current seat.' });
    }

    // Retrieve seat numbers for descriptive notifications
    let currentSeatNumber = 'Unknown';
    let requestedSeatNumber = '';

    const currentSeatRes = await query("SELECT seat_number FROM seats WHERE id = $1", [currentSeatId]);
    if (currentSeatRes.rows.length > 0) {
      currentSeatNumber = currentSeatRes.rows[0].seat_number;
    }

    if (requestedSeatId) {
      const reqSeatRes = await query("SELECT seat_number FROM seats WHERE id = $1", [requestedSeatId]);
      if (reqSeatRes.rows.length > 0) {
        requestedSeatNumber = reqSeatRes.rows[0].seat_number;
      }
    }

    const result = await query(
      `INSERT INTO seat_change_requests (student_id, current_seat_id, requested_seat_id, reason, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [studentId, currentSeatId, requestedSeatId || null, reason]
    );

    // Notify branch admins/employees about the seat change request
    if (branch_id) {
      const staffRes = await query(
        `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
        [branch_id]
      );
      for (const staff of staffRes.rows) {
        const staffId = staff.id;
        const notifyTitle = 'New Seat Change Request';
        const targetSeatStr = requestedSeatNumber ? `to seat ${requestedSeatNumber}` : 'to any open seat';
        const notifyBody = `Student '${studentName}' has requested a seat change from seat ${currentSeatNumber} ${targetSeatStr}. Reason: ${reason}`;

        await createNotification({
          userId: staffId,
          title: notifyTitle,
          body: notifyBody,
          type: 'info',
          category: 'requests'
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Seat change request submitted successfully.',
      request: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Request seat change failed:', err);
    res.status(500).json({ success: false, message: 'Failed to submit seat change request.' });
  }
};

/**
 * Fetch Student's own Seat Change Requests
 */
export const getStudentSeatChanges = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `SELECT scr.*, 
              cs.seat_number as current_seat_number,
              rs.seat_number as requested_seat_number
       FROM seat_change_requests scr
       JOIN seats cs ON scr.current_seat_id = cs.id
       LEFT JOIN seats rs ON scr.requested_seat_id = rs.id
       WHERE scr.student_id = $1
       ORDER BY scr.created_at DESC`,
      [studentId]
    );

    res.status(200).json({ success: true, seatChanges: result.rows });
  } catch (err) {
    console.error('Fetch student seat changes failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch seat change history.' });
  }
};

/**
 * Fetch available seats in the student's branch
 */
export const getAvailableSeatsPortal = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    // Get student branch ID
    const studentRes = await query(
      `SELECT branch_id FROM students WHERE id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const branchId = studentRes.rows[0].branch_id;

    // Fetch all available seats in this branch
    const seatsRes = await query(
      `SELECT s.id, s.seat_number, s.status,
              r.name as room_name, f.name as floor_name,
              st.name as seat_type_name, st.base_price, st.has_locker
       FROM seats s
       JOIN rooms r ON s.room_id = r.id
       JOIN floors f ON r.floor_id = f.id
       JOIN seat_types st ON s.seat_type_id = st.id
       WHERE f.branch_id = $1 AND s.status = 'available'
       ORDER BY f.level ASC, r.name ASC, s.seat_number ASC`,
      [branchId]
    );

    res.status(200).json({ success: true, seats: seatsRes.rows });
  } catch (err) {
    console.error('Fetch available seats failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve available seats.' });
  }
};

/**
 * Update Student Portal Profile
 */
const profileUpdateSchema = z.object({
  mobile: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid mobile number format').optional().nullable(),
  email: z.string().email('Invalid email address').optional().nullable(),
  photoUrl: z.string().url('Invalid photo URL').or(z.string().length(0)).optional().nullable(),
  oldPassword: z.string().optional().nullable(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').optional().nullable(),
});

export const updateStudentPortalProfile = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const data = profileUpdateSchema.parse(req.body);

    // Fetch student's current profile
    const studentRes = await query(
      `SELECT id, password_hash FROM students WHERE id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const student = studentRes.rows[0];

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.mobile !== undefined) {
      updates.push(`mobile = $${valIdx}`);
      values.push(data.mobile);
      valIdx++;
    }

    if (data.email !== undefined) {
      updates.push(`email = $${valIdx}`);
      values.push(data.email);
      valIdx++;
    }

    if (data.photoUrl !== undefined) {
      updates.push(`photo_url = $${valIdx}`);
      values.push(data.photoUrl || null);
      valIdx++;
    }

    if (data.newPassword) {
      if (!data.oldPassword) {
        return res.status(400).json({ success: false, message: 'Old password is required to change password.' });
      }

      const isOldPasswordCorrect = await bcrypt.compare(data.oldPassword, student.password_hash);
      if (!isOldPasswordCorrect) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }

      const newPasswordHash = await bcrypt.hash(data.newPassword, 10);
      updates.push(`password_hash = $${valIdx}`);
      values.push(newPasswordHash);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(studentId);
    await query(
      `UPDATE students 
       SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $${valIdx}`,
      values
    );

    res.status(200).json({ success: true, message: 'Profile updated successfully.' });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Update student profile failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

/**
 * Admin: Get all leave requests
 */
export const adminGetLeaves = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId;
    const { status } = req.query;

    let sql = `
      SELECT l.*, s.name as student_name, s.student_id_card, b.name as branch_name
      FROM student_leaves l
      JOIN students s ON l.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIdx = 1;

    if (branchId) {
      sql += ` AND s.branch_id = $${paramIdx}`;
      params.push(branchId);
      paramIdx++;
    }

    if (status) {
      sql += ` AND l.status = $${paramIdx}`;
      params.push(status);
      paramIdx++;
    }

    sql += ` ORDER BY l.created_at DESC`;

    const result = await query(sql, params);
    res.status(200).json({ success: true, leaves: result.rows });
  } catch (err) {
    console.error('Admin get leaves failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch student leaves.' });
  }
};

/**
 * Admin: Approve / Reject leave requests
 */
const adminUpdateLeaveSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  remarks: z.string().optional().nullable(),
});

export const adminUpdateLeaveStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, remarks } = adminUpdateLeaveSchema.parse(req.body);

    const checkRes = await query(
      `SELECT student_id, start_date, end_date FROM student_leaves WHERE id = $1`,
      [id]
    );

    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    const leave = checkRes.rows[0];

    // Update status
    await query(
      `UPDATE student_leaves 
       SET status = $1, remarks = $2, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $3`,
      [status, remarks || null, id]
    );

    // Log history
    const adminUser = req.user?.name || 'Administrator';
    await query(
      `INSERT INTO student_leave_history (leave_id, action, user_name, comments)
       VALUES ($1, $2, $3, $4)`,
      [id, status, adminUser, remarks || `Leave request has been ${status}.`]
    );

    // Log notification for student
    const title = `Leave Request ${status.toUpperCase()}`;
    const body = `Your leave request for period ${new Date(leave.start_date).toLocaleDateString()} to ${new Date(leave.end_date).toLocaleDateString()} has been ${status}.${remarks ? ' Remarks: ' + remarks : ''}`;

    await createNotification({
      studentId: leave.student_id,
      title,
      body,
      type: status === 'approved' ? 'success' : 'warning',
      category: 'requests'
    });

    res.status(200).json({ success: true, message: `Leave request ${status} successfully.` });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Admin update leave status failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update leave request.' });
  }
};

/**
 * Admin: Get all seat change requests
 */
export const adminGetSeatChanges = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId;
    const { status } = req.query;

    let sql = `
      SELECT scr.*, 
             s.name as student_name, s.student_id_card,
             b.name as branch_name,
             cs.seat_number as current_seat_number,
             rs.seat_number as requested_seat_number
      FROM seat_change_requests scr
      JOIN students s ON scr.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      JOIN seats cs ON scr.current_seat_id = cs.id
      LEFT JOIN seats rs ON scr.requested_seat_id = rs.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIdx = 1;

    if (branchId) {
      sql += ` AND s.branch_id = $${paramIdx}`;
      params.push(branchId);
      paramIdx++;
    }

    if (status) {
      sql += ` AND scr.status = $${paramIdx}`;
      params.push(status);
      paramIdx++;
    }

    sql += ` ORDER BY scr.created_at DESC`;

    const result = await query(sql, params);
    res.status(200).json({ success: true, seatChanges: result.rows });
  } catch (err) {
    console.error('Admin get seat changes failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch seat change requests.' });
  }
};

/**
 * Admin: Approve / Reject seat change requests
 */
const adminUpdateSeatChangeSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  remarks: z.string().optional().nullable(),
  assignedSeatId: z.string().uuid('Invalid assigned seat ID').optional().nullable(),
});

export const adminUpdateSeatChangeStatus = async (req: Request, res: Response) => {
  const client = pool;
  const { id } = req.params;

  try {
    const { status, remarks, assignedSeatId } = adminUpdateSeatChangeSchema.parse(req.body);

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      const requestRes = await dbClient.query(
        `SELECT * FROM seat_change_requests WHERE id = $1`,
        [id]
      );

      if (requestRes.rows.length === 0) {
        throw new Error('Seat change request not found.');
      }

      const request = requestRes.rows[0];
      if (request.status !== 'pending') {
        throw new Error('This request has already been processed.');
      }

      if (status === 'approved') {
        const seatToAssignId = assignedSeatId || request.requested_seat_id;
        if (!seatToAssignId) {
          throw new Error('No seat specified to assign.');
        }

        // Verify seat is available
        const seatCheck = await dbClient.query(
          `SELECT id, seat_number, status FROM seats WHERE id = $1`,
          [seatToAssignId]
        );

        if (seatCheck.rows.length === 0) {
          throw new Error('Selected seat does not exist.');
        }

        const seat = seatCheck.rows[0];
        if (seat.status !== 'available' && seat.id !== request.current_seat_id) {
          throw new Error(`Seat ${seat.seat_number} is already occupied or unavailable.`);
        }

        // 1. Free up current seat
        await dbClient.query(
          `UPDATE seats SET status = 'available' WHERE id = $1`,
          [request.current_seat_id]
        );

        // 2. Mark new seat as occupied
        await dbClient.query(
          `UPDATE seats SET status = 'occupied' WHERE id = $1`,
          [seatToAssignId]
        );

        // 3. Update student record
        await dbClient.query(
          `UPDATE students SET assigned_seat_id = $1 WHERE id = $2`,
          [seatToAssignId, request.student_id]
        );

        if (assignedSeatId && assignedSeatId !== request.requested_seat_id) {
          await dbClient.query(
            `UPDATE seat_change_requests SET requested_seat_id = $1 WHERE id = $2`,
            [assignedSeatId, id]
          );
        }
      }

      await dbClient.query(
        `UPDATE seat_change_requests 
         SET status = $1, remarks = $2, updated_at = CURRENT_TIMESTAMP 
         WHERE id = $3`,
        [status, remarks || null, id]
      );

      const notificationTitle = `Seat Change ${status.toUpperCase()}`;
      const notificationBody = `Your request to change seats has been ${status}. ${remarks ? 'Remarks: ' + remarks : ''}`;
      
      await dbClient.query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status)
         VALUES ($1, $2, $3, $4, 'requests', 'push', 'sent')`,
        [request.student_id, notificationTitle, notificationBody, status === 'approved' ? 'success' : 'warning']
      );

      await dbClient.query('COMMIT');
      emitToUser(request.student_id, 'notification', {
        title: notificationTitle,
        body: notificationBody,
        type: status === 'approved' ? 'success' : 'warning',
        category: 'requests',
        created_at: new Date().toISOString(),
        is_read: false
      });
      res.status(200).json({ success: true, message: `Seat change request ${status} successfully.` });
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
    console.error('Admin update seat change status failed:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to update seat change request.' });
  }
};

/**
 * Fetch Student's own notifications
 */
export const getStudentNotifications = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `SELECT * FROM notifications 
       WHERE student_id = $1 
       ORDER BY created_at DESC`,
      [studentId]
    );

    res.status(200).json({ success: true, notifications: result.rows });
  } catch (err) {
    console.error('Fetch student notifications failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve notifications.' });
  }
};

/**
 * Mark a single notification as read
 */
export const markNotificationAsRead = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    await query(
      `UPDATE notifications 
       SET is_read = true 
       WHERE id = $1 AND student_id = $2`,
      [id, studentId]
    );

    res.status(200).json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    console.error('Mark notification read failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
};

/**
 * Mark all student's notifications as read
 */
export const markAllNotificationsRead = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    await query(
      `UPDATE notifications 
       SET is_read = true 
       WHERE student_id = $1`,
      [studentId]
    );

    res.status(200).json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('Mark all read failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update notifications.' });
  }
};

/**
 * Delete a notification
 */
export const deleteNotification = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    await query(
      `DELETE FROM notifications 
       WHERE id = $1 AND student_id = $2`,
      [id, studentId]
    );

    res.status(200).json({ success: true, message: 'Notification deleted.' });
  } catch (err) {
    console.error('Delete notification failed:', err);
    res.status(500).json({ success: false, message: 'Failed to delete notification.' });
  }
};

/**
 * Admin: Send / Broadcast Notification
 */
const sendNotificationSchema = z.object({
  studentId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Body text is required'),
  channel: z.enum(['push', 'email', 'sms']).default('push'),
});

export const adminSendNotification = async (req: Request, res: Response) => {
  try {
    const { studentId, branchId, title, body, channel } = sendNotificationSchema.parse(req.body);

    if (studentId) {
      await query(
        `INSERT INTO notifications (student_id, title, body, channel, status)
         VALUES ($1, $2, $3, $4, 'sent')`,
        [studentId, title, body, channel]
      );
    } else if (branchId) {
      await query(
        `INSERT INTO notifications (student_id, title, body, channel, status)
         SELECT id, $1, $2, $3, 'sent'
         FROM students 
         WHERE branch_id = $4`,
        [title, body, channel, branchId]
      );
    } else {
      await query(
        `INSERT INTO notifications (student_id, title, body, channel, status)
         SELECT s.id, $1, $2, $3, 'sent'
         FROM students s
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $4`,
        [title, body, channel, req.tenantId]
      );
    }

    res.status(200).json({ success: true, message: 'Broadcast notification queued/sent successfully.' });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Admin broadcast failed:', err);
    res.status(500).json({ success: false, message: 'Failed to dispatch broadcast alert.' });
  }
};

/**
 * Student joins Waiting List queue
 */
const joinWaitingListSchema = z.object({
  requestedSeatTypeId: z.string().uuid().optional().nullable(),
  requestedFloorId: z.string().uuid().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

export const joinWaitingList = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { requestedSeatTypeId, requestedFloorId, remarks } = joinWaitingListSchema.parse(req.body);

    const existingRes = await query(
      `SELECT id FROM waiting_list 
       WHERE student_id = $1 AND status = 'waiting'`,
      [studentId]
    );

    if (existingRes.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'You are already in the waiting list queue.' });
    }

    // Get student details for notification
    const studentRes = await query(
      `SELECT name, branch_id FROM students WHERE id = $1`,
      [studentId]
    );
    const { name: studentName, branch_id } = studentRes.rows[0] || { name: 'Student', branch_id: null };

    const result = await query(
      `INSERT INTO waiting_list (student_id, requested_seat_type_id, requested_floor_id, remarks, status)
       VALUES ($1, $2, $3, $4, 'waiting')
       RETURNING *`,
      [studentId, requestedSeatTypeId || null, requestedFloorId || null, remarks || null]
    );

    // Notify branch admins/employees about the waiting list request
    if (branch_id) {
      const staffRes = await query(
        `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
        [branch_id]
      );
      for (const staff of staffRes.rows) {
        const staffId = staff.id;
        const notifyTitle = 'Student Joined Waiting List';
        const notifyBody = `Student '${studentName}' has joined the waiting list queue. Remarks: ${remarks || 'None'}`;

        await createNotification({
          userId: staffId,
          title: notifyTitle,
          body: notifyBody,
          type: 'info',
          category: 'requests'
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Successfully joined waiting list queue.',
      waitingItem: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Join waiting list failed:', err);
    res.status(500).json({ success: false, message: 'Failed to join waiting list.' });
  }
};

/**
 * Fetch Student's own waiting list item status
 */
export const getStudentWaitingList = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `SELECT wl.*,
              st.name as seat_type_name,
              f.name as floor_name
       FROM waiting_list wl
       LEFT JOIN seat_types st ON wl.requested_seat_type_id = st.id
       LEFT JOIN floors f ON wl.requested_floor_id = f.id
       WHERE wl.student_id = $1
       ORDER BY wl.created_at DESC`,
      [studentId]
    );

    const list = result.rows;
    for (const item of list) {
      if (item.status === 'waiting') {
        const queueRes = await query(
          `SELECT COUNT(*) FROM waiting_list 
           WHERE status = 'waiting' 
           AND created_at <= $1 
           AND (requested_seat_type_id = $2 OR (requested_seat_type_id IS NULL AND $2 IS NULL))`,
          [item.created_at, item.requested_seat_type_id]
        );
        item.queue_position = parseInt(queueRes.rows[0].count, 10);
      } else {
        item.queue_position = null;
      }
    }

    res.status(200).json({ success: true, waitingList: list });
  } catch (err) {
    console.error('Fetch student waiting list failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve waiting list queue logs.' });
  }
};

/**
 * Admin: Get active Waiting List queue
 */
export const adminGetWaitingList = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId;
    const { status } = req.query;

    let sql = `
      SELECT wl.*,
             s.name as student_name, s.student_id_card, s.mobile as student_mobile,
             b.name as branch_name,
             st.name as seat_type_name,
             f.name as floor_name
      FROM waiting_list wl
      JOIN students s ON wl.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      LEFT JOIN seat_types st ON wl.requested_seat_type_id = st.id
      LEFT JOIN floors f ON wl.requested_floor_id = f.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIdx = 1;

    if (branchId) {
      sql += ` AND s.branch_id = $${paramIdx}`;
      params.push(branchId);
      paramIdx++;
    }

    if (status) {
      sql += ` AND wl.status = $${paramIdx}`;
      params.push(status);
      paramIdx++;
    }

    sql += ` ORDER BY wl.created_at ASC`;

    const result = await query(sql, params);
    res.status(200).json({ success: true, waitingList: result.rows });
  } catch (err) {
    console.error('Admin get waiting list failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch waiting list.' });
  }
};

/**
 * Admin: Allocate seat directly to student in waiting list
 */
const allocateWaitingSchema = z.object({
  seatId: z.string().uuid('Invalid seat ID to allocate'),
});

export const adminAllocateFromWaitingList = async (req: Request, res: Response) => {
  const client = pool;
  const { id } = req.params;

  try {
    const { seatId } = allocateWaitingSchema.parse(req.body);

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      const itemRes = await dbClient.query(
        `SELECT * FROM waiting_list WHERE id = $1`,
        [id]
      );

      if (itemRes.rows.length === 0) {
        throw new Error('Waiting list request not found.');
      }

      const item = itemRes.rows[0];
      if (item.status !== 'waiting') {
        throw new Error('This waiting request has already been allocated or cancelled.');
      }

      const seatCheck = await dbClient.query(
        `SELECT id, seat_number, status FROM seats WHERE id = $1`,
        [seatId]
      );

      if (seatCheck.rows.length === 0) {
        throw new Error('Selected seat does not exist.');
      }

      const seat = seatCheck.rows[0];
      if (seat.status !== 'available') {
        throw new Error(`Seat ${seat.seat_number} is already occupied or unavailable.`);
      }

      const studentRes = await dbClient.query(
        `SELECT id, assigned_seat_id FROM students WHERE id = $1`,
        [item.student_id]
      );

      if (studentRes.rows.length === 0) {
        throw new Error('Student profile not found.');
      }

      const student = studentRes.rows[0];

      if (student.assigned_seat_id) {
        await dbClient.query(
          `UPDATE seats SET status = 'available' WHERE id = $1`,
          [student.assigned_seat_id]
        );
      }

      await dbClient.query(
        `UPDATE seats SET status = 'occupied' WHERE id = $1`,
        [seatId]
      );

      await dbClient.query(
        `UPDATE students 
         SET assigned_seat_id = $1, status = 'active' 
         WHERE id = $2`,
        [seatId, student.id]
      );

      await dbClient.query(
        `UPDATE waiting_list 
         SET status = 'allocated', updated_at = CURRENT_TIMESTAMP 
         WHERE id = $1`,
        [id]
      );

      const notificationTitle = 'Desk Allocated From Waiting Queue';
      const notificationBody = `Congratulations! You have been allocated seat ${seat.seat_number}. Your library access is now active.`;
      
      await dbClient.query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status)
         VALUES ($1, $2, $3, 'success', 'requests', 'push', 'sent')`,
        [student.id, notificationTitle, notificationBody]
      );

      await dbClient.query('COMMIT');
      emitToUser(student.id, 'notification', {
        title: notificationTitle,
        body: notificationBody,
        type: 'success',
        category: 'requests',
        created_at: new Date().toISOString(),
        is_read: false
      });
      res.status(200).json({ success: true, message: `Seat ${seat.seat_number} allocated successfully from waiting list.` });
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
    console.error('Admin allocate from waiting list failed:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to allocate seat from waiting list.' });
  }
};

/**
 * Fetch receipts for the logged-in student
 */
export const getStudentReceipts = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const receipts = await query(
      `SELECT r.*, p.transaction_id, p.payment_mode, p.payment_status,
              CASE 
                WHEN p.collected_by IS NULL THEN 'self'
                ELSE (
                  SELECT 
                    CASE 
                      WHEN ro.name IN ('Super Admin', 'Branch Admin') THEN 'branch admin'
                      ELSE 'employee'
                    END
                  FROM users u
                  JOIN roles ro ON u.role_id = ro.id
                  WHERE u.id = p.collected_by
                )
              END as payment_source
       FROM receipts r
       LEFT JOIN payments p ON r.payment_id = p.id
       WHERE r.student_id = $1
       ORDER BY r.payment_date DESC`,
      [studentId]
    );
    res.status(200).json({ success: true, receipts: receipts.rows });
  } catch (err) {
    console.error('getStudentReceipts failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch receipts.' });
  }
};

/**
 * Fetch specific receipt by ID
 */
export const getStudentReceiptById = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const receipt = await query(
      `SELECT r.*, p.transaction_id, p.payment_mode, p.payment_status,
              CASE 
                WHEN p.collected_by IS NULL THEN 'self'
                ELSE (
                  SELECT 
                    CASE 
                      WHEN ro.name IN ('Super Admin', 'Branch Admin') THEN 'branch admin'
                      ELSE 'employee'
                    END
                  FROM users u
                  JOIN roles ro ON u.role_id = ro.id
                  WHERE u.id = p.collected_by
                )
              END as payment_source
       FROM receipts r
       LEFT JOIN payments p ON r.payment_id = p.id
       WHERE r.id = $1 AND r.student_id = $2`,
      [id, studentId]
    );
    if (receipt.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }
    res.status(200).json({ success: true, receipt: receipt.rows[0] });
  } catch (err) {
    console.error('getStudentReceiptById failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch receipt.' });
  }
};

/**
 * Download specific receipt
 */
export const downloadStudentReceipt = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const receipt = await query(
      `SELECT * FROM receipts WHERE id = $1 AND student_id = $2`,
      [id, studentId]
    );
    if (receipt.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }
    res.status(200).json({ 
      success: true, 
      downloadUrl: receipt.rows[0].receipt_pdf_url || `/receipts/${id}.pdf`,
      receipt: receipt.rows[0]
    });
  } catch (err) {
    console.error('downloadStudentReceipt failed:', err);
    res.status(500).json({ success: false, message: 'Failed to download receipt.' });
  }
};

/**
 * Cancel/Leave Waiting List
 */
export const cancelWaitingList = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `UPDATE waiting_list SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND student_id = $2 AND status = 'waiting'
       RETURNING *`,
      [id, studentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Waiting list entry not found or already processed.' });
    }

    res.status(200).json({ success: true, message: 'Successfully left waiting list.', item: result.rows[0] });
  } catch (err) {
    console.error('cancelWaitingList failed:', err);
    res.status(500).json({ success: false, message: 'Failed to cancel waiting list entry.' });
  }
};

/**
 * Fetch Attendance Analytics
 */
export const getAttendanceAnalytics = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const statsRes = await query(
      `SELECT 
         COUNT(DISTINCT DATE(check_in_time)) as present_days,
         COUNT(CASE WHEN status = 'LATE_ENTRY' THEN 1 END) as late_days
       FROM attendance_sessions
       WHERE student_id = $1`,
      [studentId]
    );

    const sessionsRes = await query(
      `SELECT check_in_time AS check_in, check_out_time AS check_out 
       FROM attendance_sessions
       WHERE student_id = $1 AND check_out_time IS NOT NULL`,
      [studentId]
    );

    const stats = statsRes.rows[0] || { present_days: 0, late_days: 0 };
    
    // Fetch total days since admission to estimate total and absent days
    const studentRes = await query(`SELECT admission_date FROM students WHERE id = $1`, [studentId]);
    let totalDays = 0;
    if (studentRes.rows.length > 0 && studentRes.rows[0].admission_date) {
      const admissionDate = new Date(studentRes.rows[0].admission_date);
      const diffTime = Math.abs(Date.now() - admissionDate.getTime());
      totalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    }

    const presentDays = Number(stats.present_days);
    const absentDays = Math.max(0, totalDays - presentDays);
    const attendancePercentage = totalDays > 0 ? Math.min(100, Math.round((presentDays / totalDays) * 100)) : 100;

    let totalStudyHours = 0;
    sessionsRes.rows.forEach(session => {
      const durationMs = new Date(session.check_out).getTime() - new Date(session.check_in).getTime();
      totalStudyHours += Math.max(0, durationMs / (1000 * 60 * 60));
    });

    const activeDaysCount = sessionsRes.rows.length;
    const avgDailyStudyHours = activeDaysCount > 0 ? (totalStudyHours / activeDaysCount) : 0;

    res.status(200).json({
      success: true,
      analytics: {
        attendancePercentage,
        totalStudyHours: Math.round(totalStudyHours * 10) / 10,
        avgDailyStudyHours: Math.round(avgDailyStudyHours * 10) / 10,
        presentDays,
        absentDays
      }
    });
  } catch (err) {
    console.error('getAttendanceAnalytics failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve attendance analytics.' });
  }
};

/**
 * Fetch Monthly Attendance Daily Chart Values
 */
export const getMonthlyAttendance = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const checkins = await query(
      `SELECT DATE(check_in_time) as date, check_in_time as check_in, check_out_time as check_out, status
       FROM attendance_sessions
       WHERE student_id = $1 AND check_in_time >= NOW() - INTERVAL '30 days'
       ORDER BY check_in_time ASC`,
      [studentId]
    );

    const dailyDataMap: { [date: string]: { studyHours: number; status: string } } = {};
    checkins.rows.forEach((row: any) => {
      const dateStr = new Date(row.date).toISOString().split('T')[0];
      let hours = 0;
      if (row.check_out) {
        hours = (new Date(row.check_out).getTime() - new Date(row.check_in).getTime()) / (1000 * 60 * 60);
        hours = Math.max(0, Math.round(hours * 10) / 10);
      }

      if (!dailyDataMap[dateStr]) {
        dailyDataMap[dateStr] = { studyHours: 0, status: row.status };
      }
      dailyDataMap[dateStr].studyHours += hours;
    });

    const dailyTrend = Object.keys(dailyDataMap).map(date => ({
      date,
      studyHours: Math.round(dailyDataMap[date].studyHours * 10) / 10,
      status: dailyDataMap[date].status
    }));

    res.status(200).json({ success: true, monthlyTrend: dailyTrend });
  } catch (err) {
    console.error('getMonthlyAttendance failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve monthly trend.' });
  }
};

/**
 * Fetch Unified Student Activity timeline feed
 */
export const getStudentActivityHistory = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const studentInfo = await query(
      `SELECT admission_date FROM students WHERE id = $1`,
      [studentId]
    );
    if (studentInfo.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const activities: any[] = [];
    const admDate = new Date(studentInfo.rows[0].admission_date);
    activities.push({
      date: admDate.toISOString().split('T')[0],
      timestamp: admDate.getTime(),
      category: 'admission',
      title: 'Admission Completed',
      description: 'Welcome to the library! Your profile has been registered.',
    });

    const paymentsRes = await query(
      `SELECT p.amount, p.payment_date, p.payment_mode, pl.name as plan_name
       FROM payments p
       JOIN student_subscriptions ss ON p.subscription_id = ss.id
       JOIN plans pl ON ss.plan_id = pl.id
       WHERE ss.student_id = $1 AND p.payment_status = 'completed'`,
      [studentId]
    );
    paymentsRes.rows.forEach(p => {
      const pDate = new Date(p.payment_date);
      activities.push({
        date: pDate.toISOString().split('T')[0],
        timestamp: pDate.getTime(),
        category: 'payment',
        title: 'Fee Payment Completed',
        description: `Paid Rs.${p.amount} via ${p.payment_mode.toUpperCase()} for plan '${p.plan_name}'.`,
      });
    });

    const seatChangesRes = await query(
      `SELECT scr.created_at, scr.status, cs.seat_number as current_seat, rs.seat_number as requested_seat
       FROM seat_change_requests scr
       JOIN seats cs ON scr.current_seat_id = cs.id
       LEFT JOIN seats rs ON scr.requested_seat_id = rs.id
       WHERE scr.student_id = $1`,
      [studentId]
    );
    seatChangesRes.rows.forEach(sc => {
      const scDate = new Date(sc.created_at);
      activities.push({
        date: scDate.toISOString().split('T')[0],
        timestamp: scDate.getTime(),
        category: 'seat_change',
        title: `Seat Change ${sc.status.toUpperCase()}`,
        description: `Request to transfer seat from ${sc.current_seat} to ${sc.requested_seat || 'any open seat'} was ${sc.status}.`,
      });
    });

    const leavesRes = await query(
      `SELECT start_date, end_date, status, reason, created_at
       FROM student_leaves
       WHERE student_id = $1`,
      [studentId]
    );
    leavesRes.rows.forEach(lv => {
      const lvDate = new Date(lv.created_at);
      activities.push({
        date: lvDate.toISOString().split('T')[0],
        timestamp: lvDate.getTime(),
        category: 'leave',
        title: `Leave Request ${lv.status.toUpperCase()}`,
        description: `Applied for leave from ${new Date(lv.start_date).toLocaleDateString()} to ${new Date(lv.end_date).toLocaleDateString()} for reason: ${lv.reason}.`,
      });
    });

    const complaintsRes = await query(
      `SELECT title, status, created_at, remarks
       FROM complaints
       WHERE student_id = $1`,
      [studentId]
    );
    complaintsRes.rows.forEach(cp => {
      const cpDate = new Date(cp.created_at);
      activities.push({
        date: cpDate.toISOString().split('T')[0],
        timestamp: cpDate.getTime(),
        category: 'complaint',
        title: `Complaint Ticket ${cp.status.toUpperCase()}`,
        description: `Ticket for '${cp.title}' is currently ${cp.status}.${cp.remarks ? ' Remarks: ' + cp.remarks : ''}`,
      });
    });

    activities.sort((a, b) => b.timestamp - a.timestamp);
    res.status(200).json({ success: true, activities });
  } catch (err) {
    console.error('getStudentActivityHistory failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve activity history.' });
  }
};

/**
 * Retrieve layout of seats for student branch
 */
export const getSeatLayoutPortal = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const studentRes = await query(
      `SELECT branch_id, assigned_seat_id FROM students WHERE id = $1`,
      [studentId]
    );
    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { branch_id, assigned_seat_id } = studentRes.rows[0];

    const floorsRes = await query(
      `SELECT id, level, name FROM floors WHERE branch_id = $1 ORDER BY level ASC`,
      [branch_id]
    );

    const floorsList = floorsRes.rows;
    const floorIds = floorsList.map(f => f.id);

    let roomsList: any[] = [];
    let seatsList: any[] = [];

    if (floorIds.length > 0) {
      const roomsRes = await query(
        `SELECT id, floor_id, name FROM rooms WHERE floor_id = ANY($1) ORDER BY name ASC`,
        [floorIds]
      );
      roomsList = roomsRes.rows;
      const roomIds = roomsList.map(r => r.id);

      if (roomIds.length > 0) {
        const seatsRes = await query(
          `SELECT s.id, s.room_id, s.seat_number, s.status, s.grid_x, s.grid_y,
                  st.name as seat_type, st.has_locker, st.is_premium, st.base_price
           FROM seats s
           JOIN seat_types st ON s.seat_type_id = st.id
           WHERE s.room_id = ANY($1)
           ORDER BY s.seat_number ASC`,
          [roomIds]
        );
        seatsList = seatsRes.rows;
      }
    }

    res.status(200).json({
      success: true,
      branchId: branch_id,
      assignedSeatId: assigned_seat_id,
      floors: floorsList,
      rooms: roomsList,
      seats: seatsList
    });
  } catch (err) {
    console.error('getSeatLayoutPortal failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve seat layout.' });
  }
};

/**
 * Retrieve layout of seats for specific floor
 */
export const getFloorLayoutPortal = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id: floorId } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const roomsRes = await query(
      `SELECT id, name FROM rooms WHERE floor_id = $1 ORDER BY name ASC`,
      [floorId]
    );
    const roomsList = roomsRes.rows;
    const roomIds = roomsList.map(r => r.id);

    let seatsList: any[] = [];
    if (roomIds.length > 0) {
      const seatsRes = await query(
        `SELECT s.id, s.room_id, s.seat_number, s.status, s.grid_x, s.grid_y,
                st.name as seat_type, st.has_locker, st.is_premium
         FROM seats s
         JOIN seat_types st ON s.seat_type_id = st.id
         WHERE s.room_id = ANY($1)
         ORDER BY s.seat_number ASC`,
         [roomIds]
      );
      seatsList = seatsRes.rows;
    }

    res.status(200).json({
      success: true,
      floorId,
      rooms: roomsList,
      seats: seatsList
    });
  } catch (err) {
    console.error('getFloorLayoutPortal failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve floor layout.' });
  }
};

