import { Request, Response } from 'express';
import { query } from '../config/database';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { emitToUser, broadcastEvent } from '../services/socket.service';
import { createNotification } from '../services/notification.service';
import { logActivity } from '../services/activity.service';
import { generateSecureToken, hashToken, generateQRDataURL, generateQRSVG } from '../utils/qr.utils';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key_123_please_change';

const timeToMinutes = (timeStr: string): number => {
  const parts = timeStr.split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
};

// Helper: Check if time falls inside shift timing (with early check-in buffer)
const isTimeInShiftWithBuffer = (timeStr: string, startTime: string, endTime: string, bufferMinutes: number = 15): boolean => {
  const currentMin = timeToMinutes(timeStr);
  const startMin = (timeToMinutes(startTime) - bufferMinutes + 1440) % 1440;
  const endMin = timeToMinutes(endTime);

  if (startMin < endMin) {
    return currentMin >= startMin && currentMin <= endMin;
  } else {
    return currentMin >= startMin || currentMin <= endMin;
  }
};

// Helper: Format duration from seconds
const formatDuration = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
};

// Helper: Validate and resolve an IANA timezone string safely (defaults to Asia/Kolkata)
const resolveSafeTimeZone = (rawTz: unknown): string => {
  if (typeof rawTz === 'string' && rawTz.trim()) {
    const candidate = rawTz.trim();
    try {
      Intl.DateTimeFormat(undefined, { timeZone: candidate });
      return candidate;
    } catch {
      // Ignore invalid timezone values and fall back safely
    }
  }
  return 'Asia/Kolkata';
};

// Helper: Format date input timezone-safely into YYYY-MM-DD (in target IANA timezone when provided)
const formatDateLocal = (dateInput: Date | string | null | undefined, timeZone?: string): string => {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
    } catch {
      // Fall back to local components if Intl timezone formatting fails
    }
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// Shared helper: Normalize any student attendance row strictly to PRESENT | ABSENT
const normalizeAttendanceStatusCategory = (
  status?: string | null,
  isValidSession?: boolean | null
): 'PRESENT' | 'ABSENT' => {
  if (isValidSession === false) return 'ABSENT';
  const normalized = (status || '').trim().toUpperCase();
  if (normalized === 'ABSENT' || normalized === 'INVALID_SESSION') {
    return 'ABSENT';
  }
  return 'PRESENT';
};

// Shared filter builder for attendance reports and CSV exports
const buildAttendanceStatusSqlFilter = (
  statusParam: unknown,
  params: any[],
  queryIndexRef: { index: number }
): string => {
  if (!statusParam || statusParam === 'ALL') return '';
  const statusStr = String(statusParam).trim().toUpperCase();
  if (statusStr === 'PRESENT') {
    return ` AND (a.is_valid_session IS NOT FALSE AND COALESCE(a.status, 'NORMAL') NOT IN ('ABSENT', 'INVALID_SESSION'))`;
  }
  if (statusStr === 'ABSENT') {
    return ` AND (a.is_valid_session = false OR a.status IN ('ABSENT', 'INVALID_SESSION'))`;
  }
  if (statusStr === 'LATE' || statusStr === 'LATE_ENTRY') {
    // Late attendance category removed; return no late-specific subset or reject silently as empty
    return ` AND 1 = 0`;
  }
  const clause = ` AND a.status = $${queryIndexRef.index}`;
  params.push(statusParam);
  queryIndexRef.index += 1;
  return clause;
};

// Helper: Notify branch admins and staff
const notifyBranchStaff = async (tenantId: string, branchId: string, title: string, body: string) => {
  try {
    // Find all active branch admins/staff for this branch
    const staffRes = await query(
      `SELECT u.id 
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.tenant_id = $1 
         AND (u.branch_id = $2 OR r.name = 'Super Admin' OR r.name = 'Admin')
         AND u.is_active = true`,
      [tenantId, branchId]
    );

    for (const row of staffRes.rows) {
      await createNotification({
        userId: row.id,
        title,
        body,
        type: 'info',
        category: 'attendance'
      });
    }
  } catch (err) {
    console.error('Failed to notify branch staff:', err);
  }
};

// Helper: Notify student
const notifyStudent = async (studentId: string, title: string, body: string) => {
  try {
    await createNotification({
      studentId,
      title,
      body,
      type: 'info',
      category: 'attendance'
    });
  } catch (err) {
    console.error('Failed to notify student:', err);
  }
};

// Helper: Award milestone achievements
const checkAndAwardAchievements = async (studentId: string, studentName: string, tenantId: string, branchId: string) => {
  try {
    // 1. Get total study hours (valid sessions only)
    const hoursRes = await query(
      `SELECT COALESCE(SUM(duration_seconds), 0) as total_seconds
       FROM attendance_sessions
       WHERE student_id = $1 AND is_valid_session = true`,
      [studentId]
    );
    const totalHours = Math.floor(Number(hoursRes.rows[0].total_seconds) / 3600);

    // 2. Get current streak
    const streakRes = await query(
      `SELECT current_streak, longest_streak FROM attendance_analytics WHERE student_id = $1`,
      [studentId]
    );
    const currentStreak = streakRes.rows[0]?.current_streak || 0;
    const longestStreak = streakRes.rows[0]?.longest_streak || 0;

    const milestones = [
      { type: 'hours_100', name: '100 Study Hours', condition: totalHours >= 100 },
      { type: 'hours_500', name: '500 Study Hours', condition: totalHours >= 500 },
      { type: 'hours_1000', name: '1000 Study Hours', condition: totalHours >= 1000 },
      { type: 'streak_30', name: '30 Day Streak', condition: longestStreak >= 30 },
      { type: 'streak_100', name: '100 Day Streak', condition: longestStreak >= 100 },
    ];

    for (const milestone of milestones) {
      if (milestone.condition) {
        // Try to insert achievement
        const insertRes = await query(
          `INSERT INTO student_achievements (student_id, achievement_name, achievement_type)
           VALUES ($1, $2, $3)
           ON CONFLICT (student_id, achievement_type) DO NOTHING
           RETURNING id`,
          [studentId, milestone.name, milestone.type]
        );

        if (insertRes.rows.length > 0) {
          // Newly awarded!
          const title = 'Achievement Milestone Unlocked! 🏆';
          const body = `${studentName} has earned the "${milestone.name}" badge!`;
          
          await notifyStudent(studentId, title, body);
          await notifyBranchStaff(tenantId, branchId, title, `${studentName} earned the "${milestone.name}" badge.`);
        }
      }
    }
  } catch (err) {
    console.error('Error awarding achievements:', err);
  }
};

/**
 * Validate Entry Check-In Parameters (Feature 5)
 */
const validateEntry = async (studentId: string, tenantId: string) => {
  // Get student with branch details and active seat allocation
  const studentRes = await query(
    `SELECT s.*, b.name as branch_name, sa.seat_id as active_seat_id, sa.shift_id as active_shift_id
     FROM students s
     JOIN branches b ON s.branch_id = b.id
     LEFT JOIN seat_allocations sa ON s.id = sa.student_id AND sa.status = 'active'
     WHERE s.id = $1 AND b.tenant_id = $2`,
    [studentId, tenantId]
  );

  if (studentRes.rows.length === 0) {
    return { valid: false, reason: 'Student not found.' };
  }

  const student = studentRes.rows[0];

  // 1. Membership Status check
  if (student.status !== 'active') {
    return { valid: false, reason: 'Student is suspended or blocked.' };
  }

  // 2. Seat Assigned check (Decoupled & Optional unless branch requires it)
  const configRes = await query(
    `SELECT require_seat_assignment FROM branch_attendance_configs WHERE branch_id = $1`,
    [student.branch_id]
  );
  const requireSeat = configRes.rows[0]?.require_seat_assignment ?? false;
  if (requireSeat && !student.active_seat_id) {
    return { valid: false, reason: 'No library seat assigned. Seat assignment is required at this branch.' };
  }

  // 3. Active Subscription check
  const subRes = await query(
    `SELECT end_date, status FROM student_subscriptions
     WHERE student_id = $1 AND status = 'active'
     ORDER BY end_date DESC LIMIT 1`,
    [studentId]
  );

  if (subRes.rows.length === 0) {
    return { valid: false, reason: 'No active membership subscription.' };
  }

  const subscription = subRes.rows[0];
  if (new Date(subscription.end_date) < new Date()) {
    return { valid: false, reason: 'Membership subscription expired.' };
  }

  return { valid: true, student };
};

/**
 * Endpoint: Student Check-In (POST /attendance/check-in)
 */
