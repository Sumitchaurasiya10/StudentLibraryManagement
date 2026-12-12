import { Request, Response } from 'express';
import { query, pool, acquireManagedClient } from '../config/database';
import { z } from 'zod';
import { sendPaymentReceiptEmail } from '../services/notify.service';
import bcrypt from 'bcryptjs';
import { emitToUser } from '../services/socket.service';
import { createNotification } from '../services/notification.service';

const STUDENT_PAYMENT_RECEIPTS_CTE = `
  WITH student_payment_records AS (
    SELECT
      COALESCE(r.id, p.id) AS id,
      p.id AS payment_id,
      r.id AS receipt_id,
      COALESCE(r.receipt_number, p.transaction_id) AS receipt_number,
      p.transaction_id,
      p.subscription_id,
      COALESCE(p.payment_date, r.payment_date) AS payment_date,
      p.amount,
      p.amount AS transaction_amount,
      COALESCE(p.payment_mode, r.payment_method) AS payment_mode,
      COALESCE(r.payment_method, p.payment_mode) AS payment_method,
      p.payment_status,
      p.remarks,
      p.collected_by,
      r.receipt_pdf_url,
      s.name AS student_name,
      s.student_id_card,
      b.id AS branch_id,
      b.name AS branch_name,
      b.address AS branch_address,
      b.contact_number AS branch_contact,
      t.contact_email AS support_email,
      pl.name AS plan_name,
      pl.duration_months,
      pl.price AS plan_price,
      ss.start_date,
      ss.end_date,
      COALESCE(ss.discount_amount, 0) AS discount_amount,
      COALESCE(ss.due_amount, 0) AS due_amount,
      COALESCE(ss.fine_amount, 0) AS fine_amount,
      ss.seat_type_id AS addon_seat_type_id,
      st.name AS seat_type_name,
      st.base_price AS seat_type_price,
      st.has_locker AS seat_type_has_locker,
      st.is_premium AS seat_type_is_premium,
      se.seat_number AS assigned_seat_number,
      COALESCE(st.name, ast.name) AS resolved_seat_type_name,
      COUNT(*) OVER (PARTITION BY p.subscription_id) AS subscription_payment_count,
      COALESCE(
        SUM(CASE WHEN p.payment_status NOT IN ('failed', 'refunded') THEN p.amount ELSE 0 END)
          OVER (PARTITION BY p.subscription_id),
        0
      ) AS subscription_total_paid,
      COALESCE(
        SUM(CASE WHEN p.payment_status NOT IN ('failed', 'refunded') THEN p.amount ELSE 0 END)
          OVER (PARTITION BY p.subscription_id ORDER BY p.payment_date ASC, p.id ASC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW),
        0
      ) AS cumulative_paid_at_txn,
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
      END AS payment_source
    FROM payments p
    JOIN student_subscriptions ss ON p.subscription_id = ss.id
    JOIN students s ON ss.student_id = s.id
    JOIN branches b ON s.branch_id = b.id
    LEFT JOIN tenants t ON b.tenant_id = t.id
    JOIN plans pl ON ss.plan_id = pl.id
    LEFT JOIN seat_types st ON ss.seat_type_id = st.id
    LEFT JOIN seats se ON s.assigned_seat_id = se.id
    LEFT JOIN seat_types ast ON se.seat_type_id = ast.id
    LEFT JOIN receipts r ON r.payment_id = p.id
    WHERE ss.student_id = $1
  )
`;

/**
 * Fetch Student Dashboard Data
 */
