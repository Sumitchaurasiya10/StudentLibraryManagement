import { Request, Response } from 'express';
import { query, pool } from '../config/database';
import { z } from 'zod';
import { sendPaymentReceiptEmail } from '../services/notify.service';
import { invalidateStudentCache } from './student.controller';

const studentDataSchema = z.object({
  branchId: z.string().uuid('Invalid Branch ID'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  mobile: z.string().min(10, 'Mobile number must be at least 10 digits'),
  email: z.string().email('Invalid email address').optional().nullable(),
  address: z.string().optional().nullable(),
  aadhaarNumber: z.string().regex(/^\d{12}$/, 'Aadhaar must be exactly 12 digits').optional().nullable(),
  emergencyContact: z.string().min(5, 'Emergency contact number required'),
  assignedSeatId: z.string().uuid('Invalid Seat ID').optional().nullable(),
  assignedShiftId: z.string().uuid('Invalid Shift ID').optional().nullable(),
});

const feeCollectSchema = z.object({
  studentId: z.string().uuid('Invalid Student ID').optional().nullable(),
  studentData: studentDataSchema.optional().nullable(),
  planId: z.string().uuid('Invalid Plan ID'),
  seatTypeId: z.string().uuid('Invalid Seat Type ID').optional().nullable(),
  discount: z.number().nonnegative('Discount must be non-negative').optional().default(0),
  amountPaid: z.number().nonnegative('Amount paid must be non-negative'),
  paymentMode: z.enum(['cash', 'bank_transfer', 'cheque', 'upi', 'card', 'net_banking']),
  remarks: z.string().optional().nullable(),
});

export const collectFee = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = feeCollectSchema.parse(req.body);

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      let student: any;

      if (!data.studentId) {
        if (!data.studentData) {
          throw new Error('Either studentId or studentData must be provided.');
        }

        if (req.user?.branchId) {
          data.studentData.branchId = req.user.branchId;
        }

        // Validate branch belongs to tenant
        const branchCheck = await dbClient.query(
          'SELECT id FROM branches WHERE id = $1 AND tenant_id = $2',
          [data.studentData.branchId, req.tenantId]
        );
        if (branchCheck.rows.length === 0) {
          throw new Error('Unauthorized or invalid branch selection.');
        }

        // 1. Generate customized Student ID Card number (e.g. STU-2026-XXXX) with collision protection
        const year = new Date().getFullYear();
        const prefix = `STU-${year}-`;
        const existingCardsRes = await dbClient.query(
          "SELECT student_id_card FROM students WHERE student_id_card LIKE $1 ORDER BY student_id_card DESC LIMIT 100",
          [`${prefix}%`]
        );
        let maxNum = 0;
        if (existingCardsRes.rows.length > 0) {
          for (const row of existingCardsRes.rows) {
            const numPart = parseInt(row.student_id_card.replace(prefix, ''), 10);
            if (!isNaN(numPart) && numPart > maxNum) {
              maxNum = numPart;
            }
          }
        }
        let studentIdCard = '';
        let nextNum = maxNum + 1;
        while (true) {
          const candidate = `${prefix}${nextNum.toString().padStart(4, '0')}`;
          const check = await dbClient.query(
            'SELECT id FROM students WHERE student_id_card = $1',
            [candidate]
          );
          if (check.rows.length === 0) {
            studentIdCard = candidate;
            break;
          }
          nextNum++;
        }

        // 2. Reserve / occupy seat if assigned
        if (data.studentData.assignedSeatId) {
          const seatCheck = await dbClient.query(
            `SELECT id, status FROM seats WHERE id = $1 AND status = 'available'`,
            [data.studentData.assignedSeatId]
          );
          if (seatCheck.rows.length === 0) {
            throw new Error('Selected seat is not available or does not exist.');
          }

          // Occupy seat
          await dbClient.query(
            `UPDATE seats SET status = 'occupied' WHERE id = $1`,
            [data.studentData.assignedSeatId]
          );
        }

        // 3. Insert Student record
        const studentInsertResult = await dbClient.query(
          `INSERT INTO students (
             branch_id, student_id_card, name, mobile, email, address, 
             aadhaar_number, emergency_contact, assigned_seat_id, assigned_shift_id, status
           ) 
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active')
           RETURNING *`,
          [
            data.studentData.branchId,
            studentIdCard,
            data.studentData.name,
            data.studentData.mobile,
            data.studentData.email || null,
            data.studentData.address || null,
            data.studentData.aadhaarNumber || null,
            data.studentData.emergencyContact,
            data.studentData.assignedSeatId || null,
            data.studentData.assignedShiftId || null,
          ]
        );
        student = studentInsertResult.rows[0];

        if (data.studentData.assignedSeatId && data.studentData.assignedShiftId) {
          await dbClient.query(
            `INSERT INTO seat_allocations (student_id, seat_id, shift_id, start_date, status)
             VALUES ($1, $2, $3, CURRENT_DATE, 'active')`,
            [student.id, data.studentData.assignedSeatId, data.studentData.assignedShiftId]
          );
        }
      } else {
        // Fetch existing Student details
        const params = [data.studentId, req.tenantId];
        let querySql = `
           SELECT s.id, s.name, s.email, s.student_id_card, s.assigned_seat_id, s.branch_id, b.tenant_id 
           FROM students s
           JOIN branches b ON s.branch_id = b.id
           WHERE s.id = $1 AND b.tenant_id = $2
        `;
        if (req.user?.branchId) {
          querySql += ` AND s.branch_id = $3`;
          params.push(req.user.branchId);
        }
        const studentResult = await dbClient.query(querySql, params);

        if (studentResult.rows.length === 0) {
          throw new Error('Student profile not found or unauthorized.');
        }
        student = studentResult.rows[0];
      }

      // 2. Fetch Subscription Plan details
      const planResult = await dbClient.query(
        `SELECT id, name, duration_months, price 
         FROM plans 
         WHERE id = $1 AND tenant_id = $2`,
        [data.planId, req.tenantId]
      );

      if (planResult.rows.length === 0) {
        throw new Error('Selected pricing plan not found.');
      }
      const plan = planResult.rows[0];

      // 3. Resolve Seat Type Pricing (Explicit vs Assigned)
      let seatTypePrice = 0;
      let selectedSeatTypeId: string | null = null;

      if (data.seatTypeId) {
        const seatTypeResult = await dbClient.query(
          `SELECT id, base_price FROM seat_types WHERE id = $1 AND tenant_id = $2`,
          [data.seatTypeId, req.tenantId]
        );
        if (seatTypeResult.rows.length > 0) {
          seatTypePrice = Number(seatTypeResult.rows[0].base_price);
          selectedSeatTypeId = seatTypeResult.rows[0].id;
        }
      } else if (student.assigned_seat_id) {
        const studentSeatTypeResult = await dbClient.query(
          `SELECT st.id, st.base_price FROM seats se
           JOIN seat_types st ON se.seat_type_id = st.id
           WHERE se.id = $1`,
          [student.assigned_seat_id]
        );
        if (studentSeatTypeResult.rows.length > 0) {
          seatTypePrice = Number(studentSeatTypeResult.rows[0].base_price);
          selectedSeatTypeId = studentSeatTypeResult.rows[0].id;
        }
      }

      // 4. Calculate start/end dates for subscription
      // Find latest subscription to see if we append
      const latestSubResult = await dbClient.query(
        `SELECT end_date FROM student_subscriptions 
         WHERE student_id = $1 AND status IN ('active', 'pending') 
         ORDER BY end_date DESC LIMIT 1`,
        [student.id]
      );

      let startDate = new Date();
      if (latestSubResult.rows.length > 0) {
        const latestEndDate = new Date(latestSubResult.rows[0].end_date);
        // If latest subscription ends in the future, start the next one the day after
        if (latestEndDate > startDate) {
          startDate = new Date(latestEndDate);
          startDate.setDate(startDate.getDate() + 1);
        }
      }

      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + plan.duration_months);

      // 5. Create Student Subscription record with discount and seat details
      const discountAmount = data.discount || 0;
      const totalAmount = Number(plan.price) + (seatTypePrice * plan.duration_months) - discountAmount;
      const dueAmount = Math.max(0, totalAmount - data.amountPaid);

      const subResult = await dbClient.query(
        `INSERT INTO student_subscriptions (student_id, plan_id, seat_type_id, start_date, end_date, due_amount, discount_amount, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
         RETURNING *`,
        [student.id, plan.id, selectedSeatTypeId, startDate, endDate, dueAmount, discountAmount]
      );
      const subscription = subResult.rows[0];

      // 5. Generate transaction ID and create Payment log
      const transactionId = `TXN-MAN-${Date.now().toString().slice(-8)}`;
      const paymentResult = await dbClient.query(
        `INSERT INTO payments (subscription_id, transaction_id, amount, payment_mode, payment_status, collected_by, remarks)
         VALUES ($1, $2, $3, $4, 'completed', $5, $6)
         RETURNING *`,
        [subscription.id, transactionId, data.amountPaid, data.paymentMode, req.user?.id || null, data.remarks || null]
      );

      // 6. Update student status to active
      await dbClient.query(
        `UPDATE students SET status = 'active' WHERE id = $1`,
        [student.id]
      );

      // 7. Enforce occupied status on seat if assigned
      if (student.assigned_seat_id) {
        await dbClient.query(
          `UPDATE seats SET status = 'occupied' WHERE id = $1`,
          [student.assigned_seat_id]
        );
      }

      await dbClient.query('COMMIT');
      invalidateStudentCache(req.tenantId);

      // Dispatch automated receipt confirmation email asynchronously
      if (student.email) {
        // Run async without blocking response
        sendPaymentReceiptEmail(student.email, {
          invoiceNumber: transactionId,
          studentName: student.name,
          studentIdCard: student.student_id_card,
          planName: plan.name,
          amountPaid: data.amountPaid,
          dueAmount,
          paymentMode: data.paymentMode,
          endDate: endDate.toISOString().split('T')[0]
        }).catch((err) => console.error('Failed to dispatch invoice receipt email asynchronously:', err));
      }

      res.status(200).json({
        success: true,
        message: 'Fee collected and receipt generated.',
        subscription,
        payment: paymentResult.rows[0],
      });
    } catch (txErr: any) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error collecting fee:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to collect payment.' });
  }
};