export const checkIn = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.role === 'student' ? req.user.id : req.body.studentId;
    const deviceSource = req.body.deviceSource || 'manual';
    const tenantId = req.tenantId!;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    // 1. Validate entry rules
    const validation = await validateEntry(studentId, tenantId);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: `Check-in Rejected: ${validation.reason}` });
    }

    const { student } = validation;

    // 2. Check for active check-in
    const activeSession = await query(
      `SELECT * FROM attendance_sessions 
       WHERE student_id = $1 AND check_out_time IS NULL 
       ORDER BY check_in_time DESC LIMIT 1`,
      [studentId]
    );

    if (activeSession.rows.length > 0) {
      const session = activeSession.rows[0];
      const checkInTime = new Date(session.check_in_time);
      const now = new Date();
      
      // Calculate threshold based on check-in local date (12:00 AM of the next calendar day)
      const checkoutThreshold = new Date(checkInTime);
      checkoutThreshold.setHours(24, 0, 0, 0);

      if (now >= checkoutThreshold) {
        // Stale session from a previous day! Auto check-out first.
        const durationSeconds = Math.max(0, Math.floor((checkoutThreshold.getTime() - checkInTime.getTime()) / 1000));
        let isValidSession = true;
        let validationReason = null;
        let status = 'AUTO_CHECKOUT';

        if (durationSeconds < 15 * 60) {
          isValidSession = false;
          validationReason = 'Auto checkout session under 15 minutes';
          status = 'INVALID_SESSION';
        }

        // Update database session
        await query(
          `UPDATE attendance_sessions
           SET check_out_time = $1, duration_seconds = $2, status = $3, checkout_type = 'AUTO_CHECKOUT', is_valid_session = $4, validation_reason = $5, updated_at = NOW()
           WHERE id = $6`,
          [checkoutThreshold, durationSeconds, status, isValidSession, validationReason, session.id]
        );

        // Update analytics if valid
        if (isValidSession) {
          const todayDateStr = now.toISOString().split('T')[0];
          const analyticsRes = await query(
            `SELECT * FROM attendance_analytics WHERE student_id = $1`,
            [studentId]
          );

          if (analyticsRes.rows.length > 0) {
            await query(
              `UPDATE attendance_analytics
               SET total_study_seconds = total_study_seconds + $1, updated_at = NOW()
               WHERE student_id = $2`,
              [durationSeconds, studentId]
            );
          } else {
            await query(
              `INSERT INTO attendance_analytics (student_id, current_streak, longest_streak, last_check_in, total_study_seconds)
               VALUES ($1, 0, 0, $2, $3)`,
              [studentId, todayDateStr, durationSeconds]
            );
          }
        }
        
        console.log(`[Check-in Auto-Checkout] Auto checked out stale session ${session.id} for student ${student.name}`);
      } else {
        return res.status(400).json({ success: false, message: 'Already checked in.' });
      }
    }

    // 3. Determine Shift timing validation (valid check-in records as Present/NORMAL)
    const status = 'NORMAL';
    const shiftIdToUse = student.active_shift_id || student.assigned_shift_id;
    if (shiftIdToUse) {
      const shiftRes = await query(`SELECT * FROM shifts WHERE id = $1`, [shiftIdToUse]);
      if (shiftRes.rows.length > 0) {
        const shift = shiftRes.rows[0];
        const now = new Date();
        const checkInTimeStr = now.toTimeString().split(' ')[0]; // "HH:MM:SS"

        // Validate shift timing window with a 15-minute early check-in buffer
        if (!isTimeInShiftWithBuffer(checkInTimeStr, shift.start_time, shift.end_time, 15)) {
          return res.status(400).json({ 
            success: false, 
            message: `Check-in Rejected: Current time (${checkInTimeStr}) is outside of your assigned shift "${shift.name}" (${shift.start_time} - ${shift.end_time}).` 
          });
        }
      }
    }

    // 4. Create check-in session (Seat is decoupled and optional)
    const assignedSeat = student.active_seat_id || student.assigned_seat_id || null;
    const insertRes = await query(
      `INSERT INTO attendance_sessions (student_id, branch_id, seat_id, check_in_time, status, device_source)
       VALUES ($1, $2, $3, NOW(), $4, $5)
       RETURNING *`,
      [studentId, student.branch_id, assignedSeat, status, deviceSource]
    );

    const checkInRecord = insertRes.rows[0];

    // 5. Send notifications
    await notifyStudent(studentId, 'Check-In Success 🟢', `Checked in successfully at ${new Date().toLocaleTimeString()}.`);
    await notifyBranchStaff(tenantId, student.branch_id, 'Student Checked In 🟢', `${student.name} checked in at ${assignedSeat ? 'assigned seat' : 'library hall'}`);

    // Log Activity Event
    await logActivity({
      tenantId,
      branchId: student.branch_id,
      studentId,
      eventType: 'student_checked_in',
      title: 'Student Checked In',
      description: `${student.name} checked in at ${assignedSeat ? 'assigned seat' : 'library hall'}`
    });

    // Emit live occupancy update via WebSockets
    broadcastEvent('occupancy_update', { branchId: student.branch_id });

    res.status(200).json({
      success: true,
      message: `Check-in recorded for ${student.name}.`,
      session: checkInRecord
    });
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Active attendance session already in progress. Duplicate check-in prevented.'
      });
    }
    console.error('Check-in failed:', err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

/**
 * Endpoint: Student Check-Out (POST /attendance/check-out)
 */
export const checkOut = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.role === 'student' ? req.user.id : req.body.studentId;
    const checkoutType = req.body.checkoutType || 'MANUAL';
    const tenantId = req.tenantId!;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    // 1. Get active session
    const sessionRes = await query(
      `SELECT * FROM attendance_sessions 
       WHERE student_id = $1 AND check_out_time IS NULL 
       ORDER BY check_in_time DESC LIMIT 1`,
      [studentId]
    );

    if (sessionRes.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'No active session found.' });
    }

    const session = sessionRes.rows[0];
    const checkInTime = new Date(session.check_in_time);
    const checkOutTime = new Date();
    const durationSeconds = Math.max(0, Math.floor((checkOutTime.getTime() - checkInTime.getTime()) / 1000));

    // 2. Validate minimum session duration (15 minutes)
    let isValidSession = true;
    let validationReason = null;
    let status = 'COMPLETED';

    if (durationSeconds < 15 * 60) {
      isValidSession = false;
      validationReason = 'Session duration less than 15 minutes';
      status = 'INVALID_SESSION';
    }

    // 3. Record optional extra study note beyond shift end time
    const studentRes = await query(`SELECT name, assigned_shift_id FROM students WHERE id = $1`, [studentId]);
    const student = studentRes.rows[0];

    if (isValidSession && student && student.assigned_shift_id) {
      const shiftRes = await query(`SELECT * FROM shifts WHERE id = $1`, [student.assigned_shift_id]);
      if (shiftRes.rows.length > 0) {
        const shift = shiftRes.rows[0];
        const shiftStartMin = timeToMinutes(shift.start_time);
        const shiftEndMin = timeToMinutes(shift.end_time);
        const checkOutTimeStr = checkOutTime.toTimeString().split(' ')[0];
        const checkOutMinutes = timeToMinutes(checkOutTimeStr);

        const isExtraStudy = shiftStartMin > shiftEndMin
          ? checkOutMinutes > shiftEndMin && checkOutMinutes < shiftStartMin
          : checkOutMinutes > shiftEndMin;

        if (isExtraStudy) {
          validationReason = 'Extra study past shift';
        }
      }
    }

    // 4. Update session
    const updateRes = await query(
      `UPDATE attendance_sessions 
       SET check_out_time = NOW(), duration_seconds = $1, status = $2, checkout_type = $3, is_valid_session = $4, validation_reason = $5, updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [durationSeconds, status, checkoutType, isValidSession, validationReason, session.id]
    );

    const updatedSession = updateRes.rows[0];

    // 5. Update streaks & totals in analytics (Feature 8)
    if (isValidSession) {
      const todayDateStr = formatDateLocal(checkOutTime);
      
      const analyticsRes = await query(
        `SELECT * FROM attendance_analytics WHERE student_id = $1`,
        [studentId]
      );

      if (analyticsRes.rows.length === 0) {
        await query(
          `INSERT INTO attendance_analytics (student_id, current_streak, longest_streak, last_check_in, total_study_seconds)
           VALUES ($1, 1, 1, $2, $3)`,
          [studentId, todayDateStr, durationSeconds]
        );
      } else {
        const analytics = analyticsRes.rows[0];
        let currentStreak = analytics.current_streak;
        let longestStreak = analytics.longest_streak;

        if (analytics.last_check_in) {
          const lastCheckInStr = formatDateLocal(analytics.last_check_in);
          const yesterday = new Date(checkOutTime);
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = formatDateLocal(yesterday);

          if (lastCheckInStr === yesterdayStr) {
            currentStreak += 1;
          } else if (lastCheckInStr !== todayDateStr) {
            currentStreak = 1;
          }
        } else {
          currentStreak = 1;
        }

        if (currentStreak > longestStreak) {
          longestStreak = currentStreak;
        }

        await query(
          `UPDATE attendance_analytics
           SET current_streak = $1, longest_streak = $2, last_check_in = $3, total_study_seconds = total_study_seconds + $4, updated_at = NOW()
           WHERE student_id = $5`,
          [currentStreak, longestStreak, todayDateStr, durationSeconds, studentId]
        );
      }

      // Check milestones
      await checkAndAwardAchievements(studentId, student.name, tenantId, session.branch_id);
    }

    // 6. Send notifications
    await notifyStudent(studentId, 'Check-Out Success 🔴', `Checked out successfully. Study duration: ${formatDuration(durationSeconds)}`);
    await notifyBranchStaff(tenantId, session.branch_id, 'Student Checked Out 🔴', `${student.name} checked out. Duration: ${formatDuration(durationSeconds)}`);

    // Log Activity Event
    await logActivity({
      tenantId,
      branchId: session.branch_id,
      studentId,
      eventType: 'student_checked_out',
      title: 'Student Checked Out',
      description: `${student.name} checked out. Duration: ${formatDuration(durationSeconds)}`
    });

    // Emit live occupancy update via WebSockets
    broadcastEvent('occupancy_update', { branchId: session.branch_id });

    res.status(200).json({
      success: true,
      message: `Check-out recorded for ${student.name}.`,
      session: updatedSession
    });
  } catch (err) {
    console.error('Check-out failed:', err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

/**
 * Endpoint: Retrieve Attendance History (GET /attendance/history)
 */
export const getAttendanceHistory = async (req: Request, res: Response) => {
  try {
    const isStudent = req.user?.role === 'student';
    const studentId = isStudent ? req.user?.id : (req.query.studentId as string);
    const branchId = req.query.branchId as string;
    const { startDate, endDate, status, search, source, page = '1', limit = '50' } = req.query;
    const tenantId = req.tenantId!;

    let baseSql = `
      SELECT a.*, s.name as student_name, s.student_id_card, s.email, s.mobile as mobile_phone,
             b.name as branch_name, st.seat_number, rm.name as room_name, fl.name as floor_name
      FROM attendance_sessions a
      JOIN students s ON a.student_id = s.id
      JOIN branches b ON a.branch_id = b.id
      LEFT JOIN seats st ON a.seat_id = st.id
      LEFT JOIN rooms rm ON st.room_id = rm.id
      LEFT JOIN floors fl ON rm.floor_id = fl.id
      WHERE b.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let queryIndex = 2;

    if (studentId) {
      baseSql += ` AND a.student_id = $${queryIndex}`;
      params.push(studentId);
      queryIndex++;
    } else if (branchId) {
      baseSql += ` AND a.branch_id = $${queryIndex}`;
      params.push(branchId);
      queryIndex++;
    }

    if (status && status !== 'ALL') {
      const idxRef = { index: queryIndex };
      baseSql += buildAttendanceStatusSqlFilter(status, params, idxRef);
      queryIndex = idxRef.index;
    }

    if (source && source !== 'ALL') {
      baseSql += ` AND (a.device_source ILIKE $${queryIndex} OR a.checkout_type ILIKE $${queryIndex})`;
      params.push(`%${source}%`);
      queryIndex++;
    }

    if (search) {
      baseSql += ` AND (s.name ILIKE $${queryIndex} OR s.student_id_card ILIKE $${queryIndex} OR s.email ILIKE $${queryIndex})`;
      params.push(`%${search}%`);
      queryIndex++;
    }

    if (startDate) {
      baseSql += ` AND a.check_in_time >= $${queryIndex}`;
      params.push(startDate.toString().includes('T') ? startDate : `${startDate} 00:00:00`);
      queryIndex++;
    }

    if (endDate) {
      baseSql += ` AND a.check_in_time <= $${queryIndex}`;
      params.push(endDate.toString().includes('T') ? endDate : `${endDate} 23:59:59.999`);
      queryIndex++;
    }

    const pageNum = parseInt(page as string, 10) || 1;
    const limitNum = parseInt(limit as string, 10) || 50;
    const offset = (pageNum - 1) * limitNum;

    const countRes = await query(`SELECT COUNT(*) as total FROM (${baseSql}) as t`, params);
    const total = parseInt(countRes.rows[0]?.total || '0', 10);

    baseSql += ` ORDER BY a.check_in_time DESC LIMIT ${limitNum} OFFSET ${offset}`;
    const sessions = await query(baseSql, params);
    const historyRows = sessions.rows.map((row: any) => ({
      ...row,
      attendance_status: normalizeAttendanceStatusCategory(row.status, row.is_valid_session),
    }));

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      history: historyRows
    });
  } catch (err) {
    console.error('Error fetching attendance history:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch attendance history.' });
  }
};

/**
 * Endpoint: Get Today's Active Session (GET /attendance/today)
 */
export const getTodaySession = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.role === 'student' ? req.user.id : req.query.studentId;
    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    const [sessionRes, serverClockRes] = await Promise.all([
      query(
        `SELECT * FROM attendance_sessions 
         WHERE student_id = $1 AND (check_out_time IS NULL OR check_in_time >= CURRENT_DATE)
         ORDER BY check_in_time DESC LIMIT 1`,
        [studentId]
      ),
      query(`SELECT NOW() AS server_time`),
    ]);

    const serverTime = serverClockRes.rows[0]?.server_time
      ? new Date(serverClockRes.rows[0].server_time).toISOString()
      : new Date().toISOString();

    res.status(200).json({
      success: true,
      session: sessionRes.rows[0] || null,
      serverTime,
    });
  } catch (err) {
    console.error('Error fetching today session:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve today session.' });
  }
};

/**
 * Endpoint: Get Attendance Analytics (GET /attendance/analytics)
 */