export const getStudentDashboard = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized access.' });
    }

    const studentRes = await query(
      `SELECT s.id, s.student_id_card, s.name, s.mobile, s.email, s.address, s.emergency_contact, s.status, s.admission_date, s.branch_id,
              b.name as branch_name, b.address as branch_address, b.contact_number as branch_contact,
              se.seat_number, se.status as seat_status, st.id as seat_type_id, st.name as seat_type, COALESCE(st.base_price, 0) as seat_type_price, st.has_locker,
              sh.name as shift_name, sh.start_time, sh.end_time,
              f.name as floor_name, r.name as room_name
       FROM students s
       LEFT JOIN branches b ON s.branch_id = b.id
       LEFT JOIN seats se ON s.assigned_seat_id = se.id
       LEFT JOIN seat_types st ON se.seat_type_id = st.id
       LEFT JOIN rooms r ON se.room_id = r.id
       LEFT JOIN floors f ON r.floor_id = f.id
       LEFT JOIN shifts sh ON s.assigned_shift_id = sh.id
       WHERE s.id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const student = studentRes.rows[0];

    // 2. Fetch Subscription status and complete history
    const subsRes = await query(
      `SELECT ss.*, p.name as plan_name, p.duration_months, p.price as plan_price, st.name as seat_type_name
       FROM student_subscriptions ss
       JOIN plans p ON ss.plan_id = p.id
       LEFT JOIN seat_types st ON ss.seat_type_id = st.id
       WHERE ss.student_id = $1
       ORDER BY ss.created_at DESC`,
      [studentId]
    );
    const rawActiveSub = subsRes.rows.find(s => s.status === 'active') || subsRes.rows[0] || null;
    const subscriptions = subsRes.rows;

    // 3. Fetch Payments history with full receipt & breakdown details
    const paymentsRes = await query(
      `${STUDENT_PAYMENT_RECEIPTS_CTE}
       SELECT *
       FROM student_payment_records
       ORDER BY payment_date DESC`,
      [studentId]
    );

    const activeSubscription = rawActiveSub
      ? {
          ...rawActiveSub,
          latest_payment_status:
            paymentsRes.rows.find((p: any) => p.subscription_id === rawActiveSub.id)?.payment_status ||
            (Number(rawActiveSub.due_amount || 0) > 0 ? 'pending' : 'completed'),
        }
      : null;

    // 4. Fetch Attendance history
    const attendanceRes = await query(
      `SELECT *, check_in_time AS check_in, check_out_time AS check_out 
       FROM attendance_sessions 
       WHERE student_id = $1 
       ORDER BY check_in_time DESC LIMIT 30`,
      [studentId]
    );

    // 5. Fetch Complaints
    const complaintsRes = await query(
      `SELECT * FROM complaints 
       WHERE student_id = $1 
       ORDER BY created_at DESC`,
      [studentId]
    );

    // 6. Fetch Notifications (non-archived, unexpired, pinned first)
    const notificationsRes = await query(
      `SELECT * FROM notifications 
       WHERE student_id = $1
         AND COALESCE(is_archived, false) = false
         AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY COALESCE(is_pinned, false) DESC, created_at DESC LIMIT 10`,
      [studentId]
    );

    res.status(200).json({
      success: true,
      student,
      activeSubscription,
      subscriptions,
      payments: paymentsRes.rows,
      attendance: attendanceRes.rows,
      complaints: complaintsRes.rows,
      notifications: notificationsRes.rows,
    });
  } catch (err) {
    console.error('Error loading student portal:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve portal dashboard.' });
  }
};

// Shared calendar-safe helpers for membership validity computation
const toLocalCalendarDate = (input?: Date | string | null): Date => {
  if (!input) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (typeof input === 'string') {
    const m = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
  }
  const d = new Date(input);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

const formatLocalYmd = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const addMonthsClamped = (base: Date, months: number): Date => {
  const targetMonthIndex = base.getMonth() + months;
  const targetYear = base.getFullYear() + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(base.getDate(), lastDayOfTargetMonth);
  return new Date(targetYear, normalizedMonth, clampedDay);
};

class RenewalBusinessError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

type DbQueryFn = (text: string, params?: any[]) => Promise<{ rows: any[] }>;

interface RenewalQuoteParams {
  queryFn: DbQueryFn;
  studentId: string;
  tenantId?: string | null;
  planId?: string | null;
  seatTypeId?: string | null;
}

/**
 * Single authoritative renewal quote calculator shared by GET /renewal-preview and POST /renew.
 */
const computeRenewalQuote = async ({
  queryFn,
  studentId,
  tenantId,
  planId,
  seatTypeId,
}: RenewalQuoteParams) => {
  const studentRes = await queryFn(
    `SELECT s.id, s.name, s.email, s.student_id_card, s.assigned_seat_id, s.branch_id,
            b.name AS branch_name, b.tenant_id,
            se.seat_number, se.seat_type_id AS assigned_seat_type_id,
            st.name AS assigned_seat_type_name, COALESCE(st.base_price, 0) AS assigned_seat_type_price
     FROM students s
     JOIN branches b ON s.branch_id = b.id
     LEFT JOIN seats se ON s.assigned_seat_id = se.id
     LEFT JOIN seat_types st ON se.seat_type_id = st.id
     WHERE s.id = $1`,
    [studentId]
  );

  if (studentRes.rows.length === 0) {
    throw new RenewalBusinessError(404, 'Student profile not found.');
  }

  const student = studentRes.rows[0];
  if (tenantId && student.tenant_id !== tenantId) {
    throw new RenewalBusinessError(403, 'Unauthorized tenant access.');
  }
  const effectiveTenantId = student.tenant_id;

  // Fetch plans scoped to tenant
  const plansRes = await queryFn(
    `SELECT id, name, duration_months, price
     FROM plans
     WHERE tenant_id = $1
     ORDER BY duration_months ASC, price ASC`,
    [effectiveTenantId]
  );
  const plans = plansRes.rows;

  // Fetch latest / active subscription
  const subsRes = await queryFn(
    `SELECT ss.id, ss.plan_id, ss.seat_type_id, ss.start_date, ss.end_date, ss.due_amount, ss.status,
            p.name AS plan_name
     FROM student_subscriptions ss
     JOIN plans p ON ss.plan_id = p.id
     WHERE ss.student_id = $1
     ORDER BY CASE WHEN ss.status = 'active' THEN 0 ELSE 1 END, ss.end_date DESC, ss.created_at DESC`,
    [studentId]
  );
  const currentSubscription = subsRes.rows.find((s) => s.status === 'active') || subsRes.rows[0] || null;

  // Resolve plan (requested planId, or match current subscription plan, or first catalog plan)
  let selectedPlan = null;
  if (planId) {
    selectedPlan = plans.find((p) => p.id === planId) || null;
    if (!selectedPlan) {
      throw new RenewalBusinessError(404, 'Selected pricing plan was not found for your library.');
    }
  } else if (currentSubscription) {
    selectedPlan =
      plans.find((p) => p.id === currentSubscription.plan_id || p.name === currentSubscription.plan_name) ||
      plans[0] ||
      null;
  } else {
    selectedPlan = plans[0] || null;
  }

  if (!selectedPlan) {
    throw new RenewalBusinessError(404, 'No membership plans are currently configured.');
  }

  // Fetch seat types alongside real branch-specific availability
  const seatTypesRes = await queryFn(
    `SELECT
       st.id,
       st.name,
       st.base_price,
       st.has_locker,
       st.is_premium,
       COALESCE(bs.available_seats_count, 0)::int AS available_seats_count,
       COALESCE(bs.total_branch_seats_count, 0)::int AS total_branch_seats_count
     FROM seat_types st
     LEFT JOIN (
       SELECT
         se.seat_type_id,
         COUNT(CASE WHEN se.status = 'available' THEN 1 END)::int AS available_seats_count,
         COUNT(*)::int AS total_branch_seats_count
       FROM seats se
       JOIN rooms rm ON se.room_id = rm.id
       JOIN floors f ON rm.floor_id = f.id
       WHERE f.branch_id = $2
       GROUP BY se.seat_type_id
     ) bs ON bs.seat_type_id = st.id
     WHERE st.tenant_id = $1
     ORDER BY st.base_price ASC, st.name ASC`,
    [effectiveTenantId, student.branch_id]
  );

  const currentSeatTypeId: string | null =
    student.assigned_seat_type_id || currentSubscription?.seat_type_id || null;

  const availableSeatTypes = seatTypesRes.rows
    .filter((st) => st.available_seats_count > 0 || st.id === currentSeatTypeId)
    .map((st) => ({
      id: st.id,
      name: st.name,
      base_price: Number(st.base_price || 0),
      has_locker: Boolean(st.has_locker),
      is_premium: Boolean(st.is_premium),
      availableSeatsCount: Number(st.available_seats_count || 0),
      totalBranchSeatsCount: Number(st.total_branch_seats_count || 0),
      isCurrent: st.id === currentSeatTypeId,
    }));

  // Resolve requested vs current seat type with branch availability validation
  const requestedSeatTypeId = seatTypeId && String(seatTypeId).trim() !== '' ? String(seatTypeId).trim() : null;
  let resolvedSeatTypeId: string | null = null;
  let resolvedSeatTypeName = 'General Admission';
  let seatMonthlyRate = 0;

  if (requestedSeatTypeId) {
    const matchedAll = seatTypesRes.rows.find((st) => st.id === requestedSeatTypeId);
    if (!matchedAll) {
      throw new RenewalBusinessError(404, 'Selected seat type was not found for your library.');
    }
    const isPermitted = matchedAll.id === currentSeatTypeId || Number(matchedAll.available_seats_count || 0) > 0;
    if (!isPermitted) {
      throw new RenewalBusinessError(
        400,
        `Seat type "${matchedAll.name}" currently has no available seats at ${student.branch_name}.`
      );
    }
    resolvedSeatTypeId = matchedAll.id;
    resolvedSeatTypeName = matchedAll.name;
    seatMonthlyRate = Number(matchedAll.base_price || 0);
  } else if (currentSeatTypeId) {
    const matchedCurrent = seatTypesRes.rows.find((st) => st.id === currentSeatTypeId);
    resolvedSeatTypeId = currentSeatTypeId;
    resolvedSeatTypeName = matchedCurrent?.name || student.assigned_seat_type_name || 'Current Seat';
    seatMonthlyRate = Number(matchedCurrent?.base_price ?? student.assigned_seat_type_price ?? 0);
  }

  // Sum all outstanding dues across existing student subscriptions
  const duesRes = await queryFn(
    `SELECT COALESCE(SUM(due_amount), 0) AS total_dues
     FROM student_subscriptions
     WHERE student_id = $1 AND due_amount > 0`,
    [studentId]
  );
  const outstandingDues = Number(duesRes.rows[0]?.total_dues || 0);

  const durationMonths = Math.max(1, Number(selectedPlan.duration_months || 1));
  const planFee = Number(selectedPlan.price || 0);
  const seatCharges = seatMonthlyRate * durationMonths;
  const discountAmount = 0;
  const taxAmount = 0;
  const totalPayable = Math.max(0, planFee + seatCharges + outstandingDues - discountAmount + taxAmount);

  // Membership validity calculation (preserve remaining active days cleanly)
  const today = toLocalCalendarDate();
  let startDate = today;
  const activeSubs = subsRes.rows.filter((s) => s.status === 'active');
  if (activeSubs.length > 0) {
    // subsRes is already ordered by end_date DESC
    const latestEnd = toLocalCalendarDate(activeSubs[0].end_date);
    if (latestEnd >= today) {
      startDate = new Date(latestEnd.getFullYear(), latestEnd.getMonth(), latestEnd.getDate() + 1);
    }
  }
  const endDate = addMonthsClamped(startDate, durationMonths);

  const currentEndDate = currentSubscription?.end_date ? toLocalCalendarDate(currentSubscription.end_date) : null;
  const isCurrentlyActive = Boolean(
    currentSubscription?.status === 'active' && currentEndDate && currentEndDate >= today
  );

  return {
    student,
    selectedPlan,
    plans: plans.map((p) => ({
      ...p,
      duration_months: Number(p.duration_months || 1),
      price: Number(p.price || 0),
    })),
    seatTypes: availableSeatTypes,
    currentAssignment: {
      seatId: student.assigned_seat_id || null,
      seatNumber: student.seat_number || null,
      seatTypeId: currentSeatTypeId,
      seatTypeName: student.assigned_seat_type_name || (availableSeatTypes.find((s) => s.isCurrent)?.name ?? null),
      seatTypePrice: Number(student.assigned_seat_type_price || 0),
      branchId: student.branch_id,
      branchName: student.branch_name,
    },
    currentSubscription: currentSubscription
      ? {
          id: currentSubscription.id,
          planId: currentSubscription.plan_id,
          planName: currentSubscription.plan_name,
          seatTypeId: currentSubscription.seat_type_id || null,
          startDate: formatLocalYmd(toLocalCalendarDate(currentSubscription.start_date)),
          endDate: formatLocalYmd(toLocalCalendarDate(currentSubscription.end_date)),
          isActive: isCurrentlyActive,
        }
      : null,
    pricingBreakdown: {
      planId: selectedPlan.id,
      planName: selectedPlan.name,
      durationMonths,
      membershipFee: planFee,
      seatTypeId: resolvedSeatTypeId,
      seatTypeName: resolvedSeatTypeName,
      seatMonthlyRate,
      seatCharges,
      outstandingDues,
      discountAmount,
      taxAmount,
      totalPayable,
      isRetainingSeat: Boolean(
        student.assigned_seat_id &&
          (!requestedSeatTypeId || requestedSeatTypeId === student.assigned_seat_type_id)
      ),
    },
    validity: {
      startDate: formatLocalYmd(startDate),
      endDate: formatLocalYmd(endDate),
      durationMonths,
      startDateObj: startDate,
      endDateObj: endDate,
    },
    paymentMethods: [
      { id: 'upi', label: 'UPI', description: 'GPay, PhonePe, Paytm' },
      { id: 'card', label: 'Card', description: 'Debit / Credit Card' },
      { id: 'net_banking', label: 'NetBanking', description: 'All major banks' },
    ],
  };
};

/**
 * Fetch Authoritative Renewal Options, Availability & Price Breakdown
 * GET /api/v1/student-portal/renewal-preview?planId=...&seatTypeId=...
 */
export const getRenewalPreview = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const planId = typeof req.query.planId === 'string' && req.query.planId.trim() ? req.query.planId.trim() : null;
    const seatTypeId =
      typeof req.query.seatTypeId === 'string' && req.query.seatTypeId.trim() ? req.query.seatTypeId.trim() : null;

    const quote = await computeRenewalQuote({
      queryFn: query,
      studentId,
      tenantId: req.tenantId || null,
      planId,
      seatTypeId,
    });

    res.status(200).json({
      success: true,
      plans: quote.plans,
      seatTypes: quote.seatTypes,
      currentAssignment: quote.currentAssignment,
      currentSubscription: quote.currentSubscription,
      pricingBreakdown: quote.pricingBreakdown,
      validity: {
        startDate: quote.validity.startDate,
        endDate: quote.validity.endDate,
        durationMonths: quote.validity.durationMonths,
      },
      paymentMethods: quote.paymentMethods,
    });
  } catch (err: any) {
    if (err instanceof RenewalBusinessError) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    console.error('Renewal preview failed:', err);
    res.status(500).json({ success: false, message: 'Failed to load renewal pricing preview.' });
  }
};

/**
 * Process Online Plan Renewal
 */
const renewSchema = z.object({
  planId: z.string().uuid('Invalid Plan ID'),
  seatTypeId: z.string().uuid('Invalid Seat Type ID').optional().nullable(),
  paymentMode: z.enum(['upi', 'card', 'net_banking']),
  idempotencyKey: z.string().min(6).max(80).optional(),
  expectedTotal: z.number().nonnegative().optional(),
});

export const renewPlanOnline = async (req: Request, res: Response) => {
  let managedHandle: Awaited<ReturnType<typeof acquireManagedClient>> | null = null;
  let txFailed = false;
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { planId, seatTypeId, paymentMode, idempotencyKey, expectedTotal } = renewSchema.parse(req.body);

    managedHandle = await acquireManagedClient('renewPlanOnline');
    const dbClient = managedHandle.client;

    try {
      await dbClient.query('BEGIN');

      // Serialize concurrent renewal submissions per student row to block duplicate charges
      await dbClient.query(`SELECT id FROM students WHERE id = $1 FOR UPDATE`, [studentId]);

      if (idempotencyKey) {
        const refMarker = `[ref:${idempotencyKey}]`;
        const dupRes = await dbClient.query(
          `SELECT p.*, r.receipt_number,
                  ss.id AS sub_id, ss.student_id AS sub_student_id, ss.plan_id AS sub_plan_id,
                  ss.seat_type_id AS sub_seat_type_id, ss.start_date AS sub_start_date,
                  ss.end_date AS sub_end_date, ss.due_amount AS sub_due_amount, ss.status AS sub_status
           FROM payments p
           JOIN student_subscriptions ss ON p.subscription_id = ss.id
           LEFT JOIN receipts r ON r.payment_id = p.id
           WHERE ss.student_id = $1 AND p.remarks LIKE $2 AND p.payment_status = 'completed'
           ORDER BY p.payment_date DESC LIMIT 1`,
          [studentId, `%${refMarker}%`]
        );

        if (dupRes.rows.length > 0) {
          const existing = dupRes.rows[0];
          await dbClient.query('COMMIT');
          return res.status(200).json({
            success: true,
            duplicatePrevented: true,
            message: 'Renewal payment already confirmed.',
            subscription: {
              id: existing.sub_id,
              student_id: existing.sub_student_id,
              plan_id: existing.sub_plan_id,
              seat_type_id: existing.sub_seat_type_id,
              start_date: existing.sub_start_date,
              end_date: existing.sub_end_date,
              due_amount: existing.sub_due_amount,
              status: existing.sub_status,
            },
            payment: existing,
            receiptNumber: existing.receipt_number,
            totalPaid: Number(existing.amount || 0),
            isSimulated: process.env.NODE_ENV !== 'production',
          });
        }
      }

      const quote = await computeRenewalQuote({
        queryFn: (text, params) => dbClient.query(text, params),
        studentId,
        tenantId: req.tenantId || null,
        planId,
        seatTypeId: seatTypeId ?? null,
      });

      const {
        student,
        selectedPlan: plan,
        pricingBreakdown,
        validity: { startDateObj: startDate, endDateObj: endDate, startDate: startDateYmd, endDate: endDateYmd },
      } = quote;

      const {
        membershipFee: planFee,
        seatTypeId: selectedSeatTypeId,
        seatTypeName,
        seatCharges,
        outstandingDues,
        totalPayable: totalPrice,
      } = pricingBreakdown;

      // Authoritative total guard when client sends expected total
      if (expectedTotal !== undefined && Math.abs(expectedTotal - totalPrice) > 0.01) {
        throw new RenewalBusinessError(
          409,
          `Payable amount changed to ₹${totalPrice.toLocaleString()}. Please review the updated payment summary before confirming.`
        );
      }

      // Create subscription
      const subRes = await dbClient.query(
        `INSERT INTO student_subscriptions (student_id, plan_id, seat_type_id, start_date, end_date, due_amount, status)
         VALUES ($1, $2, $3, $4, $5, 0.00, 'active')
         RETURNING *`,
        [studentId, plan.id, selectedSeatTypeId, startDateYmd, endDateYmd]
      );
      const subscription = subRes.rows[0];

      // Clear outstanding dues on existing subscriptions
      if (outstandingDues > 0) {
        await dbClient.query(
          `UPDATE student_subscriptions SET due_amount = 0.00 WHERE student_id = $1 AND due_amount > 0`,
          [studentId]
        );
      }

      // Create Payment log (completed online)
      const transactionId = `TXN-ONL-${Date.now().toString().slice(-8)}`;
      const baseRemark = `Online renewal (Plan: ₹${planFee} + Seat(${seatTypeName}): ₹${seatCharges}${outstandingDues > 0 ? ` + Dues: ₹${outstandingDues}` : ''})`;
      const remarks = idempotencyKey ? `${baseRemark} [ref:${idempotencyKey}]` : baseRemark;

      const paymentRes = await dbClient.query(
        `INSERT INTO payments (subscription_id, transaction_id, amount, payment_mode, payment_status, remarks)
         VALUES ($1, $2, $3, $4, 'completed', $5)
         RETURNING *`,
        [subscription.id, transactionId, totalPrice, paymentMode, remarks]
      );

      const payment = paymentRes.rows[0];

      // Create Receipt
      const receiptNumber = `REC-${Date.now().toString().slice(-8)}`;
      await dbClient.query(
        `INSERT INTO receipts (receipt_number, payment_id, student_id, amount, payment_method, receipt_pdf_url)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [receiptNumber, payment.id, studentId, totalPrice, paymentMode, `/receipts/${receiptNumber}.pdf`]
      );

      // Preserve occupied seat status
      if (student.assigned_seat_id) {
        await dbClient.query("UPDATE seats SET status = 'occupied' WHERE id = $1", [student.assigned_seat_id]);
      }

      // Update student status to active
      await dbClient.query("UPDATE students SET status = 'active' WHERE id = $1", [studentId]);

      // Notify branch admins/employees about the subscription renewal
      if (student.branch_id) {
        const adminsRes = await dbClient.query(
          `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
          [student.branch_id]
        );

        for (const admin of adminsRes.rows) {
          const adminId = admin.id;
          const notifyTitle = 'Student Membership Renewed';
          const notifyBody = `Student '${student.name}' (${student.student_id_card}) has renewed subscription online (${plan.name}). Total Paid: ₹${totalPrice}.`;

          await dbClient.query(
            `INSERT INTO notifications (user_id, title, body, type, category, channel, status)
             VALUES ($1, $2, $3, 'success', 'payments', 'push', 'sent')`,
            [adminId, notifyTitle, notifyBody]
          );

          emitToUser(adminId, 'notification', {
            title: notifyTitle,
            body: notifyBody,
            type: 'success',
            category: 'payments',
            created_at: new Date().toISOString(),
            is_read: false
          });
        }
      }

      await dbClient.query('COMMIT');

      // Real-time socket event
      emitToUser(studentId, 'notification', {
        title: 'Plan Renewed Successfully',
        body: `Your plan '${plan.name}' is now active. Receipt ${receiptNumber} generated.`
      });

      // Dispatch Receipt Invoice
      if (student.email) {
        sendPaymentReceiptEmail(student.email, {
          invoiceNumber: transactionId,
          studentName: student.name,
          studentIdCard: student.student_id_card,
          planName: plan.name,
          amountPaid: totalPrice,
          dueAmount: 0,
          paymentMode,
          endDate: endDateYmd
        }).catch((e) => console.error('Failed to send receipt for online renewal:', e));
      }

      res.status(200).json({
        success: true,
        message: 'Subscription renewed online successfully.',
        subscription,
        payment: paymentRes.rows[0],
        receiptNumber,
        planFee,
        seatCharges,
        seatTypeName,
        membershipFee: planFee,
        outstandingDues,
        totalPaid: totalPrice,
        validity: {
          startDate: formatLocalYmd(startDate),
          endDate: formatLocalYmd(endDate),
          durationMonths: plan.duration_months,
        },
        isSimulated: process.env.NODE_ENV !== 'production'
      });
    } catch (txErr: any) {
      txFailed = true;
      await dbClient.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      managedHandle?.releaseSafely(txFailed);
    }
  } catch (err: any) {
    if (err instanceof RenewalBusinessError) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors, message: 'Invalid renewal payload.' });
    }
    console.error('Online renewal failed:', err);
    res.status(500).json({ success: false, message: err.message || 'Renewal checkout processing failed.' });
  }
};

/**
 * Student raises Leave Request
 */
const leaveSchema = z.object({
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date format (YYYY-MM-DD)'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid end date format (YYYY-MM-DD)'),
});

export const requestLeave = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { reason, startDate, endDate } = leaveSchema.parse(req.body);

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      return res.status(400).json({ success: false, message: 'End date cannot be before start date.' });
    }

    const studentInfo = await query("SELECT name, branch_id FROM students WHERE id = $1", [studentId]);
    const studentName = studentInfo.rows[0]?.name || 'Student';
    const branchId = studentInfo.rows[0]?.branch_id;

    const result = await query(
      `INSERT INTO student_leaves (student_id, reason, start_date, end_date, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [studentId, reason, startDate, endDate]
    );

    const leave = result.rows[0];

    // Create workflow history
    await query(
      `INSERT INTO student_leave_history (leave_id, action, user_name, comments)
       VALUES ($1, 'submitted', $2, 'Leave request submitted by student.')`,
      [leave.id, studentName]
    );

    // Notify branch admins/employees about the leave request
    if (branchId) {
      const staffRes = await query(
        `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
        [branchId]
      );
      for (const staff of staffRes.rows) {
        const staffId = staff.id;
        const notifyTitle = 'New Leave Request';
        const notifyBody = `Student '${studentName}' has submitted a leave request from ${startDate} to ${endDate}. Reason: ${reason}`;

        await createNotification({
          userId: staffId,
          title: notifyTitle,
          body: notifyBody,
          type: 'info',
          category: 'requests'
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Leave request submitted successfully.',
      leave,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Request leave failed:', err);
    res.status(500).json({ success: false, message: 'Failed to submit leave request.' });
  }
};

/**
 * Fetch Student's own Leave Requests
 */
export const getStudentLeaves = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const leavesRes = await query(
      `SELECT * FROM student_leaves WHERE student_id = $1 ORDER BY created_at DESC`,
      [studentId]
    );

    const leaves = leavesRes.rows;
    if (leaves.length > 0) {
      const leaveIds = leaves.map(l => l.id);
      const historyRes = await query(
        `SELECT * FROM student_leave_history 
         WHERE leave_id = ANY($1) 
         ORDER BY created_at ASC`,
        [leaveIds]
      );
      
      const historyMap: { [key: string]: any[] } = {};
      historyRes.rows.forEach(h => {
        if (!historyMap[h.leave_id]) {
          historyMap[h.leave_id] = [];
        }
        historyMap[h.leave_id].push(h);
      });

      leaves.forEach(l => {
        l.history = historyMap[l.id] || [];
      });
    }

    res.status(200).json({ success: true, leaves });
  } catch (err) {
    console.error('Fetch student leaves failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch leave history.' });
  }
};

/**
 * Student raises Seat Change Request
 */
const seatChangeSchema = z.object({
  requestedSeatId: z.string().uuid('Invalid requested seat ID').optional().nullable(),
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
});

export const requestSeatChange = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { requestedSeatId, reason } = seatChangeSchema.parse(req.body);

    // Get student details and current seat ID
    const studentRes = await query(
      `SELECT name, branch_id, assigned_seat_id FROM students WHERE id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { name: studentName, branch_id, assigned_seat_id: currentSeatId } = studentRes.rows[0];
    if (!currentSeatId) {
      return res.status(400).json({ success: false, message: 'You do not have a seat currently assigned to request a change.' });
    }

    if (requestedSeatId && currentSeatId === requestedSeatId) {
      return res.status(400).json({ success: false, message: 'Requested seat cannot be your current seat.' });
    }

    // Retrieve seat numbers for descriptive notifications
    let currentSeatNumber = 'Unknown';
    let requestedSeatNumber = '';

    const currentSeatRes = await query("SELECT seat_number FROM seats WHERE id = $1", [currentSeatId]);
    if (currentSeatRes.rows.length > 0) {
      currentSeatNumber = currentSeatRes.rows[0].seat_number;
    }

    if (requestedSeatId) {
      const reqSeatRes = await query("SELECT seat_number FROM seats WHERE id = $1", [requestedSeatId]);
      if (reqSeatRes.rows.length > 0) {
        requestedSeatNumber = reqSeatRes.rows[0].seat_number;
      }
    }

    const result = await query(
      `INSERT INTO seat_change_requests (student_id, current_seat_id, requested_seat_id, reason, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [studentId, currentSeatId, requestedSeatId || null, reason]
    );

    // Notify branch admins/employees about the seat change request
    if (branch_id) {
      const staffRes = await query(
        `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
        [branch_id]
      );
      for (const staff of staffRes.rows) {
        const staffId = staff.id;
        const notifyTitle = 'New Seat Change Request';
        const targetSeatStr = requestedSeatNumber ? `to seat ${requestedSeatNumber}` : 'to any open seat';
        const notifyBody = `Student '${studentName}' has requested a seat change from seat ${currentSeatNumber} ${targetSeatStr}. Reason: ${reason}`;

        await createNotification({
          userId: staffId,
          title: notifyTitle,
          body: notifyBody,
          type: 'info',
          category: 'requests'
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Seat change request submitted successfully.',
      request: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Request seat change failed:', err);
    res.status(500).json({ success: false, message: 'Failed to submit seat change request.' });
  }
};

/**
 * Fetch Student's own Seat Change Requests
 */
export const getStudentSeatChanges = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `SELECT scr.*, 
              cs.seat_number as current_seat_number,
              rs.seat_number as requested_seat_number
       FROM seat_change_requests scr
       JOIN seats cs ON scr.current_seat_id = cs.id
       LEFT JOIN seats rs ON scr.requested_seat_id = rs.id
       WHERE scr.student_id = $1
       ORDER BY scr.created_at DESC`,
      [studentId]
    );

    res.status(200).json({ success: true, seatChanges: result.rows });
  } catch (err) {
    console.error('Fetch student seat changes failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch seat change history.' });
  }
};

/**
 * Fetch available seats in the student's branch
 */
export const getAvailableSeatsPortal = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    // Get student branch ID
    const studentRes = await query(
      `SELECT branch_id FROM students WHERE id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const branchId = studentRes.rows[0].branch_id;

    // Fetch all available seats in this branch
    const seatsRes = await query(
      `SELECT s.id, s.seat_number, s.status,
              r.name as room_name, f.name as floor_name,
              st.name as seat_type_name, st.base_price, st.has_locker
       FROM seats s
       JOIN rooms r ON s.room_id = r.id
       JOIN floors f ON r.floor_id = f.id
       JOIN seat_types st ON s.seat_type_id = st.id
       WHERE f.branch_id = $1 AND s.status = 'available'
       ORDER BY f.level ASC, r.name ASC, s.seat_number ASC`,
      [branchId]
    );

    res.status(200).json({ success: true, seats: seatsRes.rows });
  } catch (err) {
    console.error('Fetch available seats failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve available seats.' });
  }
};

/**
 * Update Student Portal Profile
 */
const profileUpdateSchema = z.object({
  mobile: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid mobile number format').optional().nullable(),
  email: z.string().email('Invalid email address').optional().nullable(),
  photoUrl: z.string().url('Invalid photo URL').or(z.string().length(0)).optional().nullable(),
  address: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
  oldPassword: z.string().optional().nullable(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').optional().nullable(),
});

export const updateStudentPortalProfile = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const data = profileUpdateSchema.parse(req.body);

    // Fetch student's current profile
    const studentRes = await query(
      `SELECT id, password_hash FROM students WHERE id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const student = studentRes.rows[0];

    const updates: string[] = [];
    const values: any[] = [];
    let valIdx = 1;

    if (data.mobile !== undefined) {
      updates.push(`mobile = $${valIdx}`);
      values.push(data.mobile);
      valIdx++;
    }

    if (data.email !== undefined) {
      updates.push(`email = $${valIdx}`);
      values.push(data.email);
      valIdx++;
    }

    if (data.photoUrl !== undefined) {
      updates.push(`photo_url = $${valIdx}`);
      values.push(data.photoUrl || null);
      valIdx++;
    }

    if (data.address !== undefined) {
      updates.push(`address = $${valIdx}`);
      values.push(data.address || null);
      valIdx++;
    }

    if (data.emergencyContact !== undefined) {
      updates.push(`emergency_contact = $${valIdx}`);
      values.push(data.emergencyContact || null);
      valIdx++;
    }

    if (data.newPassword) {
      if (!data.oldPassword) {
        return res.status(400).json({ success: false, message: 'Old password is required to change password.' });
      }

      const isOldPasswordCorrect = await bcrypt.compare(data.oldPassword, student.password_hash);
      if (!isOldPasswordCorrect) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }

      const newPasswordHash = await bcrypt.hash(data.newPassword, 10);
      updates.push(`password_hash = $${valIdx}`);
      values.push(newPasswordHash);
      valIdx++;
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    values.push(studentId);
    await query(
      `UPDATE students 
       SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $${valIdx}`,
      values
    );

    res.status(200).json({ success: true, message: 'Profile updated successfully.' });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Update student profile failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

/**
 * Admin: Get all leave requests
 */
export const adminGetLeaves = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId;
    const { status } = req.query;

    let sql = `
      SELECT l.*, s.name as student_name, s.student_id_card, b.name as branch_name
      FROM student_leaves l
      JOIN students s ON l.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIdx = 1;

    if (branchId) {
      sql += ` AND s.branch_id = $${paramIdx}`;
      params.push(branchId);
      paramIdx++;
    }

    if (status) {
      sql += ` AND l.status = $${paramIdx}`;
      params.push(status);
      paramIdx++;
    }

    sql += ` ORDER BY l.created_at DESC`;

    const result = await query(sql, params);
    res.status(200).json({ success: true, leaves: result.rows });
  } catch (err) {
    console.error('Admin get leaves failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch student leaves.' });
  }
};

/**
 * Admin: Approve / Reject leave requests
 */
const adminUpdateLeaveSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  remarks: z.string().optional().nullable(),
});

export const adminUpdateLeaveStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, remarks } = adminUpdateLeaveSchema.parse(req.body);

    const checkRes = await query(
      `SELECT student_id, start_date, end_date FROM student_leaves WHERE id = $1`,
      [id]
    );

    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    const leave = checkRes.rows[0];

    // Update status
    await query(
      `UPDATE student_leaves 
       SET status = $1, remarks = $2, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $3`,
      [status, remarks || null, id]
    );

    // Log history
    const adminUser = req.user?.name || 'Administrator';
    await query(
      `INSERT INTO student_leave_history (leave_id, action, user_name, comments)
       VALUES ($1, $2, $3, $4)`,
      [id, status, adminUser, remarks || `Leave request has been ${status}.`]
    );

    // Log notification for student
    const title = `Leave Request ${status.toUpperCase()}`;
    const body = `Your leave request for period ${new Date(leave.start_date).toLocaleDateString()} to ${new Date(leave.end_date).toLocaleDateString()} has been ${status}.${remarks ? ' Remarks: ' + remarks : ''}`;

    await createNotification({
      studentId: leave.student_id,
      title,
      body,
      type: status === 'approved' ? 'success' : 'warning',
      category: 'requests'
    });

    res.status(200).json({ success: true, message: `Leave request ${status} successfully.` });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Admin update leave status failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update leave request.' });
  }
};

/**
 * Admin: Get all seat change requests
 */
export const adminGetSeatChanges = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId;
    const { status } = req.query;

    let sql = `
      SELECT scr.*, 
             s.name as student_name, s.student_id_card,
             b.name as branch_name,
             cs.seat_number as current_seat_number,
             rs.seat_number as requested_seat_number
      FROM seat_change_requests scr
      JOIN students s ON scr.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      JOIN seats cs ON scr.current_seat_id = cs.id
      LEFT JOIN seats rs ON scr.requested_seat_id = rs.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIdx = 1;

    if (branchId) {
      sql += ` AND s.branch_id = $${paramIdx}`;
      params.push(branchId);
      paramIdx++;
    }

    if (status) {
      sql += ` AND scr.status = $${paramIdx}`;
      params.push(status);
      paramIdx++;
    }

    sql += ` ORDER BY scr.created_at DESC`;

    const result = await query(sql, params);
    res.status(200).json({ success: true, seatChanges: result.rows });
  } catch (err) {
    console.error('Admin get seat changes failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch seat change requests.' });
  }
};

