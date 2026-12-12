import { Request, Response } from 'express';
import { query, pool } from '../config/database';
import { z } from 'zod';


export async function getTenantShiftConfig(tenantId: string) {
  const result = await query(
    `SELECT timezone, 
            day_start_time::text as day_start, 
            day_end_time::text as day_end, 
            night_start_time::text as night_start, 
            night_end_time::text as night_end
     FROM employee_shift_settings 
     WHERE tenant_id = $1`,
    [tenantId]
  );
  
  if (result.rows.length === 0) {
    // Insert fallback row
    const insertRes = await query(
      `INSERT INTO employee_shift_settings (tenant_id)
       VALUES ($1)
       ON CONFLICT (tenant_id) DO NOTHING
       RETURNING timezone, 
                 day_start_time::text as day_start, 
                 day_end_time::text as day_end, 
                 night_start_time::text as night_start, 
                 night_end_time::text as night_end`,
      [tenantId]
    );
    if (insertRes.rows.length > 0) {
      return insertRes.rows[0];
    }
    // Return hardcoded default
    return {
      timezone: 'Asia/Kolkata',
      day_start: '09:00:00',
      day_end: '18:00:00',
      night_start: '21:00:00',
      night_end: '06:00:00'
    };
  }
  return result.rows[0];
}

export const enrichAttendanceRecord = (rec: any, config: any) => {
  if (!rec || !config) return rec;
  const shiftType = (rec.shift_type || 'day') as 'day' | 'night';
  const startTime = shiftType === 'night' ? config.night_start : config.day_start;
  const endTime = shiftType === 'night' ? config.night_end : config.day_end;

  let isLateCheckIn = false;
  let isEarlyCheckOut = false;
  let isLateCheckOut = false;

  const timeToMinutes = (t: string) => {
    if (!t) return 0;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };

  const shiftStartMin = timeToMinutes(startTime);
  const shiftEndMin = timeToMinutes(endTime);

  if (rec.check_in) {
    const checkInMin = timeToMinutes(rec.check_in);
    let checkInDiff = 0;
    if (shiftType === 'night') {
      const adjustedCheckInMin = checkInMin < 720 ? checkInMin + 1440 : checkInMin;
      checkInDiff = adjustedCheckInMin - shiftStartMin;
    } else {
      checkInDiff = checkInMin - shiftStartMin;
    }
    if (checkInDiff > 15) {
      isLateCheckIn = true;
    }
  }

  if (rec.check_out) {
    const checkOutMin = timeToMinutes(rec.check_out);
    let checkOutDiff = 0;
    if (shiftType === 'night') {
      const adjustedCheckOutMin = checkOutMin > 720 ? checkOutMin - 1440 : checkOutMin;
      checkOutDiff = adjustedCheckOutMin - shiftEndMin;
    } else {
      checkOutDiff = checkOutMin - shiftEndMin;
    }
    if (checkOutDiff < -15) {
      isEarlyCheckOut = true;
    } else if (checkOutDiff > 15) {
      isLateCheckOut = true;
    }
  }

  return {
    ...rec,
    is_late_check_in: isLateCheckIn,
    is_early_check_out: isEarlyCheckOut,
    is_late_check_out: isLateCheckOut,
  };
};

// Zod validation schemas
const salaryProfileSchema = z.object({
  employeeId: z.string().uuid('Invalid Employee ID'),
  baseSalary: z.preprocess((val) => (val === '' || val === undefined || val === null ? 0 : Number(val)), z.number().nonnegative('Base salary must be non-negative')),
  allowances: z.preprocess((val) => (val === '' || val === undefined || val === null ? 0 : Number(val)), z.number().nonnegative('Allowances must be non-negative')),
  deductions: z.preprocess((val) => (val === '' || val === undefined || val === null ? 0 : Number(val)), z.number().nonnegative('Deductions must be non-negative')),
  bankName: z.preprocess((val) => (val === '' || val === undefined ? null : val), z.string().optional().nullable()),
  accountNumber: z.preprocess((val) => (val === '' || val === undefined ? null : val), z.string().optional().nullable()),
  ifscCode: z.preprocess((val) => (val === '' || val === undefined ? null : val), z.string().optional().nullable()),
  panNumber: z.preprocess((val) => (val === '' || val === undefined ? null : val), z.string().optional().nullable()),
});

