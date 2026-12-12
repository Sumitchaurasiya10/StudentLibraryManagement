import { query } from '../config/database';
import { emitToUser } from './socket.service';

interface PublishParams {
  tenantId: string;
  createdBy?: string | null;
  title: string;
  body: string;
  target: 'all' | 'branch' | 'floor' | 'room' | 'shift' | 'employees' | 'premium';
  branchId?: string | null;
  floorId?: string | null;
  roomId?: string | null;
  shiftId?: string | null;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  channel?: 'push' | 'email' | 'sms' | 'whatsapp';
  imageUrl?: string | null;
  pdfUrl?: string | null;
  externalLink?: string | null;
  actionButtonText?: string | null;
  destinationPage?: string | null;
  isPinned?: boolean;
  expiresAt?: Date | string | null;
}

/**
 * Distributes an announcement to targeted recipients (inserts DB rows and emits socket alerts)
 */
export const publishAnnouncement = async (params: PublishParams) => {
  try {
    const {
      tenantId,
      title,
      body,
      target,
      branchId = null,
      floorId = null,
      roomId = null,
      shiftId = null,
      priority = 'medium',
      channel = 'push',
      imageUrl = null,
      pdfUrl = null,
      externalLink = null,
      actionButtonText = null,
      destinationPage = null,
      isPinned = false,
      expiresAt = null
    } = params;

    // Map priorities to notification types
    let type = 'announcement';
    if (priority === 'critical') type = 'important'; // Critical/Important
    else if (priority === 'high') type = 'warning';
    else if (priority === 'low') type = 'info';

    let recipientsRes;

    if (target === 'all') {
      await query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
         SELECT s.id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
         FROM students s
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $13 AND s.status = 'active'`,
        [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, tenantId]
      );
      recipientsRes = await query(
        `SELECT s.id FROM students s JOIN branches b ON s.branch_id = b.id WHERE b.tenant_id = $1 AND s.status = 'active'`,
        [tenantId]
      );
    } 
    else if (target === 'branch') {
      await query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
         SELECT id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
         FROM students
         WHERE branch_id = $13 AND status = 'active'`,
        [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, branchId]
      );
      recipientsRes = await query(
        `SELECT id FROM students WHERE branch_id = $1 AND status = 'active'`,
        [branchId]
      );
    } 
    else if (target === 'floor') {
      await query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
         SELECT s.id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
         FROM students s
         JOIN seats se ON s.assigned_seat_id = se.id
         JOIN rooms r ON se.room_id = r.id
         WHERE r.floor_id = $13 AND s.status = 'active'`,
        [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, floorId]
      );
      recipientsRes = await query(
        `SELECT s.id FROM students s JOIN seats se ON s.assigned_seat_id = se.id JOIN rooms r ON se.room_id = r.id WHERE r.floor_id = $1 AND s.status = 'active'`,
        [floorId]
      );
    } 
    else if (target === 'room') {
      await query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
         SELECT s.id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
         FROM students s
         JOIN seats se ON s.assigned_seat_id = se.id
         WHERE se.room_id = $13 AND s.status = 'active'`,
        [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, roomId]
      );
      recipientsRes = await query(
        `SELECT s.id FROM students s JOIN seats se ON s.assigned_seat_id = se.id WHERE se.room_id = $1 AND s.status = 'active'`,
        [roomId]
      );
    } 
    else if (target === 'shift') {
      await query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
         SELECT id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
         FROM students
         WHERE assigned_shift_id = $13 AND status = 'active'`,
        [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, shiftId]
      );
      recipientsRes = await query(
        `SELECT id FROM students WHERE assigned_shift_id = $1 AND status = 'active'`,
        [shiftId]
      );
    } 
    else if (target === 'employees') {
      if (branchId) {
        await query(
          `INSERT INTO notifications (user_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
           SELECT u.id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
           FROM users u
           JOIN roles r ON u.role_id = r.id
           WHERE u.tenant_id = $13 AND u.branch_id = $14 AND r.name != 'Super Admin' AND u.is_active = true`,
          [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, tenantId, branchId]
        );
        recipientsRes = await query(
          `SELECT u.id FROM users u JOIN roles r ON u.role_id = r.id WHERE u.tenant_id = $1 AND u.branch_id = $2 AND r.name != 'Super Admin' AND u.is_active = true`,
          [tenantId, branchId]
        );
      } else {
        await query(
          `INSERT INTO notifications (user_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
           SELECT u.id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
           FROM users u
           JOIN roles r ON u.role_id = r.id
           WHERE u.tenant_id = $13 AND r.name != 'Super Admin' AND u.is_active = true`,
          [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, tenantId]
        );
        recipientsRes = await query(
          `SELECT u.id FROM users u JOIN roles r ON u.role_id = r.id WHERE u.tenant_id = $1 AND r.name != 'Super Admin' AND u.is_active = true`,
          [tenantId]
        );
      }
    } 
    else if (target === 'premium') {
      if (branchId) {
        await query(
          `INSERT INTO notifications (student_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
           SELECT s.id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
           FROM students s
           JOIN seats se ON s.assigned_seat_id = se.id
           JOIN seat_types st ON se.seat_type_id = st.id
           WHERE st.is_premium = true AND s.status = 'active' AND s.branch_id = $13`,
          [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt, branchId]
        );
        recipientsRes = await query(
          `SELECT s.id FROM students s JOIN seats se ON s.assigned_seat_id = se.id JOIN seat_types st ON se.seat_type_id = st.id WHERE st.is_premium = true AND s.status = 'active' AND s.branch_id = $1`,
          [branchId]
        );
      } else {
        await query(
          `INSERT INTO notifications (student_id, title, body, type, category, channel, status, priority, destination_page, image_url, pdf_url, external_link, action_button_text, is_pinned, expires_at)
           SELECT s.id, $1, $2, $3, 'announcements', $4, 'sent', $5, $6, $7, $8, $9, $10, $11, $12
           FROM students s
           JOIN seats se ON s.assigned_seat_id = se.id
           JOIN seat_types st ON se.seat_type_id = st.id
           WHERE st.is_premium = true AND s.status = 'active'`,
          [title, body, type, channel, priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, isPinned, expiresAt]
        );
        recipientsRes = await query(
          `SELECT s.id FROM students s JOIN seats se ON s.assigned_seat_id = se.id JOIN seat_types st ON se.seat_type_id = st.id WHERE st.is_premium = true AND s.status = 'active'`,
          []
        );
      }
    }

    // Broadcast through socket in real-time
    if (recipientsRes && recipientsRes.rows.length > 0) {
      recipientsRes.rows.forEach((row: any) => {
        emitToUser(row.id, 'notification', {
          title,
          body,
          type,
          category: 'announcements',
          priority,
          destination_page: destinationPage,
          image_url: imageUrl,
          pdf_url: pdfUrl,
          external_link: externalLink,
          action_button_text: actionButtonText,
          is_pinned: isPinned,
          expires_at: expiresAt,
          created_at: new Date().toISOString(),
          is_read: false
        });
      });
    }

  } catch (err) {
    console.error('Failed to distribute announcement:', err);
  }
};

/**
 * Background loop function running every minute to process queues and cleanups
 */
export const runSchedulerJobs = async () => {
  try {
    // 1. Publish scheduled announcements
    const scheduledRes = await query(
      `SELECT * FROM scheduled_announcements 
       WHERE scheduled_at <= NOW() AND is_published = false`,
      []
    );

    for (const ann of scheduledRes.rows) {
      console.log(`[Scheduler] Publishing scheduled announcement: "${ann.title}" (ID: ${ann.id})`);
      
      // Mark as published first to avoid double triggers
      await query(
        `UPDATE scheduled_announcements SET is_published = true, updated_at = NOW() WHERE id = $1`,
        [ann.id]
      );

      // Publish announcement
      await publishAnnouncement({
        tenantId: ann.tenant_id,
        createdBy: ann.created_by,
        title: ann.title,
        body: ann.body,
        target: ann.target,
        branchId: ann.branch_id,
        floorId: ann.floor_id,
        roomId: ann.room_id,
        shiftId: ann.shift_id,
        priority: ann.priority,
        channel: ann.channel,
        imageUrl: ann.image_url,
        pdfUrl: ann.pdf_url,
        externalLink: ann.external_link,
        actionButtonText: ann.action_button_text,
        destinationPage: ann.destination_page,
        isPinned: ann.is_pinned,
        expiresAt: ann.expires_at
      });
    }

    // 2. Auto-archive expired notifications
    const expiredRes = await query(
      `UPDATE notifications 
       SET is_archived = true, archived_at = NOW() 
       WHERE expires_at <= NOW() AND is_archived = false 
       RETURNING id`,
      []
    );

    if (expiredRes.rows.length > 0) {
      console.log(`[Scheduler] Auto-archived ${expiredRes.rows.length} expired notifications.`);
    }

  } catch (err) {
    console.error('[Scheduler] Error running background jobs:', err);
  }
};

let schedulerIntervalId: any = null;

/**
 * Starts the scheduler loop running every 60 seconds
 */
export const startNotificationScheduler = () => {
  if (schedulerIntervalId) return;
  console.log('[Scheduler] Starting Notification background worker daemon...');
  
  // Run once immediately
  runSchedulerJobs();

  // Set interval to run every 60 seconds (reduced from 15s to prevent database contention)
  schedulerIntervalId = setInterval(runSchedulerJobs, 60000);
};

/**
 * Stops the scheduler loop
 */
export const stopNotificationScheduler = () => {
  if (schedulerIntervalId) {
    clearInterval(schedulerIntervalId);
    schedulerIntervalId = null;
    console.log('[Scheduler] Notification background worker daemon stopped.');
  }
};