/**
 * Admin: Approve / Reject seat change requests
 */
const adminUpdateSeatChangeSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  remarks: z.string().optional().nullable(),
  assignedSeatId: z.string().uuid('Invalid assigned seat ID').optional().nullable(),
});

export const adminUpdateSeatChangeStatus = async (req: Request, res: Response) => {
  const client = pool;
  const { id } = req.params;

  try {
    const { status, remarks, assignedSeatId } = adminUpdateSeatChangeSchema.parse(req.body);

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      const requestRes = await dbClient.query(
        `SELECT * FROM seat_change_requests WHERE id = $1`,
        [id]
      );

      if (requestRes.rows.length === 0) {
        throw new Error('Seat change request not found.');
      }

      const request = requestRes.rows[0];
      if (request.status !== 'pending') {
        throw new Error('This request has already been processed.');
      }

      if (status === 'approved') {
        const seatToAssignId = assignedSeatId || request.requested_seat_id;
        if (!seatToAssignId) {
          throw new Error('No seat specified to assign.');
        }

        // Verify seat is available
        const seatCheck = await dbClient.query(
          `SELECT id, seat_number, status FROM seats WHERE id = $1`,
          [seatToAssignId]
        );

        if (seatCheck.rows.length === 0) {
          throw new Error('Selected seat does not exist.');
        }

        const seat = seatCheck.rows[0];
        if (seat.status !== 'available' && seat.id !== request.current_seat_id) {
          throw new Error(`Seat ${seat.seat_number} is already occupied or unavailable.`);
        }

        // 1. Free up current seat
        await dbClient.query(
          `UPDATE seats SET status = 'available' WHERE id = $1`,
          [request.current_seat_id]
        );

        // 2. Mark new seat as occupied
        await dbClient.query(
          `UPDATE seats SET status = 'occupied' WHERE id = $1`,
          [seatToAssignId]
        );

        // 3. Update student record
        await dbClient.query(
          `UPDATE students SET assigned_seat_id = $1 WHERE id = $2`,
          [seatToAssignId, request.student_id]
        );

        if (assignedSeatId && assignedSeatId !== request.requested_seat_id) {
          await dbClient.query(
            `UPDATE seat_change_requests SET requested_seat_id = $1 WHERE id = $2`,
            [assignedSeatId, id]
          );
        }
      }

      await dbClient.query(
        `UPDATE seat_change_requests 
         SET status = $1, remarks = $2, updated_at = CURRENT_TIMESTAMP 
         WHERE id = $3`,
        [status, remarks || null, id]
      );

      const notificationTitle = `Seat Change ${status.toUpperCase()}`;
      const notificationBody = `Your request to change seats has been ${status}. ${remarks ? 'Remarks: ' + remarks : ''}`;
      
      await dbClient.query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status)
         VALUES ($1, $2, $3, $4, 'requests', 'push', 'sent')`,
        [request.student_id, notificationTitle, notificationBody, status === 'approved' ? 'success' : 'warning']
      );

      await dbClient.query('COMMIT');
      emitToUser(request.student_id, 'notification', {
        title: notificationTitle,
        body: notificationBody,
        type: status === 'approved' ? 'success' : 'warning',
        category: 'requests',
        created_at: new Date().toISOString(),
        is_read: false
      });
      res.status(200).json({ success: true, message: `Seat change request ${status} successfully.` });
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
    console.error('Admin update seat change status failed:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to update seat change request.' });
  }
};

/**
 * Fetch Student's own notifications
 */
export const getStudentNotifications = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `SELECT * FROM notifications 
       WHERE student_id = $1 
       ORDER BY created_at DESC`,
      [studentId]
    );

    res.status(200).json({ success: true, notifications: result.rows });
  } catch (err) {
    console.error('Fetch student notifications failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve notifications.' });
  }
};

/**
 * Mark a single notification as read
 */
export const markNotificationAsRead = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    await query(
      `UPDATE notifications 
       SET is_read = true 
       WHERE id = $1 AND student_id = $2`,
      [id, studentId]
    );

    res.status(200).json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    console.error('Mark notification read failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
};

/**
 * Mark all student's notifications as read
 */
export const markAllNotificationsRead = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    await query(
      `UPDATE notifications 
       SET is_read = true 
       WHERE student_id = $1`,
      [studentId]
    );

    res.status(200).json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('Mark all read failed:', err);
    res.status(500).json({ success: false, message: 'Failed to update notifications.' });
  }
};

/**
 * Delete a notification
 */
export const deleteNotification = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    await query(
      `DELETE FROM notifications 
       WHERE id = $1 AND student_id = $2`,
      [id, studentId]
    );

    res.status(200).json({ success: true, message: 'Notification deleted.' });
  } catch (err) {
    console.error('Delete notification failed:', err);
    res.status(500).json({ success: false, message: 'Failed to delete notification.' });
  }
};

/**
 * Admin: Send / Broadcast Notification
 */
const sendNotificationSchema = z.object({
  studentId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Body text is required'),
  channel: z.enum(['push', 'email', 'sms']).default('push'),
});

export const adminSendNotification = async (req: Request, res: Response) => {
  try {
    const { studentId, branchId, title, body, channel } = sendNotificationSchema.parse(req.body);

    if (studentId) {
      await query(
        `INSERT INTO notifications (student_id, title, body, channel, status)
         VALUES ($1, $2, $3, $4, 'sent')`,
        [studentId, title, body, channel]
      );
    } else if (branchId) {
      await query(
        `INSERT INTO notifications (student_id, title, body, channel, status)
         SELECT id, $1, $2, $3, 'sent'
         FROM students 
         WHERE branch_id = $4`,
        [title, body, channel, branchId]
      );
    } else {
      await query(
        `INSERT INTO notifications (student_id, title, body, channel, status)
         SELECT s.id, $1, $2, $3, 'sent'
         FROM students s
         JOIN branches b ON s.branch_id = b.id
         WHERE b.tenant_id = $4`,
        [title, body, channel, req.tenantId]
      );
    }

    res.status(200).json({ success: true, message: 'Broadcast notification queued/sent successfully.' });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Admin broadcast failed:', err);
    res.status(500).json({ success: false, message: 'Failed to dispatch broadcast alert.' });
  }
};

/**
 * Student joins Waiting List queue
 */
const joinWaitingListSchema = z.object({
  requestedSeatTypeId: z.string().uuid().optional().nullable(),
  requestedFloorId: z.string().uuid().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

export const joinWaitingList = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { requestedSeatTypeId, requestedFloorId, remarks } = joinWaitingListSchema.parse(req.body);

    const existingRes = await query(
      `SELECT id FROM waiting_list 
       WHERE student_id = $1 AND status = 'waiting'`,
      [studentId]
    );

    if (existingRes.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'You are already in the waiting list queue.' });
    }

    // Get student details for notification
    const studentRes = await query(
      `SELECT name, branch_id FROM students WHERE id = $1`,
      [studentId]
    );
    const { name: studentName, branch_id } = studentRes.rows[0] || { name: 'Student', branch_id: null };

    const result = await query(
      `INSERT INTO waiting_list (student_id, requested_seat_type_id, requested_floor_id, remarks, status)
       VALUES ($1, $2, $3, $4, 'waiting')
       RETURNING *`,
      [studentId, requestedSeatTypeId || null, requestedFloorId || null, remarks || null]
    );

    // Notify branch admins/employees about the waiting list request
    if (branch_id) {
      const staffRes = await query(
        `SELECT id FROM users WHERE branch_id = $1 AND is_active = true`,
        [branch_id]
      );
      for (const staff of staffRes.rows) {
        const staffId = staff.id;
        const notifyTitle = 'Student Joined Waiting List';
        const notifyBody = `Student '${studentName}' has joined the waiting list queue. Remarks: ${remarks || 'None'}`;

        await createNotification({
          userId: staffId,
          title: notifyTitle,
          body: notifyBody,
          type: 'info',
          category: 'requests'
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Successfully joined waiting list queue.',
      waitingItem: result.rows[0],
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Join waiting list failed:', err);
    res.status(500).json({ success: false, message: 'Failed to join waiting list.' });
  }
};

/**
 * Fetch Student's own waiting list item status
 */
export const getStudentWaitingList = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `SELECT wl.*,
              st.name as seat_type_name,
              f.name as floor_name,
              CASE 
                WHEN wl.status = 'waiting' THEN (
                  SELECT COUNT(*)::int FROM waiting_list wl2
                  WHERE wl2.status = 'waiting'
                    AND wl2.created_at <= wl.created_at
                    AND (
                      wl2.requested_seat_type_id = wl.requested_seat_type_id 
                      OR (wl2.requested_seat_type_id IS NULL AND wl.requested_seat_type_id IS NULL)
                    )
                )
                ELSE NULL
              END as queue_position
       FROM waiting_list wl
       LEFT JOIN seat_types st ON wl.requested_seat_type_id = st.id
       LEFT JOIN floors f ON wl.requested_floor_id = f.id
       WHERE wl.student_id = $1
       ORDER BY wl.created_at DESC`,
      [studentId]
    );

    const list = result.rows.map(item => ({
      ...item,
      queue_position: item.queue_position !== null ? parseInt(item.queue_position, 10) : null
    }));

    res.status(200).json({ success: true, waitingList: list });
  } catch (err) {
    console.error('Fetch student waiting list failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve waiting list queue logs.' });
  }
};

/**
 * Admin: Get active Waiting List queue
 */
export const adminGetWaitingList = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId;
    const { status } = req.query;

    let sql = `
      SELECT wl.*,
             s.name as student_name, s.student_id_card, s.mobile as student_mobile,
             b.name as branch_name,
             st.name as seat_type_name,
             f.name as floor_name
      FROM waiting_list wl
      JOIN students s ON wl.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      LEFT JOIN seat_types st ON wl.requested_seat_type_id = st.id
      LEFT JOIN floors f ON wl.requested_floor_id = f.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIdx = 1;

    if (branchId) {
      sql += ` AND s.branch_id = $${paramIdx}`;
      params.push(branchId);
      paramIdx++;
    }

    if (status) {
      sql += ` AND wl.status = $${paramIdx}`;
      params.push(status);
      paramIdx++;
    }

    sql += ` ORDER BY wl.created_at ASC`;

    const result = await query(sql, params);
    res.status(200).json({ success: true, waitingList: result.rows });
  } catch (err) {
    console.error('Admin get waiting list failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch waiting list.' });
  }
};