const employeeAttendanceSchema = z.object({
  employeeId: z.string().uuid('Invalid Employee ID'),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date format must be YYYY-MM-DD'),
  status: z.enum(['present', 'absent', 'half_day', 'leave_paid', 'leave_unpaid']),
  checkIn: z.string().optional().nullable(),
  checkOut: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

const advanceSalarySchema = z.object({
  employeeId: z.string().uuid('Invalid Employee ID'),
  amount: z.preprocess((val) => Number(val), z.number().positive('Amount must be positive')),
  repaymentMonthly: z.preprocess((val) => Number(val), z.number().positive('Repayment must be positive')),
  remarks: z.string().optional().nullable(),
});

const processPayrollSchema = z.object({
  employeeId: z.string().uuid('Invalid Employee ID'),
  monthYear: z.string().regex(/^\d{4}-\d{2}$/, 'Format must be YYYY-MM'),
  bonus: z.preprocess((val) => Number(val || 0), z.number().nonnegative('Bonus must be non-negative')),
  remarks: z.string().optional().nullable(),
});

/**
 * 1. Employee Salary Profiles CRUD
 */
export const getSalaryProfiles = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    let q = `
      SELECT u.id as employee_id, esp.base_salary, esp.allowances, esp.deductions,
             esp.bank_name, esp.account_number, esp.ifsc_code, esp.pan_number,
             u.name as employee_name, u.email as employee_email, u.mobile as employee_mobile,
             b.name as branch_name, r.name as role_name
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN branches b ON u.branch_id = b.id
      LEFT JOIN employee_salary_profiles esp ON u.id = esp.employee_id
      WHERE u.tenant_id = $1 AND r.name != 'Super Admin' AND u.is_active = true
    `;
    const params = [tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      q += " AND u.branch_id = $2 AND r.name != 'Branch Admin'";
      params.push(adminBranchId);
    }
    q += ' ORDER BY u.name ASC';

    const result = await query(q, params);
    res.status(200).json({ success: true, salaryProfiles: result.rows });
  } catch (err) {
    console.error('Error fetching salary profiles:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch salary profiles.' });
  }
};

export const getSalaryProfile = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const employeeId = req.params.employeeId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    let q = `
      SELECT u.id, u.name, u.email, u.mobile, u.branch_id,
             esp.base_salary, esp.allowances, esp.deductions,
             esp.bank_name, esp.account_number, esp.ifsc_code, esp.pan_number,
             r.name as role_name
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN employee_salary_profiles esp ON u.id = esp.employee_id
      WHERE u.id = $1 AND u.tenant_id = $2
    `;
    const params = [employeeId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      q += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      params.push(adminBranchId);
    }

    const result = await query(q, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee salary profile not found.' });
    }
    res.status(200).json({ success: true, profile: result.rows[0] });
  } catch (err) {
    console.error('Error fetching employee salary profile:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch employee salary profile.' });
  }
};