export const getAttendanceAnalytics = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.role === 'student' ? req.user.id : req.query.studentId;
    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    const effectiveDurationSql = `CASE
      WHEN check_out_time IS NOT NULL THEN COALESCE(NULLIF(duration_seconds, 0), GREATEST(0, EXTRACT(EPOCH FROM (check_out_time - check_in_time))::INTEGER))
      ELSE GREATEST(0, EXTRACT(EPOCH FROM (NOW() - check_in_time))::INTEGER)
    END`;

    // 1. Total and average study times (excluding invalid/absent sessions, counting elapsed live session time)
    const statsRes = await query(
      `SELECT 
         COALESCE(SUM(CASE WHEN check_in_time >= CURRENT_DATE THEN ${effectiveDurationSql} END), 0) as today_study_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('week', NOW()) THEN ${effectiveDurationSql} END), 0) as weekly_study_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('month', NOW()) THEN ${effectiveDurationSql} END), 0) as monthly_study_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('year', NOW()) THEN ${effectiveDurationSql} END), 0) as yearly_study_seconds,
         COALESCE(SUM(${effectiveDurationSql}), 0) as total_study_seconds,
         COALESCE(MAX(${effectiveDurationSql}), 0) as longest_session_seconds,
         COUNT(DISTINCT DATE(check_in_time)) as unique_present_days,
         COUNT(DISTINCT CASE WHEN check_in_time >= CURRENT_DATE THEN DATE(check_in_time) END) as today_days,
         COUNT(DISTINCT CASE WHEN check_in_time >= DATE_TRUNC('week', NOW()) THEN DATE(check_in_time) END) as weekly_days,
         COUNT(DISTINCT CASE WHEN check_in_time >= DATE_TRUNC('month', NOW()) THEN DATE(check_in_time) END) as monthly_days,
         COUNT(*)::int as total_check_ins
       FROM attendance_sessions
       WHERE student_id = $1 AND is_valid_session = true AND status NOT IN ('ABSENT', 'INVALID_SESSION')`,
      [studentId]
    );

    const stats = statsRes.rows[0];

    // 2. Compute streaks dynamically and self-heal the database
    const datesRes = await query(
      `SELECT DISTINCT DATE(check_in_time) as date 
       FROM attendance_sessions 
       WHERE student_id = $1 AND is_valid_session = true AND status NOT IN ('ABSENT', 'INVALID_SESSION')
       ORDER BY date DESC`,
      [studentId]
    );

    const dates = datesRes.rows.map(r => formatDateLocal(r.date));
    const todayStr = formatDateLocal(new Date());
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = formatDateLocal(yesterday);

    let currentStreak = 0;
    if (dates.length > 0) {
      const firstDate = dates[0];
      if (firstDate === todayStr || firstDate === yesterdayStr) {
        currentStreak = 1;
        const expectedDate = new Date(firstDate);
        for (let i = 1; i < dates.length; i++) {
          expectedDate.setDate(expectedDate.getDate() - 1);
          const expectedStr = formatDateLocal(expectedDate);
          if (dates[i] === expectedStr) {
            currentStreak++;
          } else {
            break;
          }
        }
      }
    }

    let longestStreak = 0;
    if (dates.length > 0) {
      let tempStreak = 1;
      let prevDate = new Date(dates[0]);
      
      for (let i = 1; i < dates.length; i++) {
        const currDate = new Date(dates[i]);
        const diffTime = prevDate.getTime() - currDate.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 1) {
          tempStreak++;
        } else if (diffDays > 1) {
          if (tempStreak > longestStreak) {
            longestStreak = tempStreak;
          }
          tempStreak = 1;
        }
        prevDate = currDate;
      }
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }
    }

    // Sync back to database
    if (dates.length > 0) {
      await query(
        `INSERT INTO attendance_analytics (student_id, current_streak, longest_streak, last_check_in)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (student_id) 
         DO UPDATE SET current_streak = EXCLUDED.current_streak, longest_streak = EXCLUDED.longest_streak, last_check_in = EXCLUDED.last_check_in, updated_at = NOW()`,
        [studentId, currentStreak, longestStreak, dates[0]]
      );
    }

    // 3. Attendance Percentage: Present days / Total weekdays since student admission
    const admissionRes = await query(`SELECT admission_date FROM students WHERE id = $1`, [studentId]);
    const presentDays = Number(stats.unique_present_days || 0);
    let attendancePercent = 0;

    if (presentDays > 0) {
      if (admissionRes.rows.length > 0 && admissionRes.rows[0].admission_date) {
        const admissionDate = new Date(admissionRes.rows[0].admission_date);
        const diffTime = Math.abs(new Date().getTime() - admissionDate.getTime());
        const totalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
        attendancePercent = Math.min(100, Math.round((presentDays / totalDays) * 100));
      } else {
        attendancePercent = 100;
      }
    }

    // Calculate average daily study hours based on actual checked-in days
    const totalSeconds = Number(stats.total_study_seconds || 0);
    const avgDailyStudyHours = presentDays > 0 ? (totalSeconds / 3600) / presentDays : 0;
    const roundedAvg = Math.round(avgDailyStudyHours * 10) / 10;

    // 4. Fetch Achievements earned
    const badgesRes = await query(
      `SELECT * FROM student_achievements WHERE student_id = $1 ORDER BY earned_at DESC`,
      [studentId]
    );

    // Productivity Comparisons (Feature 9)
    // Last Week vs This Week
    const comparisonRes = await query(
      `SELECT 
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('week', NOW()) THEN ${effectiveDurationSql} END), 0) as this_week_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('week', NOW() - INTERVAL '1 week') AND check_in_time < DATE_TRUNC('week', NOW()) THEN ${effectiveDurationSql} END), 0) as last_week_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('month', NOW()) THEN ${effectiveDurationSql} END), 0) as this_month_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('month', NOW() - INTERVAL '1 month') AND check_in_time < DATE_TRUNC('month', NOW()) THEN ${effectiveDurationSql} END), 0) as last_month_seconds
       FROM attendance_sessions
       WHERE student_id = $1 AND is_valid_session = true`,
      [studentId]
    );

    const compare = comparisonRes.rows[0] || { this_week_seconds: 0, last_week_seconds: 0, this_month_seconds: 0, last_month_seconds: 0 };
    
    const computeGrowth = (current: number, past: number) => {
      if (past === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - past) / past) * 100);
    };

    const weeklyGrowth = computeGrowth(Number(compare.this_week_seconds), Number(compare.last_week_seconds));
    const monthlyGrowth = computeGrowth(Number(compare.this_month_seconds), Number(compare.last_month_seconds));

    res.status(200).json({
      success: true,
      analytics: {
        todaySeconds: Number(stats.today_study_seconds),
        weeklySeconds: Number(stats.weekly_study_seconds),
        monthlySeconds: Number(stats.monthly_study_seconds),
        yearlySeconds: Number(stats.yearly_study_seconds),
        totalStudySeconds: totalSeconds,
        longestSessionSeconds: Number(stats.longest_session_seconds),
        currentStreak,
        longestStreak,
        totalStudyDays: presentDays,
        presentDays,
        todayDays: Number(stats.today_days || 0),
        weeklyDays: Number(stats.weekly_days || 0),
        monthlyDays: Number(stats.monthly_days || 0),
        totalCheckIns: Number(stats.total_check_ins || 0),
        attendancePercentage: attendancePercent,
        weeklyGrowth,
        monthlyGrowth,
        lastWeekSeconds: Number(compare.last_week_seconds || 0),
        lastMonthSeconds: Number(compare.last_month_seconds || 0),
        avgDailyStudyHours: roundedAvg,
        achievements: badgesRes.rows
      }
    });
  } catch (err) {
    console.error('Analytics load error:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve analytics.' });
  }
};

/**
 * Endpoint: Get Streak (GET /attendance/streak)
 */
export const getStreak = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.role === 'student' ? req.user.id : req.query.studentId;
    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    const streakRes = await query(
      `SELECT current_streak, longest_streak FROM attendance_analytics WHERE student_id = $1`,
      [studentId]
    );

    res.status(200).json({
      success: true,
      currentStreak: streakRes.rows[0]?.current_streak || 0,
      longestStreak: streakRes.rows[0]?.longest_streak || 0
    });
  } catch (err) {
    console.error('Failed to load streak:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve streak details.' });
  }
};

/**
 * Endpoint: Get Heatmap (GET /attendance/heatmap)
 */
export const getHeatmap = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.role === 'student' ? req.user.id : req.query.studentId;
    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    const rawYear = typeof req.query.year === 'string' ? req.query.year.trim() : 'Current';
    const isSpecificYear = /^\d{4}$/.test(rawYear);
    const targetYearNum = isSpecificYear ? parseInt(rawYear, 10) : null;
    const timeZone = resolveSafeTimeZone(req.query.tz);

    const effectiveDurationSql = `CASE
      WHEN a.check_out_time IS NOT NULL THEN COALESCE(NULLIF(a.duration_seconds, 0), GREATEST(0, EXTRACT(EPOCH FROM (a.check_out_time - a.check_in_time))::INTEGER))
      ELSE GREATEST(0, EXTRACT(EPOCH FROM (NOW() - a.check_in_time))::INTEGER)
    END`;

    const localDayExpr = `(a.check_in_time AT TIME ZONE $2)::date`;

    let filterSql = `a.student_id = $1 AND a.is_valid_session = true AND COALESCE(a.status, 'NORMAL') NOT IN ('ABSENT', 'INVALID_SESSION')`;
    const params: any[] = [studentId, timeZone];

    if (isSpecificYear && targetYearNum !== null) {
      filterSql += ` AND EXTRACT(YEAR FROM ${localDayExpr}) = $3`;
      params.push(targetYearNum);
    } else {
      filterSql += ` AND a.check_in_time >= NOW() - INTERVAL '365 days'`;
    }

    const result = await query(
      `SELECT TO_CHAR(${localDayExpr}, 'YYYY-MM-DD') as date,
              COALESCE(SUM(${effectiveDurationSql}), 0)::int as total_seconds,
              MIN(a.check_in_time) as first_check_in,
              MAX(a.check_out_time) as last_check_out,
              BOOL_OR(a.check_out_time IS NULL) as is_active_session,
              COUNT(*)::int as session_count,
              COALESCE(MAX(se.seat_number), MAX(assigned_se.seat_number)) as seat_number,
              MAX(a.status) as attendance_status
       FROM attendance_sessions a
       LEFT JOIN students st ON a.student_id = st.id
       LEFT JOIN seats se ON a.seat_id = se.id
       LEFT JOIN seats assigned_se ON st.assigned_seat_id = assigned_se.id
       WHERE ${filterSql}
       GROUP BY ${localDayExpr}
       ORDER BY ${localDayExpr} ASC`,
      params
    );

    // Fetch distinct historical years containing valid attendance for this student
    const yearsRes = await query(
      `SELECT DISTINCT EXTRACT(YEAR FROM (check_in_time AT TIME ZONE $2))::int as year
       FROM attendance_sessions
       WHERE student_id = $1 AND is_valid_session = true AND COALESCE(status, 'NORMAL') NOT IN ('ABSENT', 'INVALID_SESSION')
       ORDER BY year DESC`,
      [studentId, timeZone]
    );
    const availableYears: number[] = yearsRes.rows.map((r: any) => Number(r.year)).filter((y: number) => !isNaN(y));

    // Fetch previous period summary for accurate year-over-year comparison (null if no prior data)
    let prevFilterSql = `a.student_id = $1 AND a.is_valid_session = true AND COALESCE(a.status, 'NORMAL') NOT IN ('ABSENT', 'INVALID_SESSION')`;
    const prevParams: any[] = [studentId, timeZone];
    if (isSpecificYear && targetYearNum !== null) {
      prevFilterSql += ` AND EXTRACT(YEAR FROM ${localDayExpr}) = $3`;
      prevParams.push(targetYearNum - 1);
    } else {
      prevFilterSql += ` AND a.check_in_time >= NOW() - INTERVAL '730 days' AND a.check_in_time < NOW() - INTERVAL '365 days'`;
    }

    const prevRes = await query(
      `SELECT COUNT(DISTINCT ${localDayExpr})::int as prev_days,
              COALESCE(SUM(${effectiveDurationSql}), 0)::int as prev_seconds
       FROM attendance_sessions a
       WHERE ${prevFilterSql}`,
      prevParams
    );

    const prevDays = Number(prevRes.rows[0]?.prev_days || 0);
    const prevSeconds = Number(prevRes.rows[0]?.prev_seconds || 0);

    // Calculate summary stats for the selected period
    const rows = result.rows.map((r: any) => ({
      ...r,
      date: formatDateLocal(r.date, timeZone),
    }));
    const totalStudyDays = rows.length;
    const totalStudySeconds = rows.reduce((sum: number, r: any) => sum + Number(r.total_seconds || 0), 0);

    // Longest streak within the selected range
    const sortedDates = rows
      .map((r: any) => r.date)
      .filter(Boolean)
      .sort();

    let longestStreakInRange = 0;
    if (sortedDates.length > 0) {
      let run = 1;
      longestStreakInRange = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const prevD = new Date(`${sortedDates[i - 1]}T00:00:00`);
        const currD = new Date(`${sortedDates[i]}T00:00:00`);
        const diffDays = Math.round((currD.getTime() - prevD.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          run++;
          if (run > longestStreakInRange) longestStreakInRange = run;
        } else if (diffDays > 1) {
          run = 1;
        }
      }
    }

    // Current active streak (across overall valid attendance ending today/yesterday in client timezone)
    const nowDate = new Date();
    const todayStr = formatDateLocal(nowDate, timeZone);
    const yesterdayAnchor = new Date(`${todayStr}T00:00:00`);
    yesterdayAnchor.setDate(yesterdayAnchor.getDate() - 1);
    const yesterdayStr = formatDateLocal(yesterdayAnchor);

    let currentStreak = 0;
    const currentYearNum = parseInt(todayStr.slice(0, 4), 10);
    if (!isSpecificYear || targetYearNum === currentYearNum) {
      const descDates = [...sortedDates].reverse();
      if (descDates.length > 0 && (descDates[0] === todayStr || descDates[0] === yesterdayStr)) {
        currentStreak = 1;
        const expected = new Date(`${descDates[0]}T00:00:00`);
        for (let i = 1; i < descDates.length; i++) {
          expected.setDate(expected.getDate() - 1);
          if (descDates[i] === formatDateLocal(expected)) {
            currentStreak++;
          } else {
            break;
          }
        }
      }
    }

    const daysDeltaPct = prevDays > 0 ? Math.round(((totalStudyDays - prevDays) / prevDays) * 100) : null;
    const hoursDeltaPct = prevSeconds > 0 ? Math.round(((totalStudySeconds - prevSeconds) / prevSeconds) * 100) : null;

    res.status(200).json({
      success: true,
      heatmap: rows,
      availableYears,
      summary: {
        totalStudyDays,
        totalStudySeconds,
        currentStreak,
        longestStreak: longestStreakInRange,
        daysDeltaPct,
        hoursDeltaPct,
      }
    });
  } catch (err) {
    console.error('Failed to load heatmap:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve heatmap.' });
  }
};

