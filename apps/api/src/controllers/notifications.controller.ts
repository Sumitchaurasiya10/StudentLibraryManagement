import { Request, Response } from 'express';
import { query } from '../config/database';
import { z } from 'zod';
import { emitToUser } from '../services/socket.service';
import { publishAnnouncement } from '../services/notification-scheduler.service';

/**
 * Centralized list notifications handler with searching, sorting, and pagination
 */
export const getNotifications = async (req: Request, res: Response) => {
  try {
    const search = req.query.search as string;
    const category = req.query.category as string;
    const priority = req.query.priority as string;
    const dateRange = req.query.dateRange as string; // 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'all'
    const status = req.query.status as string; // 'unread' | 'read' | 'archived' | 'all'
    const page = parseInt(req.query.page as string || '1', 10);
    const limit = parseInt(req.query.limit as string || '10', 10);
    const offset = (page - 1) * limit;

    const isStudent = req.user?.role === 'student';
    const targetField = isStudent ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    let sql = `SELECT * FROM notifications WHERE ${targetField} = $1`;
    let countSql = `SELECT COUNT(*) FROM notifications WHERE ${targetField} = $1`;
    const params: any[] = [targetId];
    let paramIdx = 2;

    // Filter by archived status. By default, show non-archived notifications.
    if (status === 'archived') {
      sql += ` AND is_archived = true`;
      countSql += ` AND is_archived = true`;
    } else {
      sql += ` AND is_archived = false`;
      countSql += ` AND is_archived = false`;
      
      // Filter by read status if requested and not archived
      if (status === 'read') {
        sql += ` AND is_read = true`;
        countSql += ` AND is_read = true`;
      } else if (status === 'unread') {
        sql += ` AND is_read = false`;
        countSql += ` AND is_read = false`;
      }
    }

    // Filter by search text
    if (search) {
      const searchPattern = `%${search}%`;
      sql += ` AND (title ILIKE $${paramIdx} OR body ILIKE $${paramIdx})`;
      countSql += ` AND (title ILIKE $${paramIdx} OR body ILIKE $${paramIdx})`;
      params.push(searchPattern);
      paramIdx++;
    }

    // Filter by category
    if (category && category !== 'all') {
      sql += ` AND category = $${paramIdx}`;
      countSql += ` AND category = $${paramIdx}`;
      params.push(category);
      paramIdx++;
    }

    // Filter by priority
    if (priority && priority !== 'all') {
      sql += ` AND priority = $${paramIdx}`;
      countSql += ` AND priority = $${paramIdx}`;
      params.push(priority);
      paramIdx++;
    }

    // Filter by date range
    if (dateRange && dateRange !== 'all') {
      if (dateRange === 'today') {
        sql += ` AND created_at >= CURRENT_DATE`;
        countSql += ` AND created_at >= CURRENT_DATE`;
      } else if (dateRange === 'yesterday') {
        sql += ` AND created_at >= CURRENT_DATE - 1 AND created_at < CURRENT_DATE`;
        countSql += ` AND created_at >= CURRENT_DATE - 1 AND created_at < CURRENT_DATE`;
      } else if (dateRange === 'last_7_days') {
        sql += ` AND created_at >= NOW() - INTERVAL '7 days'`;
        countSql += ` AND created_at >= NOW() - INTERVAL '7 days'`;
      } else if (dateRange === 'last_30_days') {
        sql += ` AND created_at >= NOW() - INTERVAL '30 days'`;
        countSql += ` AND created_at >= NOW() - INTERVAL '30 days'`;
      }
    }

    // Get total count
    const countRes = await query(countSql, params);
    const totalItems = parseInt(countRes.rows[0].count, 10);

    // Order priority logic: Pinned first, then Critical, then high, standard, then timestamp
    sql += ` ORDER BY is_pinned DESC, 
             (CASE WHEN priority = 'critical' THEN 1 
                   WHEN priority = 'high' THEN 2 
                   WHEN priority = 'medium' THEN 3 
                   ELSE 4 END) ASC, 
             created_at DESC 
             LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    
    params.push(limit, offset);

    const itemsRes = await query(sql, params);

    res.status(200).json({ 
      success: true, 
      notifications: itemsRes.rows,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit)
      }
    });
  } catch (err) {
    console.error('Fetch notifications failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve notifications.' });
  }
};

/**
 * Mark a single notification as read
 */
export const markNotificationAsRead = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const targetField = req.user?.role === 'student' ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    await query(
      `UPDATE notifications 
       SET is_read = true, read_at = CURRENT_TIMESTAMP 
       WHERE id = $1 AND ${targetField} = $2`,
      [id, targetId]
    );

    res.status(200).json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    console.error('Mark notification read failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
};

/**
 * Mark all notifications for the active user as read
 */
export const markAllNotificationsRead = async (req: Request, res: Response) => {
  try {
    const targetField = req.user?.role === 'student' ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    await query(
      `UPDATE notifications 
       SET is_read = true, read_at = CURRENT_TIMESTAMP 
       WHERE ${targetField} = $1 AND is_read = false`,
      [targetId]
    );

    res.status(200).json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('Mark all read failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update notifications.' });
  }
};

/**
 * Archive a single notification
 */
export const archiveNotification = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const targetField = req.user?.role === 'student' ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    const resUpdate = await query(
      `UPDATE notifications 
       SET is_archived = true, archived_at = CURRENT_TIMESTAMP 
       WHERE id = $1 AND ${targetField} = $2
       RETURNING id`,
      [id, targetId]
    );

    if (resUpdate.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    res.status(200).json({ success: true, message: 'Notification archived successfully.' });
  } catch (err) {
    console.error('Archive notification failed:', err);
    res.status(500).json({ success: false, message: 'Failed to archive notification.' });
  }
};

/**
 * Restore a single archived notification
 */
export const restoreNotification = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const targetField = req.user?.role === 'student' ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    const resUpdate = await query(
      `UPDATE notifications 
       SET is_archived = false, archived_at = NULL 
       WHERE id = $1 AND ${targetField} = $2 AND is_archived = true
       RETURNING id`,
      [id, targetId]
    );

    if (resUpdate.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Archived notification not found.' });
    }

    res.status(200).json({ success: true, message: 'Notification restored successfully.' });
  } catch (err) {
    console.error('Restore notification failed:', err);
    res.status(500).json({ success: false, message: 'Failed to restore notification.' });
  }
};

/**
 * Delete a single notification permanently (Only allowed if archived)
 */
export const deleteNotification = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const targetField = req.user?.role === 'student' ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    // Check if it exists and is archived
    const checkRes = await query(
      `SELECT is_archived FROM notifications WHERE id = $1 AND ${targetField} = $2`,
      [id, targetId]
    );

    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    if (!checkRes.rows[0].is_archived) {
      return res.status(400).json({ success: false, message: 'Notification must be archived first before permanent deletion.' });
    }

    await query(
      `DELETE FROM notifications 
       WHERE id = $1 AND ${targetField} = $2 AND is_archived = true`,
      [id, targetId]
    );

    res.status(200).json({ success: true, message: 'Notification permanently deleted.' });
  } catch (err) {
    console.error('Delete notification failed:', err);
    res.status(500).json({ success: false, message: 'Failed to delete notification.' });
  }
};

/**
 * Performs bulk actions on multiple notifications
 */
export const bulkNotificationAction = async (req: Request, res: Response) => {
  try {
    const bulkSchema = z.object({
      ids: z.array(z.string().uuid()),
      action: z.enum(['read', 'unread', 'archive', 'restore', 'delete'])
    });

    const { ids, action } = bulkSchema.parse(req.body);
    const targetField = req.user?.role === 'student' ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: 'No notification IDs provided.' });
    }

    if (action === 'read') {
      await query(
        `UPDATE notifications 
         SET is_read = true, read_at = CURRENT_TIMESTAMP 
         WHERE id = ANY($1) AND ${targetField} = $2`,
        [ids, targetId]
      );
    } else if (action === 'unread') {
      await query(
        `UPDATE notifications 
         SET is_read = false, read_at = NULL 
         WHERE id = ANY($1) AND ${targetField} = $2`,
        [ids, targetId]
      );
    } else if (action === 'archive') {
      await query(
        `UPDATE notifications 
         SET is_archived = true, archived_at = CURRENT_TIMESTAMP 
         WHERE id = ANY($1) AND ${targetField} = $2`,
        [ids, targetId]
      );
    } else if (action === 'restore') {
      await query(
        `UPDATE notifications 
         SET is_archived = false, archived_at = NULL 
         WHERE id = ANY($1) AND ${targetField} = $2`,
        [ids, targetId]
      );
    } else if (action === 'delete') {
      // Delete only if they are archived
      const delRes = await query(
        `DELETE FROM notifications 
         WHERE id = ANY($1) AND ${targetField} = $2 AND is_archived = true
         RETURNING id`,
        [ids, targetId]
      );
      
      if (delRes.rows.length < ids.length) {
        return res.status(200).json({ 
          success: true, 
          message: `Permanently deleted ${delRes.rows.length} archived notifications. Some items could not be deleted because they were not archived first.` 
        });
      }
    }

    res.status(200).json({ success: true, message: `Bulk action "${action}" completed successfully.` });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Bulk notifications action failed:', err);
    res.status(500).json({ success: false, message: 'Failed to process bulk operation.' });
  }
};

/**
 * Get notification settings/preferences for the active user
 */
export const getNotificationSettings = async (req: Request, res: Response) => {
  try {
    const isStudent = req.user?.role === 'student';
    const targetField = isStudent ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    let settingsRes = await query(
      `SELECT * FROM notification_settings WHERE ${targetField} = $1`,
      [targetId]
    );

    // If settings do not exist yet, seed a default row
    if (settingsRes.rows.length === 0) {
      const insertSql = isStudent
        ? `INSERT INTO notification_settings (student_id) VALUES ($1) RETURNING *`
        : `INSERT INTO notification_settings (user_id) VALUES ($1) RETURNING *`;
      
      settingsRes = await query(insertSql, [targetId]);
    }

    res.status(200).json({ success: true, settings: settingsRes.rows[0] });
  } catch (err) {
    console.error('Failed to retrieve notification settings:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve preferences.' });
  }
};

/**
 * Update notification settings/preferences for the active user
 */
export const updateNotificationSettings = async (req: Request, res: Response) => {
  try {
    const settingsSchema = z.object({
      complaints: z.boolean().optional(),
      seat_requests: z.boolean().optional(),
      attendance: z.boolean().optional(),
      payments: z.boolean().optional(),
      announcements: z.boolean().optional(),
      payroll: z.boolean().optional(),
      chat_messages: z.boolean().optional(),
      system_updates: z.boolean().optional(),
      sound_enabled: z.boolean().optional(),
      browser_enabled: z.boolean().optional()
    });

    const data = settingsSchema.parse(req.body);
    const isStudent = req.user?.role === 'student';
    const targetField = isStudent ? 'student_id' : 'user_id';
    const targetId = req.user?.id;

    // Check if row exists first
    const existRes = await query(
      `SELECT id FROM notification_settings WHERE ${targetField} = $1`,
      [targetId]
    );

    if (existRes.rows.length === 0) {
      // Seed row
      const seedSql = isStudent
        ? `INSERT INTO notification_settings (student_id) VALUES ($1)`
        : `INSERT INTO notification_settings (user_id) VALUES ($1)`;
      await query(seedSql, [targetId]);
    }

    // Build update dynamic sql
    const keys = Object.keys(data);
    if (keys.length === 0) {
      return res.status(400).json({ success: false, message: 'No settings data provided to update.' });
    }

    let setClause = '';
    const params: any[] = [targetId];
    keys.forEach((key, idx) => {
      setClause += `${key} = $${idx + 2}, `;
      params.push(data[key as keyof typeof data]);
    });
    setClause = setClause.slice(0, -2); // Remove trailing comma and space

    const updateSql = `
      UPDATE notification_settings 
      SET ${setClause}, updated_at = CURRENT_TIMESTAMP
      WHERE ${targetField} = $1 
      RETURNING *
    `;

    const result = await query(updateSql, params);

    res.status(200).json({ success: true, settings: result.rows[0], message: 'Preferences updated.' });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Failed to update notification settings:', err);
    res.status(500).json({ success: false, message: 'Failed to update preferences.' });
  }
};

/**
 * Broadcast Announcements / Scheduled announcement composer
 */
const broadcastSchema = z.object({
  target: z.enum(['all', 'branch', 'floor', 'room', 'shift', 'employees', 'premium']),
  branchId: z.string().uuid().optional().nullable(),
  floorId: z.string().uuid().optional().nullable(),
  roomId: z.string().uuid().optional().nullable(),
  shiftId: z.string().uuid().optional().nullable(),
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Message is required'),
  channel: z.enum(['push', 'email', 'sms', 'whatsapp']).default('push'),
  priority: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
  scheduledAt: z.string().optional().nullable(), // ISO string
  imageUrl: z.string().optional().nullable(),
  pdfUrl: z.string().optional().nullable(),
  externalLink: z.string().optional().nullable(),
  actionButtonText: z.string().optional().nullable(),
  destinationPage: z.string().optional().nullable(),
  isPinned: z.boolean().default(false),
  expiresAt: z.string().optional().nullable()
});

export const broadcastAnnouncement = async (req: Request, res: Response) => {
  try {
    const data = broadcastSchema.parse(req.body);
    const tenantId = req.tenantId;
    if (!tenantId) {
      return res.status(400).json({ success: false, message: 'Tenant identifier is required.' });
    }
    const userId = req.user?.id;
    const isBranchAdmin = req.user?.role === 'Branch Admin';
    
    // Resolve targeted branchId for security
    const branchId = isBranchAdmin ? req.user?.branchId : (data.branchId || null);

    // If scheduled for the future, save in the scheduled_announcements table
    if (data.scheduledAt && new Date(data.scheduledAt).getTime() > Date.now()) {
      await query(
        `INSERT INTO scheduled_announcements (
           tenant_id, created_by, title, body, target, branch_id, floor_id, room_id, shift_id, 
           priority, channel, scheduled_at, is_published, image_url, pdf_url, external_link, 
           action_button_text, destination_page, is_pinned, expires_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, false, $13, $14, $15, $16, $17, $18, $19)`,
        [
          tenantId, userId, data.title, data.body, data.target, branchId, data.floorId, data.roomId, data.shiftId,
          data.priority, data.channel, data.scheduledAt, data.imageUrl, data.pdfUrl, data.externalLink,
          data.actionButtonText, data.destinationPage, data.isPinned, data.expiresAt
        ]
      );

      return res.status(200).json({ 
        success: true, 
        message: `Announcement successfully scheduled for publication on ${new Date(data.scheduledAt).toLocaleString()}.` 
      });
    }

    // Publish immediately
    await publishAnnouncement({
      tenantId,
      createdBy: userId,
      title: data.title,
      body: data.body,
      target: data.target,
      branchId,
      floorId: data.floorId,
      roomId: data.roomId,
      shiftId: data.shiftId,
      priority: data.priority,
      channel: data.channel,
      imageUrl: data.imageUrl,
      pdfUrl: data.pdfUrl,
      externalLink: data.externalLink,
      actionButtonText: data.actionButtonText,
      destinationPage: data.destinationPage,
      isPinned: data.isPinned,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null
    });

    res.status(200).json({ success: true, message: 'Broadcast announcement sent immediately.' });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Announcements broadcast failed:', err);
    res.status(500).json({ success: false, message: 'Failed to dispatch broadcast announcement.' });
  }
};

/**
 * List scheduled announcements (Admin & Branch Admin only)
 */
export const getScheduledAnnouncements = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const isBranchAdmin = req.user?.role === 'Branch Admin';
    const branchId = req.user?.branchId;

    let sql = `SELECT * FROM scheduled_announcements WHERE tenant_id = $1 AND is_published = false`;
    const params: any[] = [tenantId];

    if (isBranchAdmin) {
      sql += ` AND (branch_id = $2 OR target = 'all')`;
      params.push(branchId);
    }

    sql += ` ORDER BY scheduled_at ASC`;

    const result = await query(sql, params);
    res.status(200).json({ success: true, announcements: result.rows });
  } catch (err) {
    console.error('Fetch scheduled announcements failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve scheduled announcements.' });
  }
};

/**
 * Cancel a scheduled announcement
 */
export const cancelScheduledAnnouncement = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const delRes = await query(
      `DELETE FROM scheduled_announcements 
       WHERE id = $1 AND tenant_id = $2 AND is_published = false
       RETURNING id`,
      [id, tenantId]
    );

    if (delRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Scheduled announcement not found or already published.' });
    }

    res.status(200).json({ success: true, message: 'Scheduled announcement canceled.' });
  } catch (err) {
    console.error('Cancel scheduled announcement failed:', err);
    res.status(500).json({ success: false, message: 'Failed to cancel scheduled announcement.' });
  }
};

/**
 * Get notification analytics reporting (Admin & Branch Admin only)
 */
export const getNotificationAnalytics = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const isBranchAdmin = req.user?.role === 'Branch Admin';
    const branchId = req.user?.branchId;

    let targetClause = '';
    const params: any[] = [tenantId];
    if (isBranchAdmin && branchId) {
      targetClause = ` AND COALESCE(s.branch_id, u.branch_id) = $2`;
      params.push(branchId);
    }

    // Execute analytics queries in parallel for optimal responsiveness
    const [countsRes, categoryRes, priorityRes, branchRes] = await Promise.all([
      // 1. Core Metrics counts
      query(
        `SELECT 
           COUNT(*) as total_sent,
           COUNT(CASE WHEN n.is_read = true THEN 1 END) as read_count,
           COUNT(CASE WHEN n.is_read = false THEN 1 END) as unread_count
         FROM notifications n
         LEFT JOIN students s ON n.student_id = s.id
         LEFT JOIN users u ON n.user_id = u.id
         LEFT JOIN branches b ON b.id = COALESCE(s.branch_id, u.branch_id)
         WHERE b.tenant_id = $1 ${targetClause}`,
        params
      ),
      // 2. Counts grouped by Category
      query(
        `SELECT n.category, COUNT(*) as count
         FROM notifications n
         LEFT JOIN students s ON n.student_id = s.id
         LEFT JOIN users u ON n.user_id = u.id
         LEFT JOIN branches b ON b.id = COALESCE(s.branch_id, u.branch_id)
         WHERE b.tenant_id = $1 ${targetClause}
         GROUP BY n.category`,
        params
      ),
      // 3. Counts grouped by Priority
      query(
        `SELECT n.priority, COUNT(*) as count
         FROM notifications n
         LEFT JOIN students s ON n.student_id = s.id
         LEFT JOIN users u ON n.user_id = u.id
         LEFT JOIN branches b ON b.id = COALESCE(s.branch_id, u.branch_id)
         WHERE b.tenant_id = $1 ${targetClause}
         GROUP BY n.priority`,
        params
      ),
      // 4. Most active branch counts
      query(
        `SELECT b.name as branch_name, COUNT(*) as count
         FROM notifications n
         LEFT JOIN students s ON n.student_id = s.id
         LEFT JOIN users u ON n.user_id = u.id
         JOIN branches b ON b.id = COALESCE(s.branch_id, u.branch_id)
         WHERE b.tenant_id = $1
         GROUP BY b.name
         ORDER BY count DESC
         LIMIT 5`,
        [tenantId]
      ),
    ]);

    const analytics = {
      totalSent: parseInt(countsRes.rows[0].total_sent || '0', 10),
      readCount: parseInt(countsRes.rows[0].read_count || '0', 10),
      unreadCount: parseInt(countsRes.rows[0].unread_count || '0', 10),
      readRate: countsRes.rows[0].total_sent > 0 
        ? Math.round((countsRes.rows[0].read_count / countsRes.rows[0].total_sent) * 100)
        : 0,
      categories: categoryRes.rows.map(r => ({ name: r.category, value: parseInt(r.count, 10) })),
      priorities: priorityRes.rows.map(r => ({ name: r.priority, value: parseInt(r.count, 10) })),
      branches: branchRes.rows.map(r => ({ name: r.branch_name, value: parseInt(r.count, 10) }))
    };

    res.status(200).json({ success: true, analytics });
  } catch (err) {
    console.error('Fetch notification analytics failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve notification analytics.' });
  }
};