export const saveSalaryProfile = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = salaryProfileSchema.parse(req.body);
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    // Verify employee belongs to tenant and branch scoped
    let empCheckQuery = `
      SELECT u.id, u.branch_id 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1 AND u.tenant_id = $2
    `;
    const empCheckParams = [data.employeeId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      empCheckQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      empCheckParams.push(adminBranchId);
    }
    const empCheckRes = await query(empCheckQuery, empCheckParams);
    if (empCheckRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found or unauthorized.' });
    }

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      // Save salary profile settings
      const result = await dbClient.query(
        `INSERT INTO employee_salary_profiles (
           employee_id, base_salary, allowances, deductions, bank_name, account_number, ifsc_code, pan_number
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (employee_id) DO UPDATE SET
           base_salary = EXCLUDED.base_salary,
           allowances = EXCLUDED.allowances,
           deductions = EXCLUDED.deductions,
           bank_name = EXCLUDED.bank_name,
           account_number = EXCLUDED.account_number,
           ifsc_code = EXCLUDED.ifsc_code,
           pan_number = EXCLUDED.pan_number,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          data.employeeId,
          data.baseSalary,
          data.allowances,
          data.deductions,
          data.bankName || null,
          data.accountNumber || null,
          data.ifscCode || null,
          data.panNumber || null
        ]
      );

      // Also update base_salary in users table to keep it consistent
      await dbClient.query(
        'UPDATE users SET salary = $1 WHERE id = $2',
        [data.baseSalary, data.employeeId]
      );

      await dbClient.query('COMMIT');
      res.status(200).json({
        success: true,
        message: 'Salary profile configuration saved successfully.',
        profile: result.rows[0]
      });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      const msg = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ');
      return res.status(400).json({ success: false, message: msg, errors: err.errors });
    }
    console.error('Error saving salary profile:', err);
    res.status(500).json({ success: false, message: 'Failed to configure salary profile.' });
  }
};

/**
 * 2. Employee Attendance logger
 */
export const getEmployeeAttendance = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId as string;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;
    const monthYear = req.query.monthYear as string; // Format: YYYY-MM
    
    if (!monthYear || !/^\d{4}-\d{2}$/.test(monthYear)) {
      return res.status(400).json({ success: false, message: 'Invalid monthYear format (expected YYYY-MM).' });
    }

    let q = `
      SELECT ea.*, u.name as employee_name, u.email as employee_email, b.name as branch_name
      FROM employee_attendance ea
      JOIN users u ON ea.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE u.tenant_id = $1 AND TO_CHAR(ea.attendance_date, 'YYYY-MM') = $2
    `;
    const params = [tenantId, monthYear];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      q += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      params.push(adminBranchId);
    }
    q += ' ORDER BY ea.attendance_date DESC, u.name ASC';

    const result = await query(q, params);
    const config = await getTenantShiftConfig(tenantId);
    const enriched = result.rows.map(row => enrichAttendanceRecord(row, config));
    res.status(200).json({ success: true, attendanceRecords: enriched });
  } catch (err) {
    console.error('Error fetching employee attendance:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch attendance logs.' });
  }
};

export const saveEmployeeAttendance = async (req: Request, res: Response) => {
  try {
    const data = employeeAttendanceSchema.parse(req.body);
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    // Verify employee belongs to scoped branch/tenant
    let empQuery = `
      SELECT u.id, u.branch_id 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1 AND u.tenant_id = $2
    `;
    const empParams = [data.employeeId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      empQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      empParams.push(adminBranchId);
    }
    const empRes = await query(empQuery, empParams);
    if (empRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found or unauthorized.' });
    }

    const result = await query(
      `INSERT INTO employee_attendance (employee_id, attendance_date, status, check_in, check_out, remarks)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (employee_id, attendance_date) DO UPDATE SET
         status = EXCLUDED.status,
         check_in = EXCLUDED.check_in,
         check_out = EXCLUDED.check_out,
         remarks = EXCLUDED.remarks
       RETURNING *`,
      [
        data.employeeId,
        data.attendanceDate,
        data.status,
        data.checkIn || null,
        data.checkOut || null,
        data.remarks || null
      ]
    );

    res.status(200).json({
      success: true,
      message: 'Attendance record saved successfully.',
      attendance: result.rows[0]
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error saving employee attendance:', err);
    res.status(500).json({ success: false, message: 'Failed to record attendance.' });
  }
};

/**
 * 3. Advance Salary requests
 */
export const getAdvances = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    let q = `
      SELECT ads.*, u.name as employee_name, u.email as employee_email, b.name as branch_name,
             ap.name as approved_by_name
      FROM advance_salaries ads
      JOIN users u ON ads.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN branches b ON u.branch_id = b.id
      LEFT JOIN users ap ON ads.approved_by = ap.id
      WHERE u.tenant_id = $1
    `;
    const params = [tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      q += " AND u.branch_id = $2 AND r.name != 'Branch Admin'";
      params.push(adminBranchId);
    }
    q += ' ORDER BY ads.request_date DESC, ads.created_at DESC';

    const result = await query(q, params);
    res.status(200).json({ success: true, advances: result.rows });
  } catch (err) {
    console.error('Error fetching advances:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch advance requests.' });
  }
};

export const requestAdvance = async (req: Request, res: Response) => {
  try {
    const data = advanceSalarySchema.parse(req.body);
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    // Verify employee
    let empQuery = `
      SELECT u.id, u.branch_id 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1 AND u.tenant_id = $2
    `;
    const empParams = [data.employeeId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      empQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      empParams.push(adminBranchId);
    }
    const empRes = await query(empQuery, empParams);
    if (empRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found or unauthorized.' });
    }

    // Check if there is an active advance request with remaining balance > 0
    const activeCheck = await query(
      "SELECT id FROM advance_salaries WHERE employee_id = $1 AND remaining_balance > 0 AND status = 'approved'",
      [data.employeeId]
    );
    if (activeCheck.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Employee already has an active approved advance salary balance remaining.'
      });
    }

    const result = await query(
      `INSERT INTO advance_salaries (employee_id, amount, repayment_monthly, remaining_balance, status, remarks)
       VALUES ($1, $2, $3, $4, 'pending', $5)
       RETURNING *`,
      [data.employeeId, data.amount, data.repaymentMonthly, data.amount, data.remarks || null]
    );

    res.status(201).json({
      success: true,
      message: 'Advance salary request logged successfully awaiting approval.',
      advance: result.rows[0]
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error requesting advance:', err);
    res.status(500).json({ success: false, message: 'Failed to request advance salary.' });
  }
};

export const approveAdvance = async (req: Request, res: Response) => {
  try {
    const advanceId = req.params.id;
    const action = req.body.action; // 'approved' or 'rejected'
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;
    const adminId = req.user?.id;

    if (action !== 'approved' && action !== 'rejected') {
      return res.status(400).json({ success: false, message: "Invalid action. Expected 'approved' or 'rejected'." });
    }

    // Check advance exists and scoped
    let checkQuery = `
      SELECT ads.id, ads.status, u.branch_id, ads.amount
      FROM advance_salaries ads
      JOIN users u ON ads.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      WHERE ads.id = $1 AND u.tenant_id = $2
    `;
    const checkParams = [advanceId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      checkQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      checkParams.push(adminBranchId);
    }
    const checkRes = await query(checkQuery, checkParams);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Advance request not found.' });
    }

    const advance = checkRes.rows[0];
    if (advance.status !== 'pending') {
      return res.status(400).json({ success: false, message: `Advance request already ${advance.status}.` });
    }

    const result = await query(
      `UPDATE advance_salaries 
       SET status = $1::varchar, approved_by = $2, remaining_balance = CASE WHEN $1::varchar = 'approved' THEN amount ELSE 0 END
       WHERE id = $3
       RETURNING *`,
      [action, adminId, advanceId]
    );

    res.status(200).json({
      success: true,
      message: `Advance request status successfully set to '${action}'.`,
      advance: result.rows[0]
    });
  } catch (err) {
    console.error('Error approving advance:', err);
    res.status(500).json({ success: false, message: 'Failed to update advance request.' });
  }
};

/**
 * 4. Payroll Pre-calculation preview and Processing
 */
export const calculateSalaryPreview = async (req: Request, res: Response) => {
  try {
    const employeeId = req.query.employeeId as string;
    const monthYear = req.query.monthYear as string; // Format: YYYY-MM
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    if (!employeeId || !monthYear || !/^\d{4}-\d{2}$/.test(monthYear)) {
      return res.status(400).json({ success: false, message: 'Missing or invalid parameters.' });
    }

    // Scoped check
    let empCheckQuery = `
      SELECT u.id, u.branch_id 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1 AND u.tenant_id = $2
    `;
    const empCheckParams = [employeeId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      empCheckQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      empCheckParams.push(adminBranchId);
    }
    const empCheckRes = await query(empCheckQuery, empCheckParams);
    if (empCheckRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found or unauthorized.' });
    }

    // Resolve salary profile settings
    const profileRes = await query(
      'SELECT base_salary, allowances, deductions FROM employee_salary_profiles WHERE employee_id = $1',
      [employeeId]
    );
    let baseSalary = 0;
    let allowances = 0;
    let deductions = 0;
    if (profileRes.rows.length > 0) {
      baseSalary = parseFloat(profileRes.rows[0].base_salary || 0);
      allowances = parseFloat(profileRes.rows[0].allowances || 0);
      deductions = parseFloat(profileRes.rows[0].deductions || 0);
    } else {
      const userRes = await query('SELECT salary FROM users WHERE id = $1', [employeeId]);
      if (userRes.rows.length > 0 && userRes.rows[0].salary) {
        baseSalary = parseFloat(userRes.rows[0].salary || 0);
      }
    }

    // Resolve days in calendar month
    const [year, month] = monthYear.split('-').map(Number);
    const totalDays = new Date(year, month, 0).getDate();

    // Resolve attendance logs
    const attRes = await query(
      `SELECT status 
       FROM employee_attendance 
       WHERE employee_id = $1 AND TO_CHAR(attendance_date, 'YYYY-MM') = $2`,
      [employeeId, monthYear]
    );

    let presentDays = 0;
    let halfDays = 0;
    let leavePaid = 0;
    let unpaidLeaves = 0;

    attRes.rows.forEach((row: any) => {
      if (row.status === 'present') presentDays++;
      else if (row.status === 'leave_paid') leavePaid++;
      else if (row.status === 'half_day') {
        presentDays += 0.5;
        halfDays++;
        unpaidLeaves += 0.5;
      } else if (row.status === 'absent' || row.status === 'leave_unpaid') {
        unpaidLeaves++;
      }
    });

    const leaveDeduction = totalDays > 0 ? (baseSalary / totalDays) * unpaidLeaves : 0;

    // Resolve advance salaries repayments
    const advRes = await query(
      `SELECT id, remaining_balance, repayment_monthly 
       FROM advance_salaries 
       WHERE employee_id = $1 AND remaining_balance > 0 AND status = 'approved'
       ORDER BY request_date ASC LIMIT 1`,
      [employeeId]
    );

    let advanceDeduction = 0;
    let advanceRemaining = 0;
    if (advRes.rows.length > 0) {
      const activeAdv = advRes.rows[0];
      const rem = parseFloat(activeAdv.remaining_balance);
      const rep = parseFloat(activeAdv.repayment_monthly);
      advanceDeduction = Math.min(rem, rep);
      advanceRemaining = rem;
    }

    const netSalary = Math.max(0, baseSalary + allowances - deductions - leaveDeduction - advanceDeduction);

    res.status(200).json({
      success: true,
      calculation: {
        employeeId,
        monthYear,
        totalDays,
        presentDays,
        halfDays,
        leavePaid,
        unpaidLeaves,
        baseSalary,
        allowances,
        deductions,
        leaveDeduction: parseFloat(leaveDeduction.toFixed(2)),
        advanceDeduction: parseFloat(advanceDeduction.toFixed(2)),
        advanceRemaining: parseFloat(advanceRemaining.toFixed(2)),
        netSalary: parseFloat(netSalary.toFixed(2))
      }
    });
  } catch (err) {
    console.error('Error calculating salary preview:', err);
    res.status(500).json({ success: false, message: 'Failed to calculate salary preview.' });
  }
};

export const processPayroll = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const data = processPayrollSchema.parse(req.body);
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;
    const adminId = req.user?.id;

    // Scoped check
    let empQuery = `
      SELECT u.id, u.name, u.branch_id 
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1 AND u.tenant_id = $2
    `;
    const empParams = [data.employeeId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      empQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      empParams.push(adminBranchId);
    }
    const empRes = await query(empQuery, empParams);
    if (empRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found or unauthorized.' });
    }

    // Resolve salary profile settings
    const profileRes = await query(
      'SELECT base_salary, allowances, deductions FROM employee_salary_profiles WHERE employee_id = $1',
      [data.employeeId]
    );
    if (profileRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Configure Employee Salary Profile settings first before processing.'
      });
    }
    const profile = profileRes.rows[0];
    const baseSalary = parseFloat(profile.base_salary);
    const allowances = parseFloat(profile.allowances);
    const deductions = parseFloat(profile.deductions);

    // Resolve days in calendar month
    const [year, month] = data.monthYear.split('-').map(Number);
    const totalDays = new Date(year, month, 0).getDate();

    // Resolve attendance logs
    const attRes = await query(
      `SELECT status 
       FROM employee_attendance 
       WHERE employee_id = $1 AND TO_CHAR(attendance_date, 'YYYY-MM') = $2`,
      [data.employeeId, data.monthYear]
    );

    let unpaidLeaves = 0;
    attRes.rows.forEach((row: any) => {
      if (row.status === 'half_day') unpaidLeaves += 0.5;
      else if (row.status === 'absent' || row.status === 'leave_unpaid') unpaidLeaves++;
    });

    const leaveDeduction = totalDays > 0 ? (baseSalary / totalDays) * unpaidLeaves : 0;

    // Resolve advance salaries repayments
    const advRes = await query(
      `SELECT id, remaining_balance, repayment_monthly 
       FROM advance_salaries 
       WHERE employee_id = $1 AND remaining_balance > 0 AND status = 'approved'
       ORDER BY request_date ASC LIMIT 1`,
      [data.employeeId]
    );

    let advanceDeduction = 0;
    if (advRes.rows.length > 0) {
      const activeAdv = advRes.rows[0];
      advanceDeduction = Math.min(parseFloat(activeAdv.remaining_balance), parseFloat(activeAdv.repayment_monthly));
    }

    const bonus = data.bonus || 0;
    const netSalary = Math.max(0, baseSalary + allowances - deductions - leaveDeduction - advanceDeduction + bonus);

    // Insert pending payslip
    const result = await query(
      `INSERT INTO payslips (
         employee_id, month_year, base_salary, allowances, deductions, bonus, 
         advance_deduction, unpaid_leaves, leave_deduction, net_salary, status, remarks, processed_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending', $11, $12)
       ON CONFLICT (employee_id, month_year) DO UPDATE SET
         base_salary = EXCLUDED.base_salary,
         allowances = EXCLUDED.allowances,
         deductions = EXCLUDED.deductions,
         bonus = EXCLUDED.bonus,
         advance_deduction = EXCLUDED.advance_deduction,
         unpaid_leaves = EXCLUDED.unpaid_leaves,
         leave_deduction = EXCLUDED.leave_deduction,
         net_salary = EXCLUDED.net_salary,
         status = 'pending',
         remarks = EXCLUDED.remarks,
         processed_by = EXCLUDED.processed_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        data.employeeId,
        data.monthYear,
        baseSalary,
        allowances,
        deductions,
        bonus,
        advanceDeduction,
        unpaidLeaves,
        parseFloat(leaveDeduction.toFixed(2)),
        parseFloat(netSalary.toFixed(2)),
        data.remarks || null,
        adminId
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Monthly payroll processed successfully. Awaiting approval.',
      payslip: result.rows[0]
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error processing payroll:', err);
    res.status(500).json({ success: false, message: 'Failed to process monthly payroll.' });
  }
};