export const getInvoices = async (req: Request, res: Response) => {
  try {
    let result;
    if (req.user?.branchId) {
      result = await query(
        `SELECT p.*, s.name as student_name, s.student_id_card, s.branch_id as branch_id, pl.name as plan_name, pl.price as plan_price,
                ss.discount_amount, ss.due_amount, ss.start_date, ss.end_date,
                st.name as seat_type_name, st.base_price as seat_type_price,
                se.seat_number,
                CASE 
                  WHEN p.collected_by IS NULL THEN 'self'
                  ELSE (
                    SELECT 
                      CASE 
                        WHEN ro.name IN ('Super Admin', 'Branch Admin') THEN 'branch admin'
                        ELSE 'employee'
                      END
                    FROM users u
                    JOIN roles ro ON u.role_id = ro.id
                    WHERE u.id = p.collected_by
                  )
                END as payment_source
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         JOIN plans pl ON ss.plan_id = pl.id
         LEFT JOIN seat_types st ON ss.seat_type_id = st.id
         LEFT JOIN seats se ON s.assigned_seat_id = se.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1 AND s.branch_id = $2
         ORDER BY p.payment_date DESC
         LIMIT 50`,
        [req.tenantId, req.user.branchId]
      );
    } else {
      result = await query(
        `SELECT p.*, s.name as student_name, s.student_id_card, s.branch_id as branch_id, pl.name as plan_name, pl.price as plan_price,
                ss.discount_amount, ss.due_amount, ss.start_date, ss.end_date,
                st.name as seat_type_name, st.base_price as seat_type_price,
                se.seat_number,
                CASE 
                  WHEN p.collected_by IS NULL THEN 'self'
                  ELSE (
                    SELECT 
                      CASE 
                        WHEN ro.name IN ('Super Admin', 'Branch Admin') THEN 'branch admin'
                        ELSE 'employee'
                      END
                    FROM users u
                    JOIN roles ro ON u.role_id = ro.id
                    WHERE u.id = p.collected_by
                  )
                END as payment_source
         FROM payments p
         JOIN student_subscriptions ss ON p.subscription_id = ss.id
         JOIN students s ON ss.student_id = s.id
         JOIN plans pl ON ss.plan_id = pl.id
         LEFT JOIN seat_types st ON ss.seat_type_id = st.id
         LEFT JOIN seats se ON s.assigned_seat_id = se.id
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $1
         ORDER BY p.payment_date DESC
         LIMIT 50`,
        [req.tenantId]
      );
    }

    res.status(200).json({
      success: true,
      invoices: result.rows
    });
  } catch (err) {
    console.error('Error fetching invoices:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch transaction logs.' });
  }
};