/**
 * Endpoint: Get Occupancy (GET /attendance/occupancy)
 */
export const getOccupancy = async (req: Request, res: Response) => {
  try {
    const branchId = req.query.branchId || req.user?.branchId;
    if (!branchId) {
      return res.status(400).json({ success: false, message: 'Branch ID is required.' });
    }

    // 1. Get branch-level occupancy
    const totalSeatsRes = await query(
      `SELECT COUNT(*) as count FROM seats s
       JOIN rooms r ON s.room_id = r.id
       JOIN floors f ON r.floor_id = f.id
       WHERE f.branch_id = $1`,
      [branchId]
    );
    const occupiedSeatsRes = await query(
      `SELECT COUNT(DISTINCT seat_id) as count 
       FROM attendance_sessions 
       WHERE branch_id = $1 AND check_out_time IS NULL`,
      [branchId]
    );

    const totalSeats = Number(totalSeatsRes.rows[0].count);
    const occupiedSeats = Number(occupiedSeatsRes.rows[0].count);
    const availableSeats = Math.max(0, totalSeats - occupiedSeats);
    const occupancyPercent = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;

    // 2. Get floor-wise metrics (Feature 6)
    const floorSeatsRes = await query(
      `SELECT f.id, f.name, COUNT(s.id) as total_seats,
         (SELECT COUNT(DISTINCT a.seat_id) FROM attendance_sessions a 
          JOIN seats st ON a.seat_id = st.id
          JOIN rooms rm ON st.room_id = rm.id
          WHERE rm.floor_id = f.id AND a.check_out_time IS NULL) as occupied_seats
       FROM floors f
       LEFT JOIN rooms r ON r.floor_id = f.id
       LEFT JOIN seats s ON s.room_id = r.id
       WHERE f.branch_id = $1
       GROUP BY f.id, f.name
       ORDER BY f.level ASC`,
      [branchId]
    );

    // 3. Get room-wise metrics (Feature 7)
    const roomSeatsRes = await query(
      `SELECT r.id, r.name, COUNT(s.id) as total_seats,
         (SELECT COUNT(DISTINCT a.seat_id) FROM attendance_sessions a 
          JOIN seats st ON a.seat_id = st.id
          WHERE st.room_id = r.id AND a.check_out_time IS NULL) as occupied_seats
       FROM rooms r
       LEFT JOIN seats s ON s.room_id = r.id
       JOIN floors f ON r.floor_id = f.id
       WHERE f.branch_id = $1
       GROUP BY r.id, r.name`,
      [branchId]
    );

    res.status(200).json({
      success: true,
      occupancy: {
        totalSeats,
        occupiedSeats,
        availableSeats,
        occupancyPercent,
        floors: floorSeatsRes.rows.map(r => ({
          id: r.id,
          name: r.name,
          totalSeats: Number(r.total_seats),
          occupiedSeats: Number(r.occupied_seats)
        })),
        rooms: roomSeatsRes.rows.map(r => ({
          id: r.id,
          name: r.name,
          totalSeats: Number(r.total_seats),
          occupiedSeats: Number(r.occupied_seats)
        }))
      }
    });
  } catch (err) {
    console.error('Failed to load occupancy stats:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve occupancy metrics.' });
  }
};

/**
 * Endpoint: Get QR Code Data (GET /student/qr-card)
 */