/**
 * Admin: Allocate seat directly to student in waiting list
 */
const allocateWaitingSchema = z.object({
  seatId: z.string().uuid('Invalid seat ID to allocate'),
});

export const adminAllocateFromWaitingList = async (req: Request, res: Response) => {
  const client = pool;
  const { id } = req.params;

  try {
    const { seatId } = allocateWaitingSchema.parse(req.body);

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      const itemRes = await dbClient.query(
        `SELECT * FROM waiting_list WHERE id = $1`,
        [id]
      );

      if (itemRes.rows.length === 0) {
        throw new Error('Waiting list request not found.');
      }

      const item = itemRes.rows[0];
      if (item.status !== 'waiting') {
        throw new Error('This waiting request has already been allocated or cancelled.');
      }

      const seatCheck = await dbClient.query(
        `SELECT id, seat_number, status FROM seats WHERE id = $1`,
        [seatId]
      );

      if (seatCheck.rows.length === 0) {
        throw new Error('Selected seat does not exist.');
      }

      const seat = seatCheck.rows[0];
      if (seat.status !== 'available') {
        throw new Error(`Seat ${seat.seat_number} is already occupied or unavailable.`);
      }

      const studentRes = await dbClient.query(
        `SELECT id, assigned_seat_id FROM students WHERE id = $1`,
        [item.student_id]
      );

      if (studentRes.rows.length === 0) {
        throw new Error('Student profile not found.');
      }

      const student = studentRes.rows[0];

      if (student.assigned_seat_id) {
        await dbClient.query(
          `UPDATE seats SET status = 'available' WHERE id = $1`,
          [student.assigned_seat_id]
        );
      }

      await dbClient.query(
        `UPDATE seats SET status = 'occupied' WHERE id = $1`,
        [seatId]
      );

      await dbClient.query(
        `UPDATE students 
         SET assigned_seat_id = $1, status = 'active' 
         WHERE id = $2`,
        [seatId, student.id]
      );

      await dbClient.query(
        `UPDATE waiting_list 
         SET status = 'allocated', updated_at = CURRENT_TIMESTAMP 
         WHERE id = $1`,
        [id]
      );

      const notificationTitle = 'Desk Allocated From Waiting Queue';
      const notificationBody = `Congratulations! You have been allocated seat ${seat.seat_number}. Your library access is now active.`;
      
      await dbClient.query(
        `INSERT INTO notifications (student_id, title, body, type, category, channel, status)
         VALUES ($1, $2, $3, 'success', 'requests', 'push', 'sent')`,
        [student.id, notificationTitle, notificationBody]
      );

      await dbClient.query('COMMIT');
      emitToUser(student.id, 'notification', {
        title: notificationTitle,
        body: notificationBody,
        type: 'success',
        category: 'requests',
        created_at: new Date().toISOString(),
        is_read: false
      });
      res.status(200).json({ success: true, message: `Seat ${seat.seat_number} allocated successfully from waiting list.` });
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
    console.error('Admin allocate from waiting list failed:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to allocate seat from waiting list.' });
  }
};