export const approvePayslip = async (req: Request, res: Response) => {
  try {
    const payslipId = req.params.id;
    const action = req.body.action; // 'approved' or 'cancelled'
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;
    const adminId = req.user?.id;

    if (action !== 'approved' && action !== 'cancelled') {
      return res.status(400).json({ success: false, message: "Invalid action. Expected 'approved' or 'cancelled'." });
    }

    // Scoped check
    let checkQuery = `
      SELECT p.id, p.status, u.branch_id
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      WHERE p.id = $1 AND u.tenant_id = $2
    `;
    const checkParams = [payslipId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      checkQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      checkParams.push(adminBranchId);
    }
    const checkRes = await query(checkQuery, checkParams);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Payslip not found.' });
    }

    const payslip = checkRes.rows[0];
    if (payslip.status !== 'pending') {
      return res.status(400).json({ success: false, message: `Payslip already ${payslip.status}.` });
    }

    const result = await query(
      `UPDATE payslips 
       SET status = $1, approved_by = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [action, adminId, payslipId]
    );

    res.status(200).json({
      success: true,
      message: `Payslip successfully marked as '${action}'.`,
      payslip: result.rows[0]
    });
  } catch (err) {
    console.error('Error approving payslip:', err);
    res.status(500).json({ success: false, message: 'Failed to update payslip.' });
  }
};

export const payPayslip = async (req: Request, res: Response) => {
  const client = pool;
  try {
    const payslipId = req.params.id;
    const paymentMode = req.body.paymentMode || 'upi';
    const remarks = req.body.remarks || '';
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;
    const adminId = req.user?.id;

    if (!['upi', 'bank_transfer', 'cash', 'cheque'].includes(paymentMode)) {
      return res.status(400).json({ success: false, message: 'Invalid payment mode.' });
    }

    // Scoped check
    let checkQuery = `
      SELECT p.*, u.branch_id, u.name as employee_name
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      WHERE p.id = $1 AND u.tenant_id = $2
    `;
    const checkParams = [payslipId, tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      checkQuery += " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      checkParams.push(adminBranchId);
    }
    const checkRes = await query(checkQuery, checkParams);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Payslip not found.' });
    }

    const payslip = checkRes.rows[0];
    if (payslip.status !== 'approved') {
      return res.status(400).json({ success: false, message: `Payslip is in '${payslip.status}' status. Payment requires 'approved' status.` });
    }

    const employeeBranchId = payslip.branch_id;
    if (!employeeBranchId) {
      return res.status(400).json({ success: false, message: 'Employee has no assigned branch.' });
    }

    const dbClient = await client.connect();
    try {
      await dbClient.query('BEGIN');

      // 1. Update Payslip status to paid
      const payRes = await dbClient.query(
        `UPDATE payslips
         SET status = 'paid', payment_mode = $1, payment_date = CURRENT_TIMESTAMP, paid_by = $2, remarks = COALESCE($3, remarks), updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING *`,
        [paymentMode, adminId, remarks || null, payslipId]
      );

      // 2. Auto-log as Branch Expense
      const amount = parseFloat(payslip.net_salary);
      const expenseRemarks = `Salary paid to ${payslip.employee_name} for ${payslip.month_year} (Base: ₹${payslip.base_salary}, Allowances: ₹${payslip.allowances}, Deductions: ₹${payslip.deductions}, Leave Ded: ₹${payslip.leave_deduction}, Advance Ded: ₹${payslip.advance_deduction}, Bonus: ₹${payslip.bonus}). ${remarks || ''}`.trim();
      await dbClient.query(
        `INSERT INTO expenses (branch_id, category, amount, expense_date, remarks, logged_by)
         VALUES ($1, 'salary', $2, CURRENT_DATE, $3, $4)`,
        [employeeBranchId, amount, expenseRemarks, adminId]
      );

      // 3. Update active approved advance remaining balance if advance was deducted
      const advanceDeducted = parseFloat(payslip.advance_deduction);
      if (advanceDeducted > 0) {
        const advRes = await dbClient.query(
          `SELECT id, remaining_balance 
           FROM advance_salaries 
           WHERE employee_id = $1 AND remaining_balance > 0 AND status = 'approved'
           ORDER BY request_date ASC LIMIT 1`,
          [payslip.employee_id]
        );

        if (advRes.rows.length > 0) {
          const adv = advRes.rows[0];
          const newBalance = Math.max(0, parseFloat(adv.remaining_balance) - advanceDeducted);
          const newStatus = newBalance === 0 ? 'fully_paid' : 'approved';
          await dbClient.query(
            'UPDATE advance_salaries SET remaining_balance = $1, status = $2 WHERE id = $3',
            [newBalance, newStatus, adv.id]
          );
        }
      }

      await dbClient.query('COMMIT');
      res.status(200).json({
        success: true,
        message: `Salary payment verified and logged as a branch expense.`,
        payslip: payRes.rows[0]
      });
    } catch (txErr) {
      await dbClient.query('ROLLBACK');
      throw txErr;
    } finally {
      dbClient.release();
    }
  } catch (err) {
    console.error('Error logging payslip payment:', err);
    res.status(500).json({ success: false, message: 'Failed to disburse payslip payment.' });
  }
};

/**
 * 5. Payslips Ledger & History
 */
export const getPayslips = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const isEmployee = req.user?.role === 'Employee';
    const adminBranchId = req.user?.branchId;
    const userId = req.user?.id;

    let q = `
      SELECT p.*, u.name as employee_name, u.email as employee_email, u.mobile as employee_mobile,
             b.name as branch_name, pr.name as processed_by_name, ap.name as approved_by_name,
             pa.name as paid_by_name
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN branches b ON u.branch_id = b.id
      LEFT JOIN users pr ON p.processed_by = pr.id
      LEFT JOIN users ap ON p.approved_by = ap.id
      LEFT JOIN users pa ON p.paid_by = pa.id
      WHERE u.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let paramIdx = 2;

    if (isEmployee) {
      // Employees only view their own slips
      q += ` AND p.employee_id = $${paramIdx}`;
      params.push(userId);
      paramIdx++;
    } else if (!isSuperAdmin) {
      // Branch Admins scoped by branch
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      q += ` AND u.branch_id = $${paramIdx} AND r.name != 'Branch Admin'`;
      params.push(adminBranchId);
      paramIdx++;
    }

    q += ' ORDER BY p.month_year DESC, p.created_at DESC';

    const result = await query(q, params);
    res.status(200).json({ success: true, payslips: result.rows });
  } catch (err) {
    console.error('Error fetching payslips ledger:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch payslips ledger.' });
  }
};

