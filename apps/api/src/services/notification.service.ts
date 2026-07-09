import { query } from '../config/database';
import { emitToUser } from './socket.service';

interface NotificationParams {
  studentId?: string | null;
  userId?: string | null;
  title: string;
  body: string;
  type?: 'success' | 'info' | 'warning' | 'important' | 'announcement';
  category?: 'requests' | 'complaints' | 'payments' | 'attendance' | 'announcements' | 'system' | 'payroll';
  channel?: 'push' | 'email' | 'sms' | 'whatsapp';
  priority?: 'critical' | 'high' | 'medium' | 'low';
  destinationPage?: string | null;
  imageUrl?: string | null;
  pdfUrl?: string | null;
  externalLink?: string | null;
  actionButtonText?: string | null;
  isPinned?: boolean;
  expiresAt?: Date | string | null;
}

/**
 * Creates a notification in the database and dispatches it in real-time via Socket.io,
 * respecting the user's category preferences.
 */
export const createNotification = async (params: NotificationParams) => {
  try {
    const {
      studentId = null,
      userId = null,
      title,
      body,
      type = 'info',
      category = 'system',
      channel = 'push',
      priority = 'medium',
      destinationPage = null,
      imageUrl = null,
      pdfUrl = null,
      externalLink = null,
      actionButtonText = null,
      isPinned = false,
      expiresAt = null
    } = params;

    // 1. Check user preferences settings before writing to DB
    const targetField = studentId ? 'student_id' : 'user_id';
    const targetId = studentId || userId;

    if (targetId) {
      const settingsRes = await query(
        `SELECT * FROM notification_settings WHERE ${targetField} = $1`,
        [targetId]
      );

      if (settingsRes.rows.length > 0) {
        const settings = settingsRes.rows[0];
        
        // Map category to preference settings column
        const categoryMap = {
          requests: 'seat_requests',
          complaints: 'complaints',
          payments: 'payments',
          attendance: 'attendance',
          announcements: 'announcements',
          payroll: 'payroll',
          system: 'system_updates'
        };

        const settingsCol = categoryMap[category as keyof typeof categoryMap];
        if (settingsCol && settings[settingsCol] === false) {
          console.log(`[NotificationService] Skipping dispatch to ${targetField} ${targetId} because category "${category}" is turned off.`);
          return null;
        }
      }
    }

    // 2. Write to database with timeline delivered_at set
    const res = await query(
      `INSERT INTO notifications (
         student_id, user_id, title, body, type, category, channel, status, is_read, 
         priority, destination_page, image_url, pdf_url, external_link, action_button_text, 
         is_pinned, expires_at, delivered_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'sent', false, $8, $9, $10, $11, $12, $13, $14, $15, CURRENT_TIMESTAMP)
       RETURNING *`,
      [
        studentId, userId, title, body, type, category, channel, 
        priority, destinationPage, imageUrl, pdfUrl, externalLink, actionButtonText, 
        isPinned, expiresAt
      ]
    );

    const notification = res.rows[0];

    // 3. Emit real-time notification
    if (targetId) {
      emitToUser(targetId, 'notification', notification);
    }

    return notification;
  } catch (err) {
    console.error('Failed to create centralized notification:', err);
    throw err;
  }
};
