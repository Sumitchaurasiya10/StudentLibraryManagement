import { Request, Response } from 'express';
import { query } from '../config/database';

/**
 * Fetch informational audit events from the activity feed
 */
export const getActivityFeed = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const userRole = req.user?.role;
    const userId = req.user?.id;
    const branchId = req.user?.branchId;

    let sql = '';
    const params: any[] = [];

    if (userRole === 'student') {
      // Students see only their own checked in, checked out, seat assigned, complaints, payments, etc.
      sql = `
        SELECT * FROM activity_feed 
        WHERE student_id = $1 AND tenant_id = $2
        ORDER BY created_at DESC 
        LIMIT 50
      `;
      params.push(userId, tenantId);
    } else {
      // Super Admin sees everything in the tenant; Branch Admin/Employee see only their branch
      const isSuperAdmin = userRole === 'Super Admin';
      
      if (isSuperAdmin) {
        const queryBranchId = req.query.branchId as string;
        if (queryBranchId) {
          sql = `
            SELECT af.*, s.name as student_name, u.name as employee_name 
            FROM activity_feed af
            LEFT JOIN students s ON af.student_id = s.id
            LEFT JOIN users u ON af.user_id = u.id
            WHERE af.tenant_id = $1 AND af.branch_id = $2
            ORDER BY af.created_at DESC 
            LIMIT 100
          `;
          params.push(tenantId, queryBranchId);
        } else {
          sql = `
            SELECT af.*, s.name as student_name, u.name as employee_name 
            FROM activity_feed af
            LEFT JOIN students s ON af.student_id = s.id
            LEFT JOIN users u ON af.user_id = u.id
            WHERE af.tenant_id = $1
            ORDER BY af.created_at DESC 
            LIMIT 100
          `;
          params.push(tenantId);
        }
      } else {
        if (!branchId) {
          return res.status(400).json({ success: false, message: 'Branch assignment is missing.' });
        }
        sql = `
          SELECT af.*, s.name as student_name, u.name as employee_name 
          FROM activity_feed af
          LEFT JOIN students s ON af.student_id = s.id
          LEFT JOIN users u ON af.user_id = u.id
          WHERE af.tenant_id = $1 AND af.branch_id = $2
          ORDER BY af.created_at DESC 
          LIMIT 100
        `;
        params.push(tenantId, branchId);
      }
    }

    const result = await query(sql, params);
    res.status(200).json({ success: true, activities: result.rows });
  } catch (err) {
    console.error('Failed to load activity feed:', err);
    res.status(500).json({ success: false, message: 'Failed to load activity feed.' });
  }
};