export const getPayslip = async (req: Request, res: Response) => {
  try {
    const payslipId = req.params.id;
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const isEmployee = req.user?.role === 'Employee';
    const adminBranchId = req.user?.branchId;
    const userId = req.user?.id;

    let q = `
      SELECT p.*, u.name as employee_name, u.email as employee_email, u.mobile as employee_mobile,
             b.name as branch_name, b.address as branch_address, b.contact_number as branch_contact,
             pr.name as processed_by_name, ap.name as approved_by_name, pa.name as paid_by_name,
             esp.bank_name, esp.account_number, esp.ifsc_code, esp.pan_number, r.name as role_name
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN branches b ON u.branch_id = b.id
      LEFT JOIN employee_salary_profiles esp ON u.id = esp.employee_id
      LEFT JOIN users pr ON p.processed_by = pr.id
      LEFT JOIN users ap ON p.approved_by = ap.id
      LEFT JOIN users pa ON p.paid_by = pa.id
      WHERE p.id = $1 AND u.tenant_id = $2
    `;
    const params = [payslipId, tenantId];

    const result = await query(q, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Payslip not found.' });
    }

    const payslip = result.rows[0];

    // Security scope checks
    if (isEmployee && payslip.employee_id !== userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized access to this payslip.' });
    }
    if (!isSuperAdmin && !isEmployee && (payslip.branch_id !== adminBranchId || payslip.role_name === 'Branch Admin')) {
      return res.status(403).json({ success: false, message: 'Unauthorized: Payslip belongs to another branch or branch admin.' });
    }

    res.status(200).json({ success: true, payslip });
  } catch (err) {
    console.error('Error fetching payslip details:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch payslip details.' });
  }
};

