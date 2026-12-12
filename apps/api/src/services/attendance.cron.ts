import { emitToUser, broadcastEvent } from './socket.service';
import { createNotification } from './notification.service';
import { query } from '../config/database';

// Helper: Convert time string "HH:MM:SS" or "HH:MM" to minutes since midnight
const timeToMinutes = (timeStr: string): number => {
  const parts = timeStr.split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
};

// Helper: Format duration from seconds
const formatDuration = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
};

// Helper: Send notifications
const notifyStudent = async (studentId: string, title: string, body: string) => {
  try {
    await createNotification({
      studentId,
      title,
      body,
      type: 'warning',
      category: 'attendance'
    });
  } catch (err) {
    console.error('Cron: Failed to notify student:', err);
  }
};

const notifyBranchStaff = async (tenantId: string, branchId: string, title: string, body: string) => {
  try {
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
        type: 'warning',
        category: 'attendance'
      });
    }
  } catch (err) {
    console.error('Cron: Failed to notify staff:', err);
  }
};

/**
 * Perform automatic checkouts for expired sessions
 */
export const runAutoCheckOut = async () => {
  try {
    console.log('[Cron] Running Auto Check-Out check...');
    const now = new Date();
    const todayDateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0]; // "HH:MM:SS"
    const currentMinutes = timeToMinutes(timeStr);

    // 1. Fetch all active sessions with branch closing configuration and shift timings
    const activeSessions = await query(
      `SELECT a.*, s.name as student_name, s.assigned_shift_id, b.tenant_id, 
              sh.start_time as shift_start_time, sh.end_time as shift_end_time,
              bac.auto_checkout_time
       FROM attendance_sessions a
       JOIN students s ON a.student_id = s.id
       JOIN branches b ON a.branch_id = b.id
       LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
       LEFT JOIN branch_attendance_configs bac ON a.branch_id = bac.branch_id
       WHERE a.check_out_time IS NULL`
    );

    for (const session of activeSessions.rows) {
      let shouldCheckOut = false;
      let isClosingTime = false;

      const checkInTime = new Date(session.check_in_time);
      
      // Determine if student is on an overnight shift (e.g. 21:00 to 06:00)
      let isOvernightShift = false;
      if (session.shift_start_time && session.shift_end_time) {
        const startMin = timeToMinutes(session.shift_start_time);
        const endMin = timeToMinutes(session.shift_end_time);
        if (startMin > endMin) {
          isOvernightShift = true;
        }
      }

      // Calculate standard midnight rollover threshold
      const midnightThreshold = new Date(checkInTime);
      midnightThreshold.setHours(24, 0, 0, 0);

      // Check if branch has an explicit library closing time
      if (session.auto_checkout_time) {
        const closingMinutes = timeToMinutes(session.auto_checkout_time);
        if (currentMinutes >= closingMinutes) {
          shouldCheckOut = true;
          isClosingTime = true;
        }
      }

      // Check midnight threshold: Do NOT cut off overnight shifts prematurely at midnight
      if (!isOvernightShift && now >= midnightThreshold) {
        shouldCheckOut = true;
      } else if (isOvernightShift) {
        // For overnight shifts, threshold is shift end time + 30 min buffer next morning
        const shiftEndMin = timeToMinutes(session.shift_end_time);
        const overnightThreshold = new Date(checkInTime);
        overnightThreshold.setDate(overnightThreshold.getDate() + 1);
        overnightThreshold.setHours(Math.floor(shiftEndMin / 60), (shiftEndMin % 60) + 30, 0, 0);

        if (now >= overnightThreshold) {
          shouldCheckOut = true;
        }
      }

      if (shouldCheckOut) {
        const outTime = isClosingTime ? now : (isOvernightShift ? now : midnightThreshold);
        const durationSeconds = Math.max(0, Math.floor((outTime.getTime() - checkInTime.getTime()) / 1000));
        
        let isValidSession = true;
        let validationReason = isClosingTime ? 'Library closing time reached' : 'System auto-checkout threshold exceeded';
        let status = isClosingTime ? 'SYSTEM_CLOSED' : 'AUTO_CHECKOUT';

        if (durationSeconds < 15 * 60) {
          isValidSession = false;
          validationReason = 'Auto checkout session under 15 minutes';
          status = 'INVALID_SESSION';
        }

        // Update database session
        await query(
          `UPDATE attendance_sessions
           SET check_out_time = $1, duration_seconds = $2, status = $3, checkout_type = 'AUTO_CHECKOUT', is_valid_session = $4, validation_reason = $5, updated_at = NOW()
           WHERE id = $6 AND check_out_time IS NULL`,
          [outTime, durationSeconds, status, isValidSession, validationReason, session.id]
        );

        // Audit log for system checkout
        await query(
          `INSERT INTO attendance_audit_logs (tenant_id, branch_id, action, target_type, target_id, details)
           VALUES ($1, $2, 'AUTO_CHECKOUT', 'SESSION', $3, $4)`,
          [session.tenant_id, session.branch_id, session.id, JSON.stringify({ studentId: session.student_id, durationSeconds, reason: validationReason })]
        );

        // Update analytics if valid
        if (isValidSession) {
          const analyticsRes = await query(
            `SELECT * FROM attendance_analytics WHERE student_id = $1`,
            [session.student_id]
          );

          if (analyticsRes.rows.length > 0) {
            await query(
              `UPDATE attendance_analytics
               SET total_study_seconds = total_study_seconds + $1, updated_at = NOW()
               WHERE student_id = $2`,
              [durationSeconds, session.student_id]
            );
          } else {
            await query(
              `INSERT INTO attendance_analytics (student_id, current_streak, longest_streak, last_check_in, total_study_seconds)
               VALUES ($1, 0, 0, $2, $3)`,
              [session.student_id, todayDateStr, durationSeconds]
            );
          }
        }

        // Notify
        await notifyStudent(session.student_id, 'Automatic Check-Out 🔴', 'You were automatically checked out at midnight.');
        await notifyBranchStaff(session.tenant_id, session.branch_id, 'Student Auto Checked Out 🔴', `${session.student_name} was auto checked out. Duration: ${formatDuration(durationSeconds)}`);

        console.log(`[Cron] Auto checked out student ${session.student_name} (ID: ${session.student_id})`);
      }
    }

    // Emit live occupancy update
    broadcastEvent('occupancy_update', {});

    // Purge expired dynamic tokens older than 24 hours
    await purgeExpiredDynamicTokens();
  } catch (err) {
    console.error('[Cron] Auto check-out job failed:', err);
  }
};

/**
 * Purge expired dynamic tokens older than 24 hours to prevent DB bloat
 */
export const purgeExpiredDynamicTokens = async () => {
  try {
    const res = await query(`
      DELETE FROM branch_qr_codes
      WHERE qr_type = 'DYNAMIC'
        AND (status = 'EXPIRED' OR valid_until < NOW() - INTERVAL '24 hours')
    `);
    if ((res.rowCount ?? 0) > 0) {
      console.log(`[Cron] Purged ${res.rowCount} expired dynamic tokens older than 24h.`);
    }
  } catch (err) {
    console.error('[Cron] Failed to purge expired dynamic tokens:', err);
  }
};

/**
 * Start Cron polling interval
 */
export const startAttendanceCron = () => {
  // Run immediately on startup to catch up on any missed checkouts
  runAutoCheckOut();
  
  // Check every 2 minutes
  const intervalMs = 2 * 60 * 1000;
  setInterval(runAutoCheckOut, intervalMs);
  console.log('[Cron] Attendance Auto Check-Out Cron service started.');
};