/**
 * Fetch receipts for the logged-in student
 */
export const getStudentReceipts = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const receipts = await query(
      `${STUDENT_PAYMENT_RECEIPTS_CTE}
       SELECT *
       FROM student_payment_records
       ORDER BY payment_date DESC`,
      [studentId]
    );
    res.status(200).json({ success: true, receipts: receipts.rows });
  } catch (err) {
    console.error('getStudentReceipts failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch receipts.' });
  }
};

/**
 * Fetch specific receipt by ID (matches either receipt ID or payment ID for the logged-in student)
 */
export const getStudentReceiptById = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }

    const receipt = await query(
      `${STUDENT_PAYMENT_RECEIPTS_CTE}
       SELECT *
       FROM student_payment_records
       WHERE id = $2 OR payment_id = $2 OR receipt_id = $2
       LIMIT 1`,
      [studentId, id]
    );
    if (receipt.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }
    res.status(200).json({ success: true, receipt: receipt.rows[0] });
  } catch (err) {
    console.error('getStudentReceiptById failed:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch receipt.' });
  }
};

/**
 * Download specific receipt payload
 */
export const downloadStudentReceipt = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }
    if (!z.string().uuid().safeParse(id).success) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }

    const receipt = await query(
      `${STUDENT_PAYMENT_RECEIPTS_CTE}
       SELECT *
       FROM student_payment_records
       WHERE id = $2 OR payment_id = $2 OR receipt_id = $2
       LIMIT 1`,
      [studentId, id]
    );
    if (receipt.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }
    res.status(200).json({
      success: true,
      downloadUrl: receipt.rows[0].receipt_pdf_url || `/receipts/${receipt.rows[0].receipt_number || id}.pdf`,
      receipt: receipt.rows[0],
    });
  } catch (err) {
    console.error('downloadStudentReceipt failed:', err);
    res.status(500).json({ success: false, message: 'Failed to download receipt.' });
  }
};