/**
 * 6. Payroll Analytics Dashboard reports
 */
export const getPayrollAnalytics = async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId;
    const isSuperAdmin = req.user?.role === 'Super Admin';
    const adminBranchId = req.user?.branchId;

    // Scoped queries filter
    let branchFilter = '';
    const params = [tenantId];
    if (!isSuperAdmin) {
      if (!adminBranchId) {
        return res.status(403).json({ success: false, message: 'Forbidden: Branch access required.' });
      }
      branchFilter = " AND u.branch_id = $2 AND r.name != 'Branch Admin'";
      params.push(adminBranchId);
    }

    // 1. Total salary paid
    const totalPaidRes = await query(
      `SELECT COALESCE(SUM(p.net_salary), 0) as total
       FROM payslips p
       JOIN users u ON p.employee_id = u.id
       JOIN roles r ON u.role_id = r.id
       WHERE u.tenant_id = $1 AND p.status = 'paid' ${branchFilter}`,
      params
    );
    const totalPaid = parseFloat(totalPaidRes.rows[0]?.total || '0');

    // 2. Pending approved payout sums
    const pendingPaidRes = await query(
      `SELECT COALESCE(SUM(p.net_salary), 0) as total
       FROM payslips p
       JOIN users u ON p.employee_id = u.id
       JOIN roles r ON u.role_id = r.id
       WHERE u.tenant_id = $1 AND p.status IN ('pending', 'approved') ${branchFilter}`,
      params
    );
    const pendingPaid = parseFloat(pendingPaidRes.rows[0]?.total || '0');

    // 3. Current month salary expense
    const currentMonth = new Date().toISOString().slice(0, 7);
    const monthParams = [tenantId, currentMonth];
    let monthBranchFilter = '';
    if (!isSuperAdmin) {
      monthBranchFilter = " AND u.branch_id = $3 AND r.name != 'Branch Admin'";
      monthParams.push(adminBranchId || '');
    }
    const monthRes = await query(
      `SELECT COALESCE(SUM(p.net_salary), 0) as total
       FROM payslips p
       JOIN users u ON p.employee_id = u.id
       JOIN roles r ON u.role_id = r.id
       WHERE u.tenant_id = $1 AND p.month_year = $2 ${monthBranchFilter}`,
      monthParams
    );
    const currentMonthExpense = parseFloat(monthRes.rows[0]?.total || '0');

    // 4. Monthly Payroll Trends (Last 6 Months)
    const trendsQuery = `
      SELECT p.month_year, COALESCE(SUM(p.net_salary), 0) as total
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      WHERE u.tenant_id = $1 AND p.status = 'paid' ${branchFilter}
      GROUP BY p.month_year
      ORDER BY p.month_year DESC
      LIMIT 6
    `;
    const trendsRes = await query(trendsQuery, params);
    const monthlyTrends = trendsRes.rows.reverse().map((row: any) => ({
      month: row.month_year,
      amount: parseFloat(row.total)
    }));

    // 5. Cost analysis by employee (Top paid list)
    const costQuery = `
      SELECT u.name as employee_name, COALESCE(SUM(p.net_salary), 0) as total_payout,
             COUNT(p.id) as processed_months, b.name as branch_name
      FROM payslips p
      JOIN users u ON p.employee_id = u.id
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE u.tenant_id = $1 AND p.status = 'paid' ${branchFilter}
      GROUP BY u.id, u.name, b.name
      ORDER BY total_payout DESC
      LIMIT 6
    `;
    const costRes = await query(costQuery, params);
    const employeeCost = costRes.rows.map((row: any) => ({
      name: row.employee_name,
      amount: parseFloat(row.total_payout),
      months: parseInt(row.processed_months || '0', 10),
      branch: row.branch_name || 'Global'
    }));

    // 6. Branch wise payroll comparison (Super admin comparison)
    let branchComparison: any[] = [];
    if (isSuperAdmin) {
      const compRes = await query(
        `SELECT b.name as branch_name, COALESCE(SUM(p.net_salary), 0) as total_payroll,
                COUNT(DISTINCT u.id) as employees_count
         FROM users u
         JOIN branches b ON u.branch_id = b.id
         LEFT JOIN payslips p ON u.id = p.employee_id AND p.status = 'paid'
         WHERE u.tenant_id = $1
         GROUP BY b.id, b.name
         ORDER BY total_payroll DESC`,
        [tenantId]
      );
      branchComparison = compRes.rows.map((row: any) => ({
        branch: row.branch_name,
        amount: parseFloat(row.total_payroll),
        employees: parseInt(row.employees_count || '0', 10)
      }));
    }

    res.status(200).json({
      success: true,
      analytics: {
        totalPaid,
        pendingPaid,
        currentMonthExpense,
        monthlyTrends,
        employeeCost,
        branchComparison
      }
    });
  } catch (err) {
    console.error('Error fetching payroll analytics:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch payroll reports.' });
  }
};

