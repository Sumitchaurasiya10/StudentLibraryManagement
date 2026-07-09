import { Request, Response } from 'express';
import { query } from '../config/database';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { emitToUser, broadcastEvent } from '../services/socket.service';
import { createNotification } from '../services/notification.service';
import { logActivity } from '../services/activity.service';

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

// Helper: Format date input timezone-safely into local YYYY-MM-DD
const formatDateLocal = (dateInput: Date | string | null | undefined): string => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

  // 2. Seat Assigned check
  if (!student.active_seat_id) {
    return { valid: false, reason: 'No library seat assigned.' };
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

    // 3. Determine Shift timing validation & Late Entry rule violations
    let status = 'NORMAL';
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
        
        const checkInMinutes = timeToMinutes(checkInTimeStr);
        const shiftStartMinutes = timeToMinutes(shift.start_time);
        const lateThreshold = Number(shift.late_threshold_minutes || 15);

        if (checkInMinutes > shiftStartMinutes + lateThreshold) {
          status = 'LATE_ENTRY';
        }
      }
    }

    // 4. Create check-in session
    const insertRes = await query(
      `INSERT INTO attendance_sessions (student_id, branch_id, seat_id, check_in_time, status, device_source)
       VALUES ($1, $2, $3, NOW(), $4, $5)
       RETURNING *`,
      [studentId, student.branch_id, student.assigned_seat_id, status, deviceSource]
    );

    const checkInRecord = insertRes.rows[0];

    // 5. Send notifications
    await notifyStudent(studentId, 'Check-In Success 🟢', `Checked in successfully at ${new Date().toLocaleTimeString()}.`);
    await notifyBranchStaff(tenantId, student.branch_id, 'Student Checked In 🟢', `${student.name} checked in at seat ${student.assigned_seat_id ? 'GF001' : 'Assigned'}`);

    // Log Activity Event
    await logActivity({
      tenantId,
      branchId: student.branch_id,
      studentId,
      eventType: 'student_checked_in',
      title: 'Student Checked In',
      description: `${student.name} checked in at seat ${student.assigned_seat_id ? 'GF001' : 'Assigned'}`
    });

    // Emit live occupancy update via WebSockets
    broadcastEvent('occupancy_update', { branchId: student.branch_id });

    res.status(200).json({
      success: true,
      message: `Check-in recorded for ${student.name}.`,
      session: checkInRecord
    });
  } catch (err) {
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

    // 2. Validate Fraud prevention (Feature 3)
    let isValidSession = true;
    let validationReason = null;
    let status = session.status; // Keep LATE_ENTRY if set

    if (durationSeconds < 15 * 60) {
      isValidSession = false;
      validationReason = 'Session duration less than 15 minutes';
      status = 'INVALID_SESSION';
    }

    // 3. Determine Shift rules (Early Exit / Half Day)
    const studentRes = await query(`SELECT name, assigned_shift_id FROM students WHERE id = $1`, [studentId]);
    const student = studentRes.rows[0];

    if (isValidSession && student && student.assigned_shift_id) {
      const shiftRes = await query(`SELECT * FROM shifts WHERE id = $1`, [student.assigned_shift_id]);
      if (shiftRes.rows.length > 0) {
        const shift = shiftRes.rows[0];
        
        // Calculate shift duration
        const shiftStartMin = timeToMinutes(shift.start_time);
        const shiftEndMin = timeToMinutes(shift.end_time);
        
        let shiftDurationMin = shiftEndMin - shiftStartMin;
        if (shiftStartMin > shiftEndMin) {
          shiftDurationMin = (1440 - shiftStartMin) + shiftEndMin;
        }

        // Study duration
        const studyMin = durationSeconds / 60;

        const checkOutTimeStr = checkOutTime.toTimeString().split(' ')[0];
        const checkOutMinutes = timeToMinutes(checkOutTimeStr);

        let isExtraStudy = false;
        if (shiftStartMin > shiftEndMin) {
          // Wraps midnight
          if (checkOutMinutes > shiftEndMin && checkOutMinutes < shiftStartMin) {
            isExtraStudy = true;
          }
        } else {
          // Does not wrap midnight
          if (checkOutMinutes > shiftEndMin) {
            isExtraStudy = true;
          }
        }

        if (isExtraStudy) {
          status = 'EXTRA_STUDY';
        } else if (studyMin < 0.5 * shiftDurationMin) {
          status = 'HALF_DAY';
        } else {
          const earlyThreshold = Number(shift.early_exit_threshold_minutes || 15);
          let isEarlyExit = false;
          if (shiftStartMin > shiftEndMin) {
            if (checkOutMinutes >= shiftStartMin || checkOutMinutes < shiftEndMin - earlyThreshold) {
              isEarlyExit = true;
            }
          } else {
            if (checkOutMinutes < shiftEndMin - earlyThreshold) {
              isEarlyExit = true;
            }
          }

          if (isEarlyExit) {
            status = 'EARLY_EXIT';
          }
        }
      }
    }

    if (!isValidSession) {
      status = 'INVALID_SESSION';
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
    const studentId = req.user?.role === 'student' ? req.user.id : req.query.studentId;
    const { startDate, endDate } = req.query;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    const params: any[] = [studentId];
    let queryIndex = 2;
    let filterSql = '';

    if (startDate) {
      filterSql += ` AND check_in_time >= $${queryIndex}`;
      params.push(startDate);
      queryIndex++;
    }

    if (endDate) {
      filterSql += ` AND check_in_time <= $${queryIndex}`;
      params.push(endDate);
      queryIndex++;
    }

    const sessions = await query(
      `SELECT * FROM attendance_sessions 
       WHERE student_id = $1 ${filterSql}
       ORDER BY check_in_time DESC`,
      params
    );

    res.status(200).json({
      success: true,
      history: sessions.rows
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

    const sessionRes = await query(
      `SELECT * FROM attendance_sessions 
       WHERE student_id = $1 AND (check_out_time IS NULL OR check_in_time >= CURRENT_DATE)
       ORDER BY check_in_time DESC LIMIT 1`,
      [studentId]
    );

    res.status(200).json({
      success: true,
      session: sessionRes.rows[0] || null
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

    // 1. Total and average study times (excluding invalid sessions)
    const statsRes = await query(
      `SELECT 
         COALESCE(SUM(CASE WHEN check_in_time >= CURRENT_DATE THEN duration_seconds END), 0) as today_study_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('week', NOW()) THEN duration_seconds END), 0) as weekly_study_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('month', NOW()) THEN duration_seconds END), 0) as monthly_study_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('year', NOW()) THEN duration_seconds END), 0) as yearly_study_seconds,
         COALESCE(SUM(duration_seconds), 0) as total_study_seconds,
         COALESCE(MAX(duration_seconds), 0) as longest_session_seconds,
         COUNT(DISTINCT DATE(check_in_time)) as unique_present_days
       FROM attendance_sessions
       WHERE student_id = $1 AND is_valid_session = true`,
      [studentId]
    );

    const stats = statsRes.rows[0];

    // 2. Compute streaks dynamically and self-heal the database
    const datesRes = await query(
      `SELECT DISTINCT DATE(check_in_time) as date 
       FROM attendance_sessions 
       WHERE student_id = $1 AND is_valid_session = true 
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
    let attendancePercent = 100;
    const presentDays = Number(stats.unique_present_days || 0);

    if (admissionRes.rows.length > 0 && admissionRes.rows[0].admission_date) {
      const admissionDate = new Date(admissionRes.rows[0].admission_date);
      const diffTime = Math.abs(new Date().getTime() - admissionDate.getTime());
      const totalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      attendancePercent = Math.min(100, Math.round((presentDays / totalDays) * 100));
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
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('week', NOW()) THEN duration_seconds END), 0) as this_week_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('week', NOW() - INTERVAL '1 week') AND check_in_time < DATE_TRUNC('week', NOW()) THEN duration_seconds END), 0) as last_week_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('month', NOW()) THEN duration_seconds END), 0) as this_month_seconds,
         COALESCE(SUM(CASE WHEN check_in_time >= DATE_TRUNC('month', NOW() - INTERVAL '1 month') AND check_in_time < DATE_TRUNC('month', NOW()) THEN duration_seconds END), 0) as last_month_seconds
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
        longestSessionSeconds: Number(stats.longest_session_seconds),
        currentStreak,
        longestStreak,
        attendancePercentage: attendancePercent,
        weeklyGrowth,
        monthlyGrowth,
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

    const { year } = req.query;
    let filterSql = `student_id = $1 AND is_valid_session = true`;
    const params: any[] = [studentId];

    if (year && year !== 'Current') {
      filterSql += ` AND EXTRACT(YEAR FROM check_in_time) = $2`;
      params.push(String(year));
    } else {
      filterSql += ` AND check_in_time >= NOW() - INTERVAL '365 days'`;
    }

    const result = await query(
      `SELECT DATE(check_in_time) as date, COALESCE(SUM(duration_seconds), 0) as total_seconds
       FROM attendance_sessions
       WHERE ${filterSql}
       GROUP BY DATE(check_in_time)
       ORDER BY DATE(check_in_time) ASC`,
      params
    );

    res.status(200).json({
      success: true,
      heatmap: result.rows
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
          const decoded = JSON.parse(qrToken);
          payload = jwt.verify(decoded.token, JWT_SECRET);
        } catch (err) {
          return res.status(400).json({ success: false, message: 'Invalid or Expired QR code token. Access Denied.' });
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

/**
 * Endpoint: Retrieve Filters Reports (GET /attendance/reports)
 */
export const getAttendanceReports = async (req: Request, res: Response) => {
  try {
    const { branchId, floorId, roomId, seatId, shiftId, studentId, startDate, endDate, status } = req.query;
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

    if (startDate) {
      filterSql += ` AND a.check_in_time >= $${queryIndex}`;
      params.push(startDate);
      queryIndex++;
    }

    if (endDate) {
      filterSql += ` AND a.check_in_time <= $${queryIndex}`;
      params.push(endDate);
      queryIndex++;
    }

    if (status) {
      filterSql += ` AND a.status = $${queryIndex}`;
      params.push(status);
      queryIndex++;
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

    res.status(200).json({
      success: true,
      reports: sessions.rows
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
    // Reuse filter logic
    const { branchId, floorId, roomId, seatId, shiftId, studentId, startDate, endDate, status } = req.query;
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
    if (startDate) {
      filterSql += ` AND a.check_in_time >= $${queryIndex}`;
      params.push(startDate);
      queryIndex++;
    }
    if (endDate) {
      filterSql += ` AND a.check_in_time <= $${queryIndex}`;
      params.push(endDate);
      queryIndex++;
    }
    if (status) {
      filterSql += ` AND a.status = $${queryIndex}`;
      params.push(status);
      queryIndex++;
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

    // Generate CSV contents
    let csv = 'Student ID Card,Student Name,Branch,Seat Number,Shift,Check-In,Check-Out,Duration,Status,Checkout Type,Is Valid,Reason\r\n';
    
    for (const r of sessions.rows) {
      const checkInStr = r.check_in_time ? new Date(r.check_in_time).toLocaleString() : '';
      const checkOutStr = r.check_out_time ? new Date(r.check_out_time).toLocaleString() : '';
      const durStr = formatDuration(r.duration_seconds || 0);
      csv += `"${r.student_id_card}","${r.student_name}","${r.branch_name}","${r.seat_number || ''}","${r.shift_name || ''}","${checkInStr}","${checkOutStr}","${durStr}","${r.status}","${r.checkout_type || ''}","${r.is_valid_session ? 'YES' : 'NO'}","${r.validation_reason || ''}"\r\n`;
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