const payDueSchema = z.object({
  subscriptionId: z.string().uuid('Invalid Subscription ID'),
  amountPaid: z.number().positive('Amount paid must be greater than 0'),
  paymentMode: z.enum(['cash', 'bank_transfer', 'cheque', 'upi', 'card', 'net_banking']),
  remarks: z.string().optional().nullable(),
});

export const payDue = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = payDueSchema.parse(req.body);
    const dbClient = await client.connect();

    try {
      await dbClient.query('BEGIN');

      // 1. Fetch subscription details and check tenant permissions
      const subResult = await dbClient.query(
        `SELECT ss.*, s.name as student_name, s.student_id_card, s.email, pl.name as plan_name, b.tenant_id
         FROM student_subscriptions ss
         JOIN students s ON ss.student_id = s.id
         JOIN plans pl ON ss.plan_id = pl.id
         JOIN branches b ON s.branch_id = b.id
         WHERE ss.id = $1 AND b.tenant_id = $2`,
        [data.subscriptionId, req.tenantId]
      );

      if (subResult.rows.length === 0) {
        throw new Error('Subscription record not found or unauthorized.');
      }

      const subscription = subResult.rows[0];
      const currentDue = Number(subscription.due_amount) || 0;

      if (currentDue <= 0) {
        throw new Error('This subscription has no remaining due balance.');
      }

      const newDueAmount = Math.max(0, currentDue - data.amountPaid);

      // 2. Update subscription due_amount
      await dbClient.query(
        `UPDATE student_subscriptions 
         SET due_amount = $1 
         WHERE id = $2`,
        [newDueAmount, subscription.id]
      );

      // 3. Create payment log
      const transactionId = `TXN-DUE-${Date.now().toString().slice(-8)}`;
      const paymentResult = await dbClient.query(
        `INSERT INTO payments (subscription_id, transaction_id, amount, payment_mode, payment_status, collected_by, remarks)
         VALUES ($1, $2, $3, $4, 'completed', $5, $6)
         RETURNING *`,
        [subscription.id, transactionId, data.amountPaid, data.paymentMode, req.user?.id || null, data.remarks || 'Due payment collection']
      );

      await dbClient.query('COMMIT');
      invalidateStudentCache(req.tenantId);

      // Dispatch async receipt email
      if (subscription.email) {
        sendPaymentReceiptEmail(subscription.email, {
          invoiceNumber: transactionId,
          studentName: subscription.student_name,
          studentIdCard: subscription.student_id_card,
          planName: `${subscription.plan_name} (Due Settlement)`,
          amountPaid: data.amountPaid,
          dueAmount: newDueAmount,
          paymentMode: data.paymentMode,
          endDate: new Date(subscription.end_date).toISOString().split('T')[0]
        }).catch((err) => console.error('Failed to dispatch due payment receipt email:', err));
      }

      res.status(200).json({
        success: true,
        message: 'Remaining balance payment recorded successfully.',
        newDueAmount,
        payment: paymentResult.rows[0],
      });
    } catch (txErr: any) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error paying due amount:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to process due payment.' });
  }
};