/**
 * Get logged-in employee's attendance status for today
 */
export const getEmployeeTodayAttendance = async (req: Request, res: Response) => {
  try {
    const employeeId = req.user?.id;
    if (!employeeId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    // Get employee's assigned shift type
    const userRes = await query(`SELECT shift_type FROM users WHERE id = $1`, [employeeId]);
    const assignedShift = userRes.rows[0]?.shift_type || 'day';

    const config = await getTenantShiftConfig(req.tenantId as string);
    const tz = config.timezone;
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(yesterday);

    // Check for open session (no check-out) from today or yesterday
    const openRecord = await query(
      `SELECT * FROM employee_attendance 
       WHERE employee_id = $1 
         AND (attendance_date = $2 OR attendance_date = $3)
         AND check_out IS NULL
       ORDER BY attendance_date DESC LIMIT 1`,
      [employeeId, todayStr, yesterdayStr]
    );

    let attendance = openRecord.rows[0] || null;

    // If no open session, look for any completed session on today's calendar date
    if (!attendance) {
      const completedToday = await query(
        `SELECT * FROM employee_attendance 
         WHERE employee_id = $1 AND attendance_date = $2`,
        [employeeId, todayStr]
      );
      attendance = completedToday.rows[0] || null;
    }

    res.status(200).json({ success: true, attendance: enrichAttendanceRecord(attendance, config), assignedShift });
  } catch (err) {
    console.error('Error fetching today employee attendance:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch today attendance status.' });
  }
};

