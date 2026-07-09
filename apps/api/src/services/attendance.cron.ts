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

    // 1. Fetch all active sessions
    const activeSessions = await query(
      `SELECT a.*, s.name as student_name, s.assigned_shift_id, b.tenant_id, sh.end_time as shift_end_time
       FROM attendance_sessions a
       JOIN students s ON a.student_id = s.id
       JOIN branches b ON a.branch_id = b.id
       LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
       WHERE a.check_out_time IS NULL`
    );

    for (const session of activeSessions.rows) {
      let shouldCheckOut = false;

      const checkInTime = new Date(session.check_in_time);
      
      // Calculate threshold based on check-in local date (12:00 AM of the next calendar day)
      const checkoutThreshold = new Date(checkInTime);
      checkoutThreshold.setHours(24, 0, 0, 0);

      // Check if current time is past the threshold
      if (now >= checkoutThreshold) {
        shouldCheckOut = true;
      }

      if (shouldCheckOut) {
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
  } catch (err) {
    console.error('[Cron] Auto check-out job failed:', err);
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