export const getStudentQRCard = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const studentRes = await query(
      `SELECT s.*, b.tenant_id FROM students s
       JOIN branches b ON s.branch_id = b.id
       WHERE s.id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const student = studentRes.rows[0];
    const timestamp = Date.now();
    const expiry = timestamp + 30 * 1000; // 30 seconds rotation

    // Generate dynamic encrypted token
    const token = jwt.sign(
      {
        studentId: student.id,
        branchId: student.branch_id,
        status: student.status,
        timestamp
      },
      JWT_SECRET,
      { expiresIn: '30s' }
    );

    res.status(200).json({
      success: true,
      qrData: JSON.stringify({
        studentId: student.id,
        branchId: student.branch_id,
        status: student.status,
        token
      }),
      token_created_at: new Date(timestamp).toISOString(),
      token_expiry_at: new Date(expiry).toISOString()
    });
  } catch (err) {
    console.error('QR code generation error:', err);
    res.status(500).json({ success: false, message: 'Failed to generate QR card.' });
  }
};

/**
 * Endpoint: QR Scanning Flow (POST /attendance/scan)
 */
export const scanQR = async (req: Request, res: Response) => {
  try {
    const { qrToken, studentIdCard } = req.body;
    const tenantId = req.tenantId!;

    let studentId = '';
    let branchId = '';
    let deviceSource = 'qr_code';

    if (qrToken) {
      // 1. Detect Gate QR (Branch Entry or Exit QR scanned by student device)
      let isGateQR = false;
      try {
        if (typeof qrToken === 'string') {
          const trimmed = qrToken.trim();
          if (trimmed.startsWith('GATE_QR:') || trimmed.includes('GATE_QR') || trimmed.includes('"purpose"') || trimmed.includes('branchId')) {
            isGateQR = true;
          } else if (trimmed.startsWith('{')) {
            const parsed = JSON.parse(trimmed);
            if (parsed.type === 'GATE_QR' || parsed.purpose || parsed.branchId || parsed.mode || parsed.token) {
              isGateQR = true;
            }
          }
        }
      } catch (e) {}

      if (isGateQR) {
        req.body.qrData = qrToken;
        return verifyGateQR(req, res);
      }

      if (qrToken.startsWith('STUDENT:')) {
        const parts = qrToken.split(':');
        const sId = parts[1];
        
        const studentRes = await query(
          `SELECT s.id, s.branch_id 
           FROM students s
           JOIN branches b ON s.branch_id = b.id
           WHERE s.id = $1 AND b.tenant_id = $2`,
          [sId, tenantId]
        );

        if (studentRes.rows.length === 0) {
          return res.status(404).json({ success: false, message: 'Student ID not found.' });
        }

        studentId = studentRes.rows[0].id;
        branchId = studentRes.rows[0].branch_id;
        deviceSource = 'qr_code_static';
      } else {
        // 1. Verify dynamic signed token
        let payload: any;
        try {
          const decoded = typeof qrToken === 'string' ? JSON.parse(qrToken) : qrToken;
          if (decoded && decoded.token) {
            try {
              payload = jwt.verify(decoded.token, JWT_SECRET);
            } catch (jwtErr) {
              // If it has token and branchId/purpose, it was a gate QR
              if (decoded.branchId || decoded.purpose || decoded.type === 'GATE_QR') {
                req.body.qrData = qrToken;
                return verifyGateQR(req, res);
              }
              throw jwtErr;
            }
          } else {
            req.body.qrData = qrToken;
            return verifyGateQR(req, res);
          }
        } catch (err) {
          // As a fallback, check if it's a gate QR before rejecting
          try {
            req.body.qrData = qrToken;
            return await verifyGateQR(req, res);
          } catch (gateErr) {
            return res.status(400).json({ success: false, message: 'Invalid or Expired QR code token. Access Denied.' });
          }
        }

        studentId = payload.studentId;
        branchId = payload.branchId;
      }
    } else if (studentIdCard) {
      // Manual entry / barcode scanner fallback
      const studentRes = await query(
        `SELECT s.id, s.branch_id 
         FROM students s
         JOIN branches b ON s.branch_id = b.id
         WHERE s.student_id_card = $1 AND b.tenant_id = $2`,
        [studentIdCard, tenantId]
      );

      if (studentRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: `Student Card ID '${studentIdCard}' not found.` });
      }

      studentId = studentRes.rows[0].id;
      branchId = studentRes.rows[0].branch_id;
      deviceSource = 'manual';
    } else {
      return res.status(400).json({ success: false, message: 'QR token or Student Card ID is required.' });
    }

    // 2. Resolve Active session to route to checkIn or checkOut
    const activeRes = await query(
      `SELECT id FROM attendance_sessions 
       WHERE student_id = $1 AND check_out_time IS NULL 
       ORDER BY check_in_time DESC LIMIT 1`,
      [studentId]
    );

    // Bind parameter context to delegate
    req.body.studentId = studentId;
    req.body.deviceSource = deviceSource;

    if (activeRes.rows.length > 0) {
      req.body.checkoutType = qrToken ? 'QR_SCAN' : 'MANUAL';
      return checkOut(req, res);
    } else {
      return checkIn(req, res);
    }
  } catch (err) {
    console.error('QR Scan handler error:', err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

const queryAttendanceReportRows = async (filters: Record<string, any>, tenantId: string) => {
  const { branchId, floorId, roomId, seatId, shiftId, studentId, startDate, endDate, status, search, source } = filters;

  const params: any[] = [tenantId];
  let queryIndex = 2;
  let filterSql = '';

  if (branchId) {
    filterSql += ` AND s.branch_id = $${queryIndex}`;
    params.push(branchId);
    queryIndex++;
  }

  if (floorId) {
    filterSql += ` AND rm.floor_id = $${queryIndex}`;
    params.push(floorId);
    queryIndex++;
  }

  if (roomId) {
    filterSql += ` AND st.room_id = $${queryIndex}`;
    params.push(roomId);
    queryIndex++;
  }

  if (seatId) {
    filterSql += ` AND a.seat_id = $${queryIndex}`;
    params.push(seatId);
    queryIndex++;
  }

  if (studentId) {
    filterSql += ` AND a.student_id = $${queryIndex}`;
    params.push(studentId);
    queryIndex++;
  }

  if (shiftId) {
    filterSql += ` AND s.assigned_shift_id = $${queryIndex}`;
    params.push(shiftId);
    queryIndex++;
  }

  if (source && source !== 'ALL') {
    filterSql += ` AND (a.device_source ILIKE $${queryIndex} OR a.checkout_type ILIKE $${queryIndex})`;
    params.push(`%${source}%`);
    queryIndex++;
  }

  if (search) {
    filterSql += ` AND (s.name ILIKE $${queryIndex} OR s.student_id_card ILIKE $${queryIndex} OR s.email ILIKE $${queryIndex})`;
    params.push(`%${search}%`);
    queryIndex++;
  }

  if (startDate) {
    filterSql += ` AND a.check_in_time >= $${queryIndex}`;
    params.push(startDate.toString().includes('T') ? startDate : `${startDate} 00:00:00`);
    queryIndex++;
  }

  if (endDate) {
    filterSql += ` AND a.check_in_time <= $${queryIndex}`;
    params.push(endDate.toString().includes('T') ? endDate : `${endDate} 23:59:59.999`);
    queryIndex++;
  }

  if (status && status !== 'ALL') {
    const idxRef = { index: queryIndex };
    filterSql += buildAttendanceStatusSqlFilter(status, params, idxRef);
    queryIndex = idxRef.index;
  }

  const sessions = await query(
    `SELECT a.*, s.name as student_name, s.student_id_card, b.name as branch_name, st.seat_number, sh.name as shift_name
     FROM attendance_sessions a
     JOIN students s ON a.student_id = s.id
     JOIN branches b ON s.branch_id = b.id
     LEFT JOIN seats st ON a.seat_id = st.id
     LEFT JOIN rooms rm ON st.room_id = rm.id
     LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
     WHERE b.tenant_id = $1 ${filterSql}
     ORDER BY a.check_in_time DESC`,
    params
  );

  return sessions.rows.map((row: any) => ({
    ...row,
    attendance_status: normalizeAttendanceStatusCategory(row.status, row.is_valid_session),
  }));
};

/**
 * Endpoint: Retrieve Filters Reports (GET /attendance/reports)
 */
export const getAttendanceReports = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId!;
    const reports = await queryAttendanceReportRows(req.query, tenantId);

    res.status(200).json({
      success: true,
      reports
    });
  } catch (err) {
    console.error('Reports fetch failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve reports.' });
  }
};

/**
 * Endpoint: Export CSV Report (GET /attendance/export)
 */
export const exportAttendanceReports = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId!;
    const rows = await queryAttendanceReportRows(req.query, tenantId);

    // Generate CSV contents with Present/Absent normalized attendance category
    let csv = 'Student ID Card,Student Name,Branch,Seat Number,Shift,Check-In,Check-Out,Duration,Status,Checkout Type,Is Valid,Reason\r\n';
    
    for (const r of rows) {
      const checkInStr = r.check_in_time ? new Date(r.check_in_time).toLocaleString() : '';
      const checkOutStr = r.check_out_time ? new Date(r.check_out_time).toLocaleString() : '';
      const durStr = formatDuration(r.duration_seconds || 0);
      const attendanceStatus = normalizeAttendanceStatusCategory(r.status, r.is_valid_session);
      csv += `"${r.student_id_card}","${r.student_name}","${r.branch_name}","${r.seat_number || ''}","${r.shift_name || ''}","${checkInStr}","${checkOutStr}","${durStr}","${attendanceStatus}","${r.checkout_type || ''}","${attendanceStatus === 'PRESENT' ? 'YES' : 'NO'}","${r.validation_reason || ''}"\r\n`;
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=attendance-report.csv');
    res.status(200).send(csv);
  } catch (err) {
    console.error('CSV Export failed:', err);
    res.status(500).json({ success: false, message: 'Failed to generate report export.' });
  }
};

/**
 * Endpoint: Top Students Leaderboard (GET /attendance/top-students)
 */
export const getTopStudents = async (req: Request, res: Response) => {
  try {
    const branchId = req.query.branchId || req.user?.branchId;
    const { floorId, limit } = req.query;
    const tenantId = req.tenantId!;

    const params: any[] = [tenantId];
    let queryIndex = 2;
    let filterSql = '';

    if (branchId) {
      filterSql += ` AND s.branch_id = $${queryIndex}`;
      params.push(branchId);
      queryIndex++;
    }

    if (floorId) {
      filterSql += ` AND rm.floor_id = $${queryIndex}`;
      params.push(floorId);
      queryIndex++;
    }

    const sqlLimit = limit ? parseInt(limit as string, 10) : 10;

    // 1. Top students by total study hours
    const topHours = await query(
      `SELECT s.id, s.name, s.student_id_card, b.name as branch_name, 
         COALESCE(SUM(a.duration_seconds), 0) as total_seconds
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       LEFT JOIN attendance_sessions a ON s.id = a.student_id AND a.is_valid_session = true
       LEFT JOIN seats st ON a.seat_id = st.id
       LEFT JOIN rooms rm ON st.room_id = rm.id
       WHERE b.tenant_id = $1 ${filterSql}
       GROUP BY s.id, s.name, s.student_id_card, b.name
       ORDER BY total_seconds DESC
       LIMIT ${sqlLimit}`,
      params
    );

    // 2. Top students by streak
    const topStreaks = await query(
      `SELECT s.id, s.name, s.student_id_card, b.name as branch_name, 
         COALESCE(an.longest_streak, 0) as streak
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       LEFT JOIN attendance_analytics an ON s.id = an.student_id
       WHERE b.tenant_id = $1 ${branchId ? ` AND s.branch_id = $2` : ''}
       ORDER BY streak DESC
       LIMIT ${sqlLimit}`,
      branchId ? [tenantId, branchId] : [tenantId]
    );

    res.status(200).json({
      success: true,
      topHours: topHours.rows.map(r => ({
        ...r,
        totalSeconds: Number(r.total_seconds)
      })),
      topStreaks: topStreaks.rows
    });
  } catch (err) {
    console.error('Top students fetch failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve leaderboard.' });
  }
};

const resolveValidUserId = async (id?: string): Promise<string | null> => {
  if (!id) return null;
  try {
    const res = await query(`SELECT id FROM users WHERE id = $1`, [id]);
    return res.rows.length > 0 ? id : null;
  } catch {
    return null;
  }
};

/**
 * GET /api/v1/attendance/config/:branchId
 */
export const getAttendanceConfig = async (req: Request, res: Response) => {
  try {
    const { branchId } = req.params;
    let configRes = await query(
      `SELECT * FROM branch_attendance_configs WHERE branch_id = $1`,
      [branchId]
    );

    if (configRes.rows.length === 0) {
      configRes = await query(
        `INSERT INTO branch_attendance_configs (branch_id, attendance_mode, static_validity_hours, dynamic_rotation_seconds, dynamic_grace_seconds, auto_checkout_time, require_seat_assignment, allow_manual_checkout)
         VALUES ($1, 'STATIC', 24, 30, 10, '23:59:59', false, true)
         RETURNING *`,
        [branchId]
      );
    }

    res.status(200).json({
      success: true,
      config: configRes.rows[0]
    });
  } catch (err) {
    console.error('Failed to get attendance config:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve attendance settings.' });
  }
};

/**
 * PUT /api/v1/attendance/config/:branchId
 */
export const updateAttendanceConfig = async (req: Request, res: Response) => {
  try {
    const { branchId } = req.params;
    const {
      attendanceMode,
      staticValidityHours,
      dynamicRotationSeconds,
      dynamicGraceSeconds,
      autoCheckoutTime,
      requireSeatAssignment,
      allowManualCheckout
    } = req.body;

    const tenantId = req.tenantId!;
    const userId = await resolveValidUserId(req.user?.id);

    // Ensure record exists
    let existing = await query(`SELECT id FROM branch_attendance_configs WHERE branch_id = $1`, [branchId]);
    if (existing.rows.length === 0) {
      await query(
        `INSERT INTO branch_attendance_configs (branch_id, attendance_mode, static_validity_hours, dynamic_rotation_seconds, dynamic_grace_seconds, auto_checkout_time, require_seat_assignment, allow_manual_checkout)
         VALUES ($1, 'STATIC', 24, 30, 10, '23:59:59', false, true)`,
        [branchId]
      );
    }

    const updateRes = await query(
      `UPDATE branch_attendance_configs
       SET attendance_mode = COALESCE($2, attendance_mode),
           static_validity_hours = COALESCE($3, static_validity_hours),
           dynamic_rotation_seconds = COALESCE($4, dynamic_rotation_seconds),
           dynamic_grace_seconds = COALESCE($5, dynamic_grace_seconds),
           auto_checkout_time = COALESCE($6, auto_checkout_time),
           require_seat_assignment = COALESCE($7, require_seat_assignment),
           allow_manual_checkout = COALESCE($8, allow_manual_checkout),
           updated_at = NOW()
       WHERE branch_id = $1
       RETURNING *`,
      [
        branchId,
        attendanceMode,
        staticValidityHours,
        dynamicRotationSeconds,
        dynamicGraceSeconds,
        autoCheckoutTime,
        requireSeatAssignment,
        allowManualCheckout
      ]
    );

    // Audit log
    await query(
      `INSERT INTO attendance_audit_logs (tenant_id, branch_id, performed_by, action, target_type, target_id, details)
       VALUES ($1, $2, $3, 'UPDATE_CONFIG', 'CONFIG', $4, $5)`,
      [tenantId, branchId, userId, branchId, JSON.stringify(req.body)]
    );

    broadcastEvent('attendance_config_updated', { branchId });

    res.status(200).json({
      success: true,
      message: 'Attendance configuration updated successfully.',
      config: updateRes.rows[0]
    });
  } catch (err) {
    console.error('Failed to update attendance config:', err);
    res.status(500).json({ success: false, message: 'Failed to update attendance configuration.' });
  }
};

/**
 * GET /api/v1/attendance/qr/active/:branchId
 * Returns active Entry & Exit QR codes. If either is missing, generates default active static QR codes.
 */
export const getActiveQRs = async (req: Request, res: Response) => {
  try {
    const { branchId } = req.params;
    const userId = await resolveValidUserId(req.user?.id);

    // Get branch config
    let configRes = await query(
      `SELECT * FROM branch_attendance_configs WHERE branch_id = $1`,
      [branchId]
    );
    const config = configRes.rows[0] || { static_validity_hours: 24 };
    const validityHours = config.static_validity_hours || 24;

    // Fetch active static QRs
    const qrsRes = await query(
      `SELECT * FROM branch_qr_codes
       WHERE branch_id = $1 AND qr_type = 'STATIC' AND status = 'ACTIVE'
       ORDER BY created_at DESC`,
      [branchId]
    );

    let entryQR = qrsRes.rows.find(q => q.purpose === 'ENTRY');
    let exitQR = qrsRes.rows.find(q => q.purpose === 'EXIT');

    // Check if entry QR is expired
    if (entryQR && entryQR.valid_until && new Date(entryQR.valid_until) < new Date()) {
      await query(`UPDATE branch_qr_codes SET status = 'EXPIRED' WHERE id = $1`, [entryQR.id]);
      entryQR = undefined;
    }

    // Check if exit QR is expired
    if (exitQR && exitQR.valid_until && new Date(exitQR.valid_until) < new Date()) {
      await query(`UPDATE branch_qr_codes SET status = 'EXPIRED' WHERE id = $1`, [exitQR.id]);
      exitQR = undefined;
    }

    // Auto-generate if missing
    if (!entryQR) {
      const { token, tokenHash, tokenPreview } = generateSecureToken(32);
      const validUntil = new Date(Date.now() + validityHours * 3600 * 1000);
      const insRes = await query(
        `INSERT INTO branch_qr_codes (branch_id, qr_type, purpose, token_hash, token_preview, raw_token, status, valid_from, valid_until, created_by)
         VALUES ($1, 'STATIC', 'ENTRY', $2, $3, $4, 'ACTIVE', NOW(), $5, $6)
         RETURNING *`,
        [branchId, tokenHash, tokenPreview, token, validUntil, userId]
      );
      entryQR = insRes.rows[0];
    }

    if (!exitQR) {
      const { token, tokenHash, tokenPreview } = generateSecureToken(32);
      const validUntil = new Date(Date.now() + validityHours * 3600 * 1000);
      const insRes = await query(
        `INSERT INTO branch_qr_codes (branch_id, qr_type, purpose, token_hash, token_preview, raw_token, status, valid_from, valid_until, created_by)
         VALUES ($1, 'STATIC', 'EXIT', $2, $3, $4, 'ACTIVE', NOW(), $5, $6)
         RETURNING *`,
        [branchId, tokenHash, tokenPreview, token, validUntil, userId]
      );
      exitQR = insRes.rows[0];
    }

    // Generate visual QR images
    const entryPayload = JSON.stringify({
      type: 'GATE_QR',
      mode: 'STATIC',
      branchId,
      purpose: 'ENTRY',
      token: entryQR.raw_token,
      validUntil: entryQR.valid_until
    });

    const exitPayload = JSON.stringify({
      type: 'GATE_QR',
      mode: 'STATIC',
      branchId,
      purpose: 'EXIT',
      token: exitQR.raw_token,
      validUntil: exitQR.valid_until
    });

    const [entryDataUrl, entrySvg, exitDataUrl, exitSvg] = await Promise.all([
      generateQRDataURL(entryPayload),
      generateQRSVG(entryPayload),
      generateQRDataURL(exitPayload),
      generateQRSVG(exitPayload)
    ]);

    const sanitizeQR = (qr: any) => {
      if (!qr) return qr;
      const { raw_token, ...safeQR } = qr;
      return safeQR;
    };

    res.status(200).json({
      success: true,
      entry: {
        ...sanitizeQR(entryQR),
        payload: entryPayload,
        dataUrl: entryDataUrl,
        svg: entrySvg
      },
      exit: {
        ...sanitizeQR(exitQR),
        payload: exitPayload,
        dataUrl: exitDataUrl,
        svg: exitSvg
      }
    });
  } catch (err) {
    console.error('Failed to get active QRs:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve active QR passes.' });
  }
};

/**
 * POST /api/v1/attendance/qr/generate
 */
export const generateQR = async (req: Request, res: Response) => {
  try {
    const { branchId, purpose, qrType, validityHours, customExpiry } = req.body;
    const userId = await resolveValidUserId(req.user?.id);
    const tenantId = req.tenantId!;

    if (!branchId || !purpose) {
      return res.status(400).json({ success: false, message: 'branchId and purpose (ENTRY/EXIT) are required.' });
    }

    // Revoke previous active QR for this branch & purpose
    await query(
      `UPDATE branch_qr_codes
       SET status = 'REVOKED', revoked_by = $2, revoked_at = NOW()
       WHERE branch_id = $1 AND purpose = $3 AND status = 'ACTIVE'`,
      [branchId, userId, purpose]
    );

    // Compute validity
    let validUntil: Date | null = null;
    if (customExpiry) {
      validUntil = new Date(customExpiry);
    } else if (validityHours) {
      validUntil = new Date(Date.now() + Number(validityHours) * 3600 * 1000);
    } else {
      validUntil = new Date(Date.now() + 24 * 3600 * 1000); // 24h default
    }

    const { token, tokenHash, tokenPreview } = generateSecureToken(32);

    const insertRes = await query(
      `INSERT INTO branch_qr_codes (branch_id, qr_type, purpose, token_hash, token_preview, raw_token, status, valid_from, valid_until, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', NOW(), $7, $8)
       RETURNING *`,
      [branchId, qrType || 'STATIC', purpose, tokenHash, tokenPreview, token, validUntil, userId]
    );

    const newQR = insertRes.rows[0];

    // Audit log
    await query(
      `INSERT INTO attendance_audit_logs (tenant_id, branch_id, performed_by, action, target_type, target_id, details)
       VALUES ($1, $2, $3, 'GENERATE_QR', 'QR_CODE', $4, $5)`,
      [tenantId, branchId, userId, newQR.id, JSON.stringify({ purpose, qrType, validUntil })]
    );

    const payload = JSON.stringify({
      type: 'GATE_QR',
      mode: qrType || 'STATIC',
      branchId,
      purpose,
      token,
      validUntil
    });

    const [dataUrl, svg] = await Promise.all([
      generateQRDataURL(payload),
      generateQRSVG(payload)
    ]);

    broadcastEvent('qr_regenerated', { branchId, purpose });

    const { raw_token: _unused, ...safeNewQR } = newQR;
    res.status(200).json({
      success: true,
      message: `${purpose} QR code generated successfully.`,
      qr: {
        ...safeNewQR,
        payload,
        dataUrl,
        svg
      }
    });
  } catch (err) {
    console.error('Failed to generate QR:', err);
    res.status(500).json({ success: false, message: 'Failed to generate QR code.' });
  }
};

/**
 * POST /api/v1/attendance/qr/revoke
 */
export const revokeQR = async (req: Request, res: Response) => {
  try {
    const { qrId, branchId } = req.body;
    const userId = await resolveValidUserId(req.user?.id);
    const tenantId = req.tenantId!;

    const updateRes = await query(
      `UPDATE branch_qr_codes
       SET status = 'REVOKED', revoked_by = $2, revoked_at = NOW()
       WHERE id = $1 AND branch_id = $3
       RETURNING *`,
      [qrId, userId, branchId]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'QR code not found.' });
    }

    await query(
      `INSERT INTO attendance_audit_logs (tenant_id, branch_id, performed_by, action, target_type, target_id, details)
       VALUES ($1, $2, $3, 'REVOKE_QR', 'QR_CODE', $4, $5)`,
      [tenantId, branchId, userId, qrId, JSON.stringify({ revokedAt: new Date() })]
    );

    broadcastEvent('qr_revoked', { branchId, qrId });

    res.status(200).json({
      success: true,
      message: 'QR code revoked successfully.',
      qr: updateRes.rows[0]
    });
  } catch (err) {
    console.error('Failed to revoke QR:', err);
    res.status(500).json({ success: false, message: 'Failed to revoke QR code.' });
  }
};

/**
 * GET /api/v1/attendance/qr/dynamic/:branchId
 * Polled by entrance screen / tablet display kiosk to display rotating Dynamic QR.
 */
export const getLiveDynamicQR = async (req: Request, res: Response) => {
  try {
    const { branchId } = req.params;
    const purpose = (req.query.purpose as string) || 'ENTRY';

    // 1. Fetch branch config
    let configRes = await query(
      `SELECT * FROM branch_attendance_configs WHERE branch_id = $1`,
      [branchId]
    );
    const config = configRes.rows[0] || {
      dynamic_rotation_seconds: 30,
      dynamic_grace_seconds: 10
    };

    const rotationSeconds = config.dynamic_rotation_seconds || 30;
    const graceSeconds = config.dynamic_grace_seconds || 10;
    const now = new Date();

    // 2. Check if currently active dynamic QR is still valid
    const activeRes = await query(
      `SELECT * FROM branch_qr_codes
       WHERE branch_id = $1 AND qr_type = 'DYNAMIC' AND purpose = $2 AND status = 'ACTIVE' AND valid_until > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [branchId, purpose]
    );

    let activeQR = activeRes.rows[0];

    // If no active valid dynamic QR, generate fresh one and expire old ones
    if (!activeQR) {
      // Mark old ones beyond grace period as EXPIRED
      await query(
        `UPDATE branch_qr_codes
         SET status = 'EXPIRED'
         WHERE branch_id = $1 AND qr_type = 'DYNAMIC' AND purpose = $2 AND status = 'ACTIVE'
           AND valid_until + (grace_period_seconds || ' seconds')::interval < NOW()`,
        [branchId, purpose]
      );

      const { token, tokenHash, tokenPreview } = generateSecureToken(24);
      const validUntil = new Date(now.getTime() + rotationSeconds * 1000);

      const insertRes = await query(
        `INSERT INTO branch_qr_codes (
           branch_id, qr_type, purpose, token_hash, token_preview, raw_token,
           status, valid_from, valid_until, rotation_interval_seconds, grace_period_seconds
         ) VALUES ($1, 'DYNAMIC', $2, $3, $4, $5, 'ACTIVE', NOW(), $6, $7, $8)
         RETURNING *`,
        [branchId, purpose, tokenHash, tokenPreview, token, validUntil, rotationSeconds, graceSeconds]
      );
      activeQR = insertRes.rows[0];
    }

    const validUntilDate = new Date(activeQR.valid_until);
    const remainingSeconds = Math.max(0, Math.ceil((validUntilDate.getTime() - Date.now()) / 1000));

    const payload = JSON.stringify({
      type: 'GATE_QR',
      mode: 'DYNAMIC',
      branchId,
      purpose,
      token: activeQR.raw_token,
      validUntil: activeQR.valid_until
    });

    const [dataUrl, svg] = await Promise.all([
      generateQRDataURL(payload),
      generateQRSVG(payload)
    ]);

    res.status(200).json({
      success: true,
      qr: {
        id: activeQR.id,
        purpose,
        rotationIntervalSeconds: rotationSeconds,
        gracePeriodSeconds: graceSeconds,
        remainingSeconds,
        validUntil: activeQR.valid_until,
        payload,
        dataUrl,
        svg
      }
    });
  } catch (err) {
    console.error('Failed to get dynamic QR:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve dynamic QR code.' });
  }
};