/**
 * Record logged-in employee's daily check-in
 */
export const employeeCheckIn = async (req: Request, res: Response) => {
  try {
    const employeeId = req.user?.id;
    if (!employeeId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const config = await getTenantShiftConfig(req.tenantId as string);
    const tz = config.timezone;
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    const checkInTime = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date());

    // Fetch user's shift_type to log with attendance
    const userRes = await query(`SELECT shift_type FROM users WHERE id = $1`, [employeeId]);
    const userShift = userRes.rows[0]?.shift_type || 'day';

    const result = await query(
      `INSERT INTO employee_attendance (employee_id, attendance_date, status, check_in, shift_type)
       VALUES ($1, $2, 'present', $3, $4)
       ON CONFLICT (employee_id, attendance_date) DO UPDATE SET
         status = 'present',
         shift_type = EXCLUDED.shift_type,
         check_in = COALESCE(employee_attendance.check_in, EXCLUDED.check_in)
       RETURNING *`,
      [employeeId, todayStr, checkInTime, userShift]
    );

    res.status(200).json({
      success: true,
      message: 'Daily Check-In recorded successfully.',
      attendance: enrichAttendanceRecord(result.rows[0], config)
    });
  } catch (err) {
    console.error('Error logging employee check-in:', err);
    res.status(500).json({ success: false, message: 'Failed to record check-in.' });
  }
};

/**
 * Record logged-in employee's daily check-out
 */
export const employeeCheckOut = async (req: Request, res: Response) => {
  try {
    const employeeId = req.user?.id;
    if (!employeeId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const config = await getTenantShiftConfig(req.tenantId as string);
    const tz = config.timezone;
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(yesterday);
    const checkOutTime = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date());

    // Look for active open record from today or yesterday
    const openRecord = await query(
      `SELECT id FROM employee_attendance 
       WHERE employee_id = $1 
         AND (attendance_date = $2 OR attendance_date = $3)
         AND check_out IS NULL
       ORDER BY attendance_date DESC LIMIT 1`,
      [employeeId, todayStr, yesterdayStr]
    );

    if (openRecord.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'You must check-in first before checking out.' });
    }

    const targetRecordId = openRecord.rows[0].id;

    const result = await query(
      `UPDATE employee_attendance
       SET check_out = $1, status = 'present'
       WHERE id = $2
       RETURNING *`,
      [checkOutTime, targetRecordId]
    );

    res.status(200).json({
      success: true,
      message: 'Daily Check-Out recorded successfully.',
      attendance: enrichAttendanceRecord(result.rows[0], config)
    });
  } catch (err) {
    console.error('Error logging employee check-out:', err);
    res.status(500).json({ success: false, message: 'Failed to record check-out.' });
  }
};

/**
 * Get employee shift settings configuration for tenant
 */
export const getEmployeeShiftSettings = async (req: Request, res: Response) => {
  try {
    const config = await getTenantShiftConfig(req.tenantId as string);
    res.status(200).json({ success: true, settings: config });
  } catch (err) {
    console.error('Error fetching employee shift settings:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch shift configuration.' });
  }
};

/**
 * Update employee shift settings configuration for tenant
 */
export const updateEmployeeShiftSettings = async (req: Request, res: Response) => {
  try {
    const settingsSchema = z.object({
      timezone: z.string().min(2),
      day_start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      day_end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      night_start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      night_end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    });

    const data = settingsSchema.parse(req.body);

    const result = await query(
      `INSERT INTO employee_shift_settings (
         tenant_id, timezone, day_start_time, day_end_time, night_start_time, night_end_time, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
       ON CONFLICT (tenant_id) DO UPDATE SET
         timezone = EXCLUDED.timezone,
         day_start_time = EXCLUDED.day_start_time,
         day_end_time = EXCLUDED.day_end_time,
         night_start_time = EXCLUDED.night_start_time,
         night_end_time = EXCLUDED.night_end_time,
         updated_at = CURRENT_TIMESTAMP
       RETURNING timezone,
                 day_start_time::text as day_start,
                 day_end_time::text as day_end,
                 night_start_time::text as night_start,
                 night_end_time::text as night_end`,
      [req.tenantId as string, data.timezone, data.day_start_time, data.day_end_time, data.night_start_time, data.night_end_time]
    );

    res.status(200).json({
      success: true,
      message: 'Employee shift timings updated successfully.',
      settings: result.rows[0],
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, errors: err.errors });
    }
    console.error('Error updating employee shift settings:', err);
    res.status(500).json({ success: false, message: 'Failed to save shift configuration.' });
  }
};


