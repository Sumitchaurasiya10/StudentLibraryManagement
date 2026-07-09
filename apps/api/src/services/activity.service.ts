import { query } from '../config/database';

interface LogActivityParams {
  tenantId: string;
  branchId?: string | null;
  studentId?: string | null;
  userId?: string | null;
  eventType: string;
  title: string;
  description: string;
  metadata?: any;
}

/**
 * Logs an informational business event in the activity feed database
 */
export const logActivity = async (params: LogActivityParams) => {
  try {
    const {
      tenantId,
      branchId = null,
      studentId = null,
      userId = null,
      eventType,
      title,
      description,
      metadata = null
    } = params;

    // Resolve branch_id if studentId is passed but branchId is not
    let resolvedBranchId = branchId;
    if (!resolvedBranchId && studentId) {
      const studentRes = await query('SELECT branch_id FROM students WHERE id = $1', [studentId]);
      if (studentRes.rows.length > 0) {
        resolvedBranchId = studentRes.rows[0].branch_id;
      }
    }

    // Resolve branch_id if userId is passed but branchId is not
    if (!resolvedBranchId && userId) {
      const userRes = await query('SELECT branch_id FROM users WHERE id = $1', [userId]);
      if (userRes.rows.length > 0) {
        resolvedBranchId = userRes.rows[0].branch_id;
      }
    }

    await query(
      `INSERT INTO activity_feed (tenant_id, branch_id, student_id, user_id, event_type, title, description, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [tenantId, resolvedBranchId, studentId, userId, eventType, title, description, metadata ? JSON.stringify(metadata) : null]
    );
  } catch (err) {
    console.error('Failed to log activity event:', err);
  }
};