/**
 * POST /api/v1/attendance/verify-gate-qr
 * Called when a student or staff scans the branch Entry or Exit QR.
 */
export const verifyGateQR = async (req: Request, res: Response) => {
  try {
    const { qrData, studentId: explicitStudentId } = req.body;
    const tenantId = req.tenantId!;

    if (!qrData) {
      return res.status(400).json({ success: false, message: 'QR data is required.' });
    }

    // 1. Parse QR payload
    let parsed: any;
    try {
      if (typeof qrData === 'object') {
        parsed = qrData;
      } else if (qrData.startsWith('{')) {
        parsed = JSON.parse(qrData);
      } else if (qrData.startsWith('GATE_QR:')) {
        const parts = qrData.split(':');
        parsed = {
          type: 'GATE_QR',
          mode: parts[1],
          branchId: parts[2],
          purpose: parts[3],
          token: parts[4]
        };
      } else {
        return res.status(400).json({ success: false, message: 'Unrecognized gate QR format.' });
      }
    } catch (e) {
      return res.status(400).json({ success: false, message: 'Invalid gate QR format.' });
    }

    const { branchId, purpose, token, mode } = parsed;
    if (!branchId || !purpose || !token) {
      return res.status(400).json({ success: false, message: 'Invalid gate QR payload structure.' });
    }

    // 2. Resolve Student ID
    let studentId = '';
    if (req.user?.role === 'student') {
      studentId = req.user.id;
    } else if (explicitStudentId) {
      studentId = explicitStudentId;
    } else {
      return res.status(400).json({ success: false, message: 'Student ID could not be identified.' });
    }

    // 3. Find and validate student
    const studentRes = await query(
      `SELECT s.*, b.name as branch_name, sa.seat_id as active_seat_id, sa.shift_id as active_shift_id,
              st.seat_number
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       LEFT JOIN seat_allocations sa ON s.id = sa.student_id AND sa.status = 'active'
       LEFT JOIN seats st ON sa.seat_id = st.id
       WHERE s.id = $1 AND b.tenant_id = $2`,
      [studentId, tenantId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }

    const student = studentRes.rows[0];

    // Branch match check: student must belong to the branch where QR is located
    if (student.branch_id !== branchId) {
      return res.status(403).json({
        success: false,
        message: `Cross-Branch Denied: This QR belongs to another branch, but you are registered at ${student.branch_name}.`
      });
    }

    if (student.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Your student account is not active.' });
    }

    // 4. Validate Token Hash against branch_qr_codes
    const tokenHash = hashToken(token);
    const qrRes = await query(
      `SELECT * FROM branch_qr_codes
       WHERE branch_id = $1 AND purpose = $2 AND token_hash = $3 AND status = 'ACTIVE'
       ORDER BY created_at DESC LIMIT 1`,
      [branchId, purpose, tokenHash]
    );

    if (qrRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or revoked QR code. Please scan a current valid branch QR.'
      });
    }

    const qrRecord = qrRes.rows[0];
    const now = new Date();

    // Check validity window
    if (qrRecord.qr_type === 'STATIC') {
      if (qrRecord.valid_until && now > new Date(qrRecord.valid_until)) {
        return res.status(400).json({
          success: false,
          message: 'Static QR pass has expired. Please ask branch admin to regenerate it.'
        });
      }
    } else if (qrRecord.qr_type === 'DYNAMIC') {
      const graceSeconds = qrRecord.grace_period_seconds || 10;
      const validUntilWithGrace = new Date(new Date(qrRecord.valid_until).getTime() + graceSeconds * 1000);
      if (now > validUntilWithGrace) {
        return res.status(400).json({
          success: false,
          message: 'Dynamic QR token has expired. Please scan the current code on the display.'
        });
      }
    }

    const deviceSource = qrRecord.qr_type === 'DYNAMIC' ? 'DYNAMIC_QR' : 'STATIC_QR';

    // 5. Handle ENTRY vs EXIT
    if (purpose === 'ENTRY') {
      // Check for active session
      const activeSession = await query(
        `SELECT * FROM attendance_sessions
         WHERE student_id = $1 AND check_out_time IS NULL
         ORDER BY check_in_time DESC LIMIT 1`,
        [studentId]
      );

      if (activeSession.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'You already have an active check-in session! Scan the EXIT QR to check out first.'
        });
      }

      // Check seat configuration requirement
      const configRes = await query(
        `SELECT require_seat_assignment FROM branch_attendance_configs WHERE branch_id = $1`,
        [branchId]
      );
      const requireSeat = configRes.rows[0]?.require_seat_assignment ?? false;
      if (requireSeat && !student.active_seat_id) {
        return res.status(400).json({
          success: false,
          message: 'Check-in Rejected: A library seat allocation is required at this branch.'
        });
      }

      // Create attendance session
      const insertRes = await query(
        `INSERT INTO attendance_sessions (student_id, branch_id, seat_id, check_in_time, status, device_source)
         VALUES ($1, $2, $3, NOW(), 'ACTIVE', $4)
         RETURNING *`,
        [studentId, branchId, student.active_seat_id || null, deviceSource]
      );

      const session = insertRes.rows[0];

      // Notify
      await notifyStudent(studentId, 'Check-In Confirmed 🟢', `Welcome to ${student.branch_name}! Checked in at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`);
      await notifyBranchStaff(tenantId, branchId, 'Student Checked In 🟢', `${student.name} checked in via ${deviceSource}`);
      broadcastEvent('occupancy_update', { branchId });

      return res.status(200).json({
        success: true,
        action: 'CHECK_IN',
        message: `Welcome ${student.name}! Checked in successfully.`,
        branchName: student.branch_name,
        checkInTime: session.check_in_time ? new Date(session.check_in_time).toISOString() : now.toISOString(),
        serverTime: session.check_in_time ? new Date(session.check_in_time).toISOString() : now.toISOString(),
        seatNumber: student.seat_number || 'General Admission',
        session
      });

    } else if (purpose === 'EXIT') {
      // Find active session
      const activeSession = await query(
        `SELECT * FROM attendance_sessions
         WHERE student_id = $1 AND check_out_time IS NULL
         ORDER BY check_in_time DESC LIMIT 1`,
        [studentId]
      );

      if (activeSession.rows.length === 0) {
        // Idempotency: If checkout was already confirmed within the last 30 seconds (network retry), return success
        const recentlyClosed = await query(
          `SELECT * FROM attendance_sessions
           WHERE student_id = $1 AND check_out_time >= NOW() - INTERVAL '30 seconds'
           ORDER BY check_out_time DESC LIMIT 1`,
          [studentId]
        );
        if (recentlyClosed.rows.length > 0) {
          const rec = recentlyClosed.rows[0];
          return res.status(200).json({
            success: true,
            action: 'CHECK_OUT',
            message: `Goodbye ${student.name}! Checked out successfully.`,
            branchName: student.branch_name,
            checkOutTime: rec.check_out_time,
            durationSeconds: rec.duration_seconds,
            durationFormatted: formatDuration(rec.duration_seconds || 0),
            session: rec
          });
        }

        return res.status(400).json({
          success: false,
          message: 'No active check-in session found. Scan the ENTRY QR to check in first.'
        });
      }

      const session = activeSession.rows[0];
      const checkInTime = new Date(session.check_in_time);
      const durationSeconds = Math.max(0, Math.floor((now.getTime() - checkInTime.getTime()) / 1000));

      // Update session
      const updateRes = await query(
        `UPDATE attendance_sessions
         SET check_out_time = NOW(),
             duration_seconds = $2,
             status = 'COMPLETED',
             checkout_type = $3,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [session.id, durationSeconds, deviceSource]
      );

      // Award achievements / analytics
      await checkAndAwardAchievements(studentId, student.name, tenantId, branchId);

      // Notify
      const durationFormatted = formatDuration(durationSeconds);
      await notifyStudent(studentId, 'Check-Out Confirmed 🔴', `Checked out from ${student.branch_name}. Total study time: ${durationFormatted}.`);
      await notifyBranchStaff(tenantId, branchId, 'Student Checked Out 🔴', `${student.name} checked out (${durationFormatted})`);
      broadcastEvent('occupancy_update', { branchId });

      return res.status(200).json({
        success: true,
        action: 'CHECK_OUT',
        message: `Goodbye ${student.name}! Checked out successfully.`,
        branchName: student.branch_name,
        checkOutTime: now.toISOString(),
        durationSeconds,
        durationFormatted,
        session: updateRes.rows[0]
      });
    } else {
      return res.status(400).json({ success: false, message: `Unknown purpose: ${purpose}` });
    }
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Active attendance session already in progress. Duplicate check-in prevented.'
      });
    }
    console.error('Verify Gate QR failed:', err);
    res.status(500).json({ success: false, message: 'Gate verification failed.' });
  }
};

/**
 * GET /api/v1/attendance/live-sessions/:branchId
 * Fetches all currently checked-in students (active sessions) in the library.
 */
export const getLiveSessions = async (req: Request, res: Response) => {
  try {
    const { branchId } = req.params;
    const sessionsRes = await query(
      `SELECT a.id, a.student_id, a.branch_id, a.seat_id, a.check_in_time, a.status, a.device_source,
              s.name as student_name, s.student_id_card, s.email, s.mobile as mobile_phone, s.photo_url as avatar_url,
              st.seat_number, r.name as room_name, f.name as floor_name, f.level as floor_level,
              sh.name as shift_name
       FROM attendance_sessions a
       JOIN students s ON a.student_id = s.id
       LEFT JOIN seats st ON a.seat_id = st.id
       LEFT JOIN rooms r ON st.room_id = r.id
       LEFT JOIN floors f ON r.floor_id = f.id
       LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
       WHERE a.branch_id = $1 AND a.check_out_time IS NULL
       ORDER BY a.check_in_time DESC`,
      [branchId]
    );

    const now = Date.now();
    const sessions = sessionsRes.rows.map(row => {
      const checkInMs = new Date(row.check_in_time).getTime();
      const elapsedSeconds = Math.max(0, Math.floor((now - checkInMs) / 1000));
      return {
        ...row,
        elapsedSeconds,
        elapsedFormatted: formatDuration(elapsedSeconds)
      };
    });

    res.status(200).json({
      success: true,
      count: sessions.length,
      sessions
    });
  } catch (err) {
    console.error('Failed to get live sessions:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve active sessions.' });
  }
};

/**
 * POST /api/v1/attendance/manual-action
 * Allows staff/admin to manually check-in or check-out a student with audit log.
 */
export const manualAttendanceAction = async (req: Request, res: Response) => {
  try {
    const { studentId, branchId, action, remarks } = req.body;
    const userId = await resolveValidUserId(req.user?.id);
    const tenantId = req.tenantId!;

    if (!studentId || !branchId || !action) {
      return res.status(400).json({ success: false, message: 'studentId, branchId, and action (CHECK_IN/CHECK_OUT) are required.' });
    }

    const studentRes = await query(
      `SELECT s.*, sa.seat_id as active_seat_id, st.seat_number, b.name as branch_name, b.tenant_id as branch_tenant_id
       FROM students s
       JOIN branches b ON s.branch_id = b.id
       LEFT JOIN seat_allocations sa ON s.id = sa.student_id AND sa.status = 'active'
       LEFT JOIN seats st ON sa.seat_id = st.id
       WHERE s.id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const student = studentRes.rows[0];
    const effectiveTenantId = student.branch_tenant_id || tenantId;
    const now = new Date();

    if (action === 'CHECK_IN') {
      const activeRes = await query(
        `SELECT id FROM attendance_sessions WHERE student_id = $1 AND check_out_time IS NULL`,
        [studentId]
      );
      if (activeRes.rows.length > 0) {
        return res.status(400).json({ success: false, message: 'Student is already checked in.' });
      }

      const insRes = await query(
        `INSERT INTO attendance_sessions (student_id, branch_id, seat_id, check_in_time, status, device_source, validation_reason)
         VALUES ($1, $2, $3, NOW(), 'ACTIVE', 'manual', $4)
         RETURNING *`,
        [studentId, branchId, student.active_seat_id || null, remarks || 'Manual Check-in by Staff']
      );

      try {
        await query(
          `INSERT INTO attendance_audit_logs (tenant_id, branch_id, performed_by, action, target_type, target_id, details)
           VALUES ($1, $2, $3, 'MANUAL_CHECKIN', 'SESSION', $4, $5)`,
          [effectiveTenantId, branchId, userId, insRes.rows[0].id, JSON.stringify({ studentId, studentName: student.name, remarks })]
        );
      } catch (logErr) {
        console.warn('Could not insert attendance audit log:', logErr);
      }

      broadcastEvent('occupancy_update', { branchId });

      return res.status(200).json({
        success: true,
        message: `Manual check-in successful for ${student.name}.`,
        session: insRes.rows[0]
      });

    } else if (action === 'CHECK_OUT') {
      const activeRes = await query(
        `SELECT * FROM attendance_sessions WHERE student_id = $1 AND check_out_time IS NULL ORDER BY check_in_time DESC LIMIT 1`,
        [studentId]
      );
      if (activeRes.rows.length === 0) {
        return res.status(400).json({ success: false, message: 'Student has no active session to check out.' });
      }

      const session = activeRes.rows[0];
      const durationSeconds = Math.max(0, Math.floor((now.getTime() - new Date(session.check_in_time).getTime()) / 1000));

      const updRes = await query(
        `UPDATE attendance_sessions
         SET check_out_time = NOW(),
             duration_seconds = $2,
             status = 'COMPLETED',
             checkout_type = 'STAFF_CORRECTED',
             validation_reason = $3,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [session.id, durationSeconds, remarks || 'Manual Check-out by Staff']
      );

      try {
        await query(
          `INSERT INTO attendance_audit_logs (tenant_id, branch_id, performed_by, action, target_type, target_id, details)
           VALUES ($1, $2, $3, 'MANUAL_CHECKOUT', 'SESSION', $4, $5)`,
          [effectiveTenantId, branchId, userId, session.id, JSON.stringify({ studentId, studentName: student.name, durationSeconds, remarks })]
        );
      } catch (logErr) {
        console.warn('Could not insert attendance audit log:', logErr);
      }

      broadcastEvent('occupancy_update', { branchId });

      return res.status(200).json({
        success: true,
        message: `Manual check-out recorded for ${student.name}.`,
        durationSeconds,
        durationFormatted: formatDuration(durationSeconds),
        session: updRes.rows[0]
      });
    } else {
      return res.status(400).json({ success: false, message: `Invalid action: ${action}` });
    }
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Active attendance session already in progress for this student. Duplicate check-in prevented.'
      });
    }
    console.error('Manual attendance action failed:', err);
    res.status(500).json({ success: false, message: 'Manual action failed.' });
  }
};

/**
 * GET /api/v1/attendance/dashboard-summary
 * Aggregates live KPI statistics, activity intervals, busiest hours, and leaderboard for the dashboard.
 */
export const getDashboardSummary = async (req: Request, res: Response) => {
  try {
    const branchId = (req.query.branchId as string) || req.user?.branchId;
    if (!branchId) {
      return res.status(400).json({ success: false, message: 'Branch ID is required.' });
    }

    const { timeRange = 'Last 7 Days', activityInterval = '6h', startDate: customStart, endDate: customEnd } = req.query;

    const now = new Date();
    let startDate: Date;
    let endDate: Date = customEnd ? new Date(customEnd as string) : now;

    if (customStart) {
      startDate = new Date(customStart as string);
    } else {
      switch (timeRange) {
        case 'Today':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
          break;
        case 'Last 30 Days':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case 'This Month':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
          break;
        case 'Last 7 Days':
        default:
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
      }
    }

    const durationMs = Math.max(1000, endDate.getTime() - startDate.getTime());
    const prevStartDate = new Date(startDate.getTime() - durationMs);
    const prevEndDate = new Date(startDate.getTime());

    // 1. Consolidated KPI stats (curr, prev, and active in 1 single query)
    const kpiRes = await query(
      `SELECT 
         COUNT(CASE WHEN check_in_time >= $2 AND check_in_time <= $3 THEN 1 END)::int as total_check_ins,
         COUNT(CASE WHEN check_in_time >= $2 AND check_in_time <= $3 AND check_out_time IS NOT NULL THEN 1 END)::int as total_check_outs,
         COALESCE(AVG(CASE WHEN check_in_time >= $2 AND check_in_time <= $3 AND check_out_time IS NOT NULL THEN duration_seconds END), 0) as avg_duration_seconds,
         COUNT(CASE WHEN check_out_time IS NULL THEN 1 END)::int as active_count,
         COUNT(CASE WHEN check_in_time >= $4 AND check_in_time < $5 THEN 1 END)::int as prev_total_check_ins,
         COUNT(CASE WHEN check_in_time >= $4 AND check_in_time < $5 AND check_out_time IS NOT NULL THEN 1 END)::int as prev_total_check_outs,
         COALESCE(AVG(CASE WHEN check_in_time >= $4 AND check_in_time < $5 AND check_out_time IS NOT NULL THEN duration_seconds END), 0) as prev_avg_duration_seconds
       FROM attendance_sessions
       WHERE branch_id = $1`,
      [branchId, startDate, endDate, prevStartDate, prevEndDate]
    );

    const kpiRow = kpiRes.rows[0] || {};
    const activeCount = parseInt(kpiRow.active_count || '0', 10);

    const calcGrowth = (c: number, p: number) => {
      if (p === 0) return c > 0 ? 100 : 0;
      return Math.round(((c - p) / p) * 100);
    };

    const totalCheckIns = parseInt(kpiRow.total_check_ins || '0', 10);
    const totalCheckOuts = parseInt(kpiRow.total_check_outs || '0', 10);
    const avgDurationSeconds = Math.round(parseFloat(kpiRow.avg_duration_seconds || '0'));
    const checkInGrowth = calcGrowth(totalCheckIns, parseInt(kpiRow.prev_total_check_ins || '0', 10));
    const checkOutGrowth = calcGrowth(totalCheckOuts, parseInt(kpiRow.prev_total_check_outs || '0', 10));
    const avgDurationGrowth = calcGrowth(avgDurationSeconds, Math.round(parseFloat(kpiRow.prev_avg_duration_seconds || '0')));

    // 4. Sparkline history (e.g. daily trend over the last 7 days)
    const sparklineRes = await query(
      `SELECT DATE(check_in_time) as day, 
              COUNT(*) as check_ins,
              COUNT(CASE WHEN check_out_time IS NOT NULL THEN 1 END) as check_outs,
              COALESCE(AVG(CASE WHEN check_out_time IS NOT NULL THEN duration_seconds END), 0) as avg_duration
       FROM attendance_sessions
       WHERE branch_id = $1 AND check_in_time >= $2 AND check_in_time <= $3
       GROUP BY DATE(check_in_time)
       ORDER BY day ASC`,
      [branchId, startDate, endDate]
    );

    // 5. Busiest Hours (group check-in events by hour 0-23 in selected date range)
    const hourlyRes = await query(
      `SELECT EXTRACT(HOUR FROM check_in_time)::int as hour, COUNT(*)::int as count
       FROM attendance_sessions
       WHERE branch_id = $1 AND check_in_time >= $2 AND check_in_time <= $3
       GROUP BY EXTRACT(HOUR FROM check_in_time)
       ORDER BY hour ASC`,
      [branchId, startDate, endDate]
    );

    const hourMap = new Map<number, number>();
    for (const r of hourlyRes.rows) {
      hourMap.set(r.hour, r.count);
    }

    // Standard hours 6AM to 10PM (hours 6 to 22)
    const busiestHours = [];
    const hourLabels: Record<number, string> = {
      6: '6AM',
      10: '10AM',
      14: '2PM',
      18: '6PM',
      22: '10PM'
    };
    for (let h = 6; h <= 22; h++) {
      busiestHours.push({
        hour: hourLabels[h] || '',
        hourNum: h,
        count: hourMap.get(h) || 0
      });
    }

    // 6. Library Activity Chart (grouped by interval: 1h, 6h, 24h)
    let activityChart: Array<{ time: string; count: number }> = [];
    if (activityInterval === '1h') {
      const bucketHours = 12;
      const startMs = Math.max(startDate.getTime(), now.getTime() - bucketHours * 3600 * 1000);
      const activityRes = await query(
        `SELECT DATE_TRUNC('hour', check_in_time) as bucket, COUNT(*)::int as count
         FROM attendance_sessions
         WHERE branch_id = $1 AND check_in_time >= $2 AND check_in_time <= $3
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [branchId, new Date(startMs), endDate]
      );
      const bucketMap = new Map<string, number>();
      for (const r of activityRes.rows) {
        bucketMap.set(new Date(r.bucket).toISOString(), r.count);
      }
      for (let t = startMs; t <= endDate.getTime(); t += 3600 * 1000) {
        const d = new Date(t);
        const isoHour = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).toISOString();
        activityChart.push({
          time: d.toLocaleTimeString([], { hour: 'numeric' }),
          count: bucketMap.get(isoHour) || 0
        });
      }
    } else if (activityInterval === '24h') {
      const dayRes = await query(
        `SELECT DATE_TRUNC('day', check_in_time) as bucket, COUNT(*)::int as count
         FROM attendance_sessions
         WHERE branch_id = $1 AND check_in_time >= $2 AND check_in_time <= $3
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [branchId, startDate, endDate]
      );
      const dayMap = new Map<string, number>();
      for (const r of dayRes.rows) {
        dayMap.set(new Date(r.bucket).toLocaleDateString([], { month: 'short', day: 'numeric' }), r.count);
      }
      for (let t = startDate.getTime(); t <= endDate.getTime(); t += 24 * 3600 * 1000) {
        const d = new Date(t);
        const label = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
        activityChart.push({
          time: label,
          count: dayMap.get(label) || 0
        });
      }
    } else {
      // '6h' interval
      const points = [
        { hour: 6, label: '6AM' },
        { hour: 10, label: '10AM' },
        { hour: 14, label: '2PM' },
        { hour: 18, label: '6PM' },
        { hour: 22, label: '10PM' }
      ];
      activityChart = points.map(pt => ({
        time: pt.label,
        count: hourMap.get(pt.hour) || 0
      }));
    }

    // Find peak activity point for tooltip
    let peakPoint = { time: '2PM', count: 0 };
    if (activityChart.length > 0) {
      let maxCount = -1;
      for (const pt of activityChart) {
        if (pt.count > maxCount) {
          maxCount = pt.count;
          peakPoint = { time: pt.time, count: pt.count };
        }
      }
    }

    // 7. Leaderboard (real student study time & attended days)
    const leaderRes = await query(
      `SELECT s.id, s.name, s.student_id_card,
              COUNT(DISTINCT DATE(a.check_in_time))::int as attended_days,
              COALESCE(SUM(a.duration_seconds), 0)::int as total_seconds
       FROM students s
       LEFT JOIN attendance_sessions a ON s.id = a.student_id AND a.branch_id = $1
       WHERE s.branch_id = $1
       GROUP BY s.id, s.name, s.student_id_card
       ORDER BY total_seconds DESC, attended_days DESC
       LIMIT 5`,
      [branchId]
    );

    const maxDays = Math.max(1, ...leaderRes.rows.map(r => r.attended_days));
    const leaderboard = leaderRes.rows.map((r, idx) => ({
      rank: idx + 1,
      id: r.id,
      name: r.name,
      student_id_card: r.student_id_card,
      attendedDays: r.attended_days,
      attendedDaysFormatted: `${r.attended_days} Days`,
      percentage: Math.round((r.attended_days / maxDays) * 100),
      durationFormatted: formatDuration(r.total_seconds)
    }));

    // 8. Seat Occupancy (Consolidated single query)
    const seatsRes = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM seats s JOIN rooms r ON s.room_id = r.id JOIN floors f ON r.floor_id = f.id WHERE f.branch_id = $1) as total_seats,
         (SELECT COUNT(DISTINCT a.seat_id)::int FROM attendance_sessions a WHERE a.branch_id = $1 AND a.check_out_time IS NULL) as occupied_seats`,
      [branchId]
    );

    const totalSeats = parseInt(seatsRes.rows[0]?.total_seats || '0', 10);
    const occupiedSeats = parseInt(seatsRes.rows[0]?.occupied_seats || '0', 10);
    const availableSeats = Math.max(0, totalSeats - occupiedSeats);
    const occupancyPercent = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;

    // 9. Branch Overview
    const branchRes = await query(
      `SELECT id, name, address, contact_number, status, created_at FROM branches WHERE id = $1`,
      [branchId]
    );
    const branchInfo = branchRes.rows[0] || null;

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalCheckIns,
          totalCheckOuts,
          activeSessions: activeCount,
          avgStayDurationSeconds: avgDurationSeconds,
          avgStayDurationFormatted: formatDuration(avgDurationSeconds),
          checkInGrowth,
          checkOutGrowth,
          avgDurationGrowth,
          sparklines: {
            checkIns: sparklineRes.rows.map(r => Number(r.check_ins)),
            checkOuts: sparklineRes.rows.map(r => Number(r.check_outs))
          }
        },
        occupancy: {
          totalSeats,
          occupiedSeats,
          availableSeats,
          occupancyPercent
        },
        branch: branchInfo,
        busiestHours,
        activityChart,
        peakActivity: peakPoint,
        leaderboard
      }
    });
  } catch (err) {
    console.error('Failed to get dashboard summary:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve dashboard summary.' });
  }
};