/**
 * Cancel/Leave Waiting List
 */
export const cancelWaitingList = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const result = await query(
      `UPDATE waiting_list SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND student_id = $2 AND status = 'waiting'
       RETURNING *`,
      [id, studentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Waiting list entry not found or already processed.' });
    }

    res.status(200).json({ success: true, message: 'Successfully left waiting list.', item: result.rows[0] });
  } catch (err) {
    console.error('cancelWaitingList failed:', err);
    res.status(500).json({ success: false, message: 'Failed to cancel waiting list entry.' });
  }
};

/**
 * Fetch Attendance Analytics
 */
export const getAttendanceAnalytics = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const statsRes = await query(
      `SELECT 
         COUNT(DISTINCT DATE(check_in_time)) as present_days
       FROM attendance_sessions
       WHERE student_id = $1
         AND is_valid_session = true
         AND status NOT IN ('ABSENT', 'INVALID_SESSION')`,
      [studentId]
    );

    const sessionsRes = await query(
      `SELECT check_in_time AS check_in, check_out_time AS check_out 
       FROM attendance_sessions
       WHERE student_id = $1
         AND check_out_time IS NOT NULL
         AND is_valid_session = true
         AND status NOT IN ('ABSENT', 'INVALID_SESSION')`,
      [studentId]
    );

    const stats = statsRes.rows[0] || { present_days: 0 };
    
    // Fetch total days since admission to estimate total and absent days
    const studentRes = await query(`SELECT admission_date FROM students WHERE id = $1`, [studentId]);
    let totalDays = 0;
    if (studentRes.rows.length > 0 && studentRes.rows[0].admission_date) {
      const admissionDate = new Date(studentRes.rows[0].admission_date);
      const diffTime = Math.abs(Date.now() - admissionDate.getTime());
      totalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    }

    const presentDays = Number(stats.present_days);
    const absentDays = Math.max(0, totalDays - presentDays);
    const attendancePercentage = totalDays > 0 ? Math.min(100, Math.round((presentDays / totalDays) * 100)) : 100;

    let totalStudyHours = 0;
    sessionsRes.rows.forEach(session => {
      const durationMs = new Date(session.check_out).getTime() - new Date(session.check_in).getTime();
      totalStudyHours += Math.max(0, durationMs / (1000 * 60 * 60));
    });

    const activeDaysCount = sessionsRes.rows.length;
    const avgDailyStudyHours = activeDaysCount > 0 ? (totalStudyHours / activeDaysCount) : 0;

    res.status(200).json({
      success: true,
      analytics: {
        attendancePercentage,
        totalStudyHours: Math.round(totalStudyHours * 10) / 10,
        avgDailyStudyHours: Math.round(avgDailyStudyHours * 10) / 10,
        presentDays,
        absentDays
      }
    });
  } catch (err) {
    console.error('getAttendanceAnalytics failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve attendance analytics.' });
  }
};

