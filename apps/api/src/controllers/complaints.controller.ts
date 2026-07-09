import { Request, Response } from 'express';
import { query } from '../config/database';
import { z } from 'zod';
import { createNotification } from '../services/notification.service';
import { logActivity } from '../services/activity.service';

const createComplaintSchema = z.object({
  studentId: z.string().uuid().optional(),
  title: z.string().min(1, 'Title is required').max(150),
  description: z.string().min(1, 'Description is required'),
});

const updateComplaintSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
  remarks: z.string().optional(),
});

/**
 * Create a new complaint ticket
 */
export const createComplaint = async (req: Request, res: Response) => {
  try {
    const { studentId, title, description } = createComplaintSchema.parse(req.body);
    const userId = req.user?.id;
    const isStudent = req.user?.role === 'student';

    const targetStudentId = isStudent ? userId : studentId;
    if (!targetStudentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required.' });
    }

    const insertRes = await query(
      `INSERT INTO complaints (student_id, title, description, status)
       VALUES ($1, $2, $3, 'open')
       RETURNING *`,
      [targetStudentId, title, description]
    );

    const complaint = insertRes.rows[0];

    // Fetch student and tenant/branch details
    const studentRes = await query(
      `SELECT s.name, s.branch_id, b.tenant_id 
       FROM students s 
       JOIN branches b ON s.branch_id = b.id 
       WHERE s.id = $1`,
      [targetStudentId]
    );

    if (studentRes.rows.length > 0) {
      const studentName = studentRes.rows[0].name;
      const branchId = studentRes.rows[0].branch_id;
      const tenantId = studentRes.rows[0].tenant_id;

      // Find branch admins & employees of this branch
      const branchStaffRes = await query(
        `SELECT id FROM users WHERE branch_id = $1`,
        [branchId]
      );

      // Find Super Admins of this tenant
      const superAdminsRes = await query(
        `SELECT u.id FROM users u 
         JOIN roles r ON u.role_id = r.id 
         WHERE u.tenant_id = $1 AND r.name = 'Super Admin'`,
        [tenantId]
      );

      // Combine recipients
      const recipients = new Set<string>();
      branchStaffRes.rows.forEach(r => recipients.add(r.id));
      superAdminsRes.rows.forEach(r => recipients.add(r.id));

      // Create notification for each recipient
      for (const recipientId of recipients) {
        await createNotification({
          userId: recipientId,
          title: `New Complaint: ${title}`,
          body: `Student ${studentName} raised a complaint: "${description}"`,
          type: 'warning',
          category: 'complaints',
          channel: 'push'
        });
      }
      // Create activity feed record
      await logActivity({
        tenantId: req.tenantId || '',
        branchId,
        studentId: targetStudentId,
        eventType: 'complaint_submitted',
        title: 'Complaint Ticket Raised',
        description: `Student ${studentName} raised a complaint: "${title}"`
      });
    }

    res.status(201).json({
      success: true,
      message: 'Complaint ticket created successfully.',
      complaint
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error creating complaint:', err);
    res.status(500).json({ success: false, message: 'Failed to create complaint ticket.' });
  }
};

/**
 * Fetch complaints based on role scoping
 */
export const getComplaints = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const userRole = req.user?.role;
    const userId = req.user?.id;
    const branchId = req.user?.branchId;

    if (userRole === 'student') {
      const studentComplaints = await query(
        `SELECT c.*, s.name as student_name, s.student_id_card
         FROM complaints c
         JOIN students s ON c.student_id = s.id
         WHERE c.student_id = $1
         ORDER BY c.created_at DESC`,
        [userId]
      );
      return res.status(200).json({ success: true, complaints: studentComplaints.rows });
    }

    const isSuperAdmin = userRole === 'Super Admin';

    if (isSuperAdmin) {
      // Super Admin sees all complaints in tenant
      const allComplaints = await query(
        `SELECT c.*, s.name as student_name, s.student_id_card, b.name as branch_name
         FROM complaints c
         JOIN students s ON c.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1
         ORDER BY c.created_at DESC`,
        [tenantId]
      );
      return res.status(200).json({ success: true, complaints: allComplaints.rows });
    } else {
      // Branch Admin & Employee see only complaints in their assigned branch
      if (!branchId) {
        return res.status(400).json({ success: false, message: 'Branch assignment is missing.' });
      }
      const branchComplaints = await query(
        `SELECT c.*, s.name as student_name, s.student_id_card, b.name as branch_name
         FROM complaints c
         JOIN students s ON c.student_id = s.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND s.branch_id = $2
         ORDER BY c.created_at DESC`,
        [tenantId, branchId]
      );
      return res.status(200).json({ success: true, complaints: branchComplaints.rows });
    }
  } catch (err) {
    console.error('Error fetching complaints:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve complaints.' });
  }
};

/**
 * Update complaint status & resolution remarks
 */
export const updateComplaint = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, remarks } = updateComplaintSchema.parse(req.body);

    const updateRes = await query(
      `UPDATE complaints
       SET status = $1, remarks = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [status, remarks || null, id]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Complaint ticket not found.' });
    }

    const updated = updateRes.rows[0];

    // Create centralized notification (persists to DB + emits socket event)
    await createNotification({
      studentId: updated.student_id,
      title: `Complaint Status: ${status.toUpperCase()}`,
      body: `Your ticket for '${updated.title}' has been updated to ${status}.${remarks ? ` Remarks: ${remarks}` : ''}`,
      type: status === 'resolved' ? 'success' : 'info',
      category: 'complaints',
      channel: 'push'
    });

    // Log Activity Event if resolved
    if (status === 'resolved') {
      await logActivity({
        tenantId: req.tenantId || '',
        studentId: updated.student_id,
        eventType: 'complaint_resolved',
        title: 'Complaint Ticket Resolved',
        description: `Ticket "${updated.title}" was resolved: "${remarks || ''}"`
      });
    }

    res.status(200).json({
      success: true,
      message: 'Complaint ticket status updated successfully.',
      complaint: updated
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating complaint:', err);
    res.status(500).json({ success: false, message: 'Failed to update complaint ticket.' });
  }
};