/**
 * Fetch Monthly Attendance Daily Chart Values
 */
export const getMonthlyAttendance = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const formatLocalDay = (dInput: Date | string): string => {
      const d = new Date(dInput);
      if (isNaN(d.getTime())) return '';
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const checkins = await query(
      `SELECT DATE(check_in_time) as date,
              check_in_time as check_in,
              check_out_time as check_out,
              status,
              CASE
                WHEN check_out_time IS NOT NULL THEN COALESCE(NULLIF(duration_seconds, 0), GREATEST(0, EXTRACT(EPOCH FROM (check_out_time - check_in_time))::INTEGER))
                ELSE GREATEST(0, EXTRACT(EPOCH FROM (NOW() - check_in_time))::INTEGER)
              END as effective_seconds
       FROM attendance_sessions
       WHERE student_id = $1
         AND is_valid_session = true
         AND status NOT IN ('ABSENT', 'INVALID_SESSION')
         AND check_in_time >= NOW() - INTERVAL '30 days'
       ORDER BY check_in_time ASC`,
      [studentId]
    );

    const dailyDataMap: Record<
      string,
      { studyHours: number; status: string; sessions: number }
    > = {};
    checkins.rows.forEach((row: any) => {
      const dateStr = typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(row.date)
        ? row.date.slice(0, 10)
        : formatLocalDay(row.date || row.check_in);
      if (!dateStr) return;

      const hours = Math.max(0, Number(row.effective_seconds || 0) / 3600);
      if (!dailyDataMap[dateStr]) {
        dailyDataMap[dateStr] = {
          studyHours: 0,
          status: 'PRESENT',
          sessions: 0,
        };
      }
      dailyDataMap[dateStr].studyHours += hours;
      dailyDataMap[dateStr].sessions += 1;
    });

    const dailyTrend = Object.keys(dailyDataMap)
      .sort()
      .map(date => ({
        date,
        label: new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        studyHours: Math.round(dailyDataMap[date].studyHours * 10) / 10,
        checkIns: dailyDataMap[date].sessions,
        attendancePct: 100,
        status: dailyDataMap[date].status,
        sessions: dailyDataMap[date].sessions,
      }));

    // Weekly trend (last 8 weeks)
    const weeklyRes = await query(
      `SELECT DATE_TRUNC('week', check_in_time)::date as week_start,
              COUNT(DISTINCT DATE(check_in_time))::int as attended_days,
              COUNT(*)::int as check_ins,
              COALESCE(SUM(
                CASE
                  WHEN check_out_time IS NOT NULL THEN COALESCE(NULLIF(duration_seconds, 0), GREATEST(0, EXTRACT(EPOCH FROM (check_out_time - check_in_time))::INTEGER))
                  ELSE GREATEST(0, EXTRACT(EPOCH FROM (NOW() - check_in_time))::INTEGER)
                END
              ), 0) as total_seconds
       FROM attendance_sessions
       WHERE student_id = $1
         AND is_valid_session = true
         AND status NOT IN ('ABSENT', 'INVALID_SESSION')
         AND check_in_time >= DATE_TRUNC('week', NOW() - INTERVAL '7 weeks')
       GROUP BY DATE_TRUNC('week', check_in_time)
       ORDER BY week_start ASC`,
      [studentId]
    );

    const weeklyTrend = weeklyRes.rows.map((row: any) => {
      const d = new Date(row.week_start);
      const attendedDays = Number(row.attended_days || 0);
      return {
        date: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        label: `Wk of ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
        studyHours: Math.round((Number(row.total_seconds || 0) / 3600) * 10) / 10,
        attendedDays,
        checkIns: Number(row.check_ins || 0),
        attendancePct: Math.min(100, Math.round((attendedDays / 7) * 100)),
      };
    });

    // Monthly aggregate trend (last 6 months)
    const monthlyAggRes = await query(
      `SELECT DATE_TRUNC('month', check_in_time)::date as month_start,
              COUNT(DISTINCT DATE(check_in_time))::int as attended_days,
              COUNT(*)::int as check_ins,
              COALESCE(SUM(
                CASE
                  WHEN check_out_time IS NOT NULL THEN COALESCE(NULLIF(duration_seconds, 0), GREATEST(0, EXTRACT(EPOCH FROM (check_out_time - check_in_time))::INTEGER))
                  ELSE GREATEST(0, EXTRACT(EPOCH FROM (NOW() - check_in_time))::INTEGER)
                END
              ), 0) as total_seconds
       FROM attendance_sessions
       WHERE student_id = $1
         AND is_valid_session = true
         AND status NOT IN ('ABSENT', 'INVALID_SESSION')
         AND check_in_time >= DATE_TRUNC('month', NOW() - INTERVAL '5 months')
       GROUP BY DATE_TRUNC('month', check_in_time)
       ORDER BY month_start ASC`,
      [studentId]
    );

    const monthlyAggregateTrend = monthlyAggRes.rows.map((row: any) => {
      const d = new Date(row.month_start);
      const attendedDays = Number(row.attended_days || 0);
      const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() || 30;
      return {
        date: d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
        label: d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
        studyHours: Math.round((Number(row.total_seconds || 0) / 3600) * 10) / 10,
        attendedDays,
        totalDaysInPeriod: daysInMonth,
        checkIns: Number(row.check_ins || 0),
        attendancePct: Math.min(100, Math.round((attendedDays / daysInMonth) * 100)),
      };
    });

    res.status(200).json({
      success: true,
      monthlyTrend: dailyTrend,
      weeklyTrend,
      monthlyAggregateTrend,
    });
  } catch (err) {
    console.error('getMonthlyAttendance failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve monthly trend.' });
  }
};

/**
 * Fetch Unified Student Activity timeline feed
 */
export const getStudentActivityHistory = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const studentInfo = await query(
      `SELECT admission_date FROM students WHERE id = $1`,
      [studentId]
    );
    if (studentInfo.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const activities: any[] = [];
    const admDate = new Date(studentInfo.rows[0].admission_date);
    activities.push({
      date: admDate.toISOString().split('T')[0],
      timestamp: admDate.getTime(),
      category: 'admission',
      title: 'Admission Completed',
      description: 'Welcome to the library! Your profile has been registered.',
    });

    const paymentsRes = await query(
      `SELECT p.amount, p.payment_date, p.payment_mode, pl.name as plan_name
       FROM payments p
       JOIN student_subscriptions ss ON p.subscription_id = ss.id
       JOIN plans pl ON ss.plan_id = pl.id
       WHERE ss.student_id = $1 AND p.payment_status = 'completed'`,
      [studentId]
    );
    paymentsRes.rows.forEach(p => {
      const pDate = new Date(p.payment_date);
      activities.push({
        date: pDate.toISOString().split('T')[0],
        timestamp: pDate.getTime(),
        category: 'payment',
        title: 'Fee Payment Completed',
        description: `Paid Rs.${p.amount} via ${p.payment_mode.toUpperCase()} for plan '${p.plan_name}'.`,
      });
    });

    const seatChangesRes = await query(
      `SELECT scr.created_at, scr.status, cs.seat_number as current_seat, rs.seat_number as requested_seat
       FROM seat_change_requests scr
       JOIN seats cs ON scr.current_seat_id = cs.id
       LEFT JOIN seats rs ON scr.requested_seat_id = rs.id
       WHERE scr.student_id = $1`,
      [studentId]
    );
    seatChangesRes.rows.forEach(sc => {
      const scDate = new Date(sc.created_at);
      activities.push({
        date: scDate.toISOString().split('T')[0],
        timestamp: scDate.getTime(),
        category: 'seat_change',
        title: `Seat Change ${sc.status.toUpperCase()}`,
        description: `Request to transfer seat from ${sc.current_seat} to ${sc.requested_seat || 'any open seat'} was ${sc.status}.`,
      });
    });

    const leavesRes = await query(
      `SELECT start_date, end_date, status, reason, created_at
       FROM student_leaves
       WHERE student_id = $1`,
      [studentId]
    );
    leavesRes.rows.forEach(lv => {
      const lvDate = new Date(lv.created_at);
      activities.push({
        date: lvDate.toISOString().split('T')[0],
        timestamp: lvDate.getTime(),
        category: 'leave',
        title: `Leave Request ${lv.status.toUpperCase()}`,
        description: `Applied for leave from ${new Date(lv.start_date).toLocaleDateString()} to ${new Date(lv.end_date).toLocaleDateString()} for reason: ${lv.reason}.`,
      });
    });

    const complaintsRes = await query(
      `SELECT title, status, created_at, remarks
       FROM complaints
       WHERE student_id = $1`,
      [studentId]
    );
    complaintsRes.rows.forEach(cp => {
      const cpDate = new Date(cp.created_at);
      activities.push({
        date: cpDate.toISOString().split('T')[0],
        timestamp: cpDate.getTime(),
        category: 'complaint',
        title: `Complaint Ticket ${cp.status.toUpperCase()}`,
        description: `Ticket for '${cp.title}' is currently ${cp.status}.${cp.remarks ? ' Remarks: ' + cp.remarks : ''}`,
      });
    });

    activities.sort((a, b) => b.timestamp - a.timestamp);
    res.status(200).json({ success: true, activities });
  } catch (err) {
    console.error('getStudentActivityHistory failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve activity history.' });
  }
};

/**
 * Retrieve layout of seats for student branch
 */
export const getSeatLayoutPortal = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const studentRes = await query(
      `SELECT branch_id, assigned_seat_id FROM students WHERE id = $1`,
      [studentId]
    );
    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const { branch_id, assigned_seat_id } = studentRes.rows[0];

    const floorsRes = await query(
      `SELECT id, level, name FROM floors WHERE branch_id = $1 ORDER BY level ASC`,
      [branch_id]
    );

    const floorsList = floorsRes.rows;
    const floorIds = floorsList.map(f => f.id);

    let roomsList: any[] = [];
    let seatsList: any[] = [];

    if (floorIds.length > 0) {
      const roomsRes = await query(
        `SELECT id, floor_id, name FROM rooms WHERE floor_id = ANY($1) ORDER BY name ASC`,
        [floorIds]
      );
      roomsList = roomsRes.rows;
      const roomIds = roomsList.map(r => r.id);

      if (roomIds.length > 0) {
        const seatsRes = await query(
          `SELECT s.id, s.room_id, s.seat_number, s.status, s.grid_x, s.grid_y,
                  st.name as seat_type, st.has_locker, st.is_premium, st.base_price
           FROM seats s
           JOIN seat_types st ON s.seat_type_id = st.id
           WHERE s.room_id = ANY($1)
           ORDER BY s.seat_number ASC`,
          [roomIds]
        );
        seatsList = seatsRes.rows;
      }
    }

    res.status(200).json({
      success: true,
      branchId: branch_id,
      assignedSeatId: assigned_seat_id,
      floors: floorsList,
      rooms: roomsList,
      seats: seatsList
    });
  } catch (err) {
    console.error('getSeatLayoutPortal failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve seat layout.' });
  }
};

/**
 * Retrieve layout of seats for specific floor
 */
export const getFloorLayoutPortal = async (req: Request, res: Response) => {
  try {
    const studentId = req.user?.id;
    const { id: floorId } = req.params;
    if (!studentId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const roomsRes = await query(
      `SELECT id, name FROM rooms WHERE floor_id = $1 ORDER BY name ASC`,
      [floorId]
    );
    const roomsList = roomsRes.rows;
    const roomIds = roomsList.map(r => r.id);

    let seatsList: any[] = [];
    if (roomIds.length > 0) {
      const seatsRes = await query(
        `SELECT s.id, s.room_id, s.seat_number, s.status, s.grid_x, s.grid_y,
                st.name as seat_type, st.has_locker, st.is_premium
         FROM seats s
         JOIN seat_types st ON s.seat_type_id = st.id
         WHERE s.room_id = ANY($1)
         ORDER BY s.seat_number ASC`,
         [roomIds]
      );
      seatsList = seatsRes.rows;
    }

    res.status(200).json({
      success: true,
      floorId,
      rooms: roomsList,
      seats: seatsList
    });
  } catch (err) {
    console.error('getFloorLayoutPortal failed:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve floor layout.' });
  }
};

