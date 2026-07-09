import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import {
  getSalaryProfiles,
  getSalaryProfile,
  saveSalaryProfile,
  getEmployeeAttendance,
  saveEmployeeAttendance,
  getAdvances,
  requestAdvance,
  approveAdvance,
  calculateSalaryPreview,
  processPayroll,
  approvePayslip,
  payPayslip,
  getPayslips,
  getPayslip,
  getPayrollAnalytics,
  getEmployeeTodayAttendance,
  employeeCheckIn,
  employeeCheckOut,
  getEmployeeShiftSettings,
  updateEmployeeShiftSettings
} from '../controllers/payroll.controller';

const router = Router();

// Apply auth middleware to all payroll routes
router.use(authenticateJWT);

// Profiles
router.get('/profiles', checkPermission('employee:read'), getSalaryProfiles);
router.get('/profiles/:employeeId', checkPermission('employee:read'), getSalaryProfile);
router.post('/profiles', checkPermission('employee:write'), saveSalaryProfile);

// Attendance
router.get('/attendance', checkPermission('employee:read'), getEmployeeAttendance);
router.post('/attendance', checkPermission('employee:write'), saveEmployeeAttendance);
router.get('/self-attendance/today', checkPermission('student:read'), getEmployeeTodayAttendance);
router.post('/self-attendance/check-in', checkPermission('student:read'), employeeCheckIn);
router.post('/self-attendance/check-out', checkPermission('student:read'), employeeCheckOut);

// Advances
router.get('/advances', checkPermission('employee:read'), getAdvances);
router.post('/advances', checkPermission('employee:write'), requestAdvance);
router.put('/advances/:id/approve', checkPermission('employee:write'), approveAdvance);

// Processing
router.get('/process/calculate', checkPermission('employee:write'), calculateSalaryPreview);
router.post('/process', checkPermission('employee:write'), processPayroll);
router.put('/process/:id/approve', checkPermission('employee:write'), approvePayslip);
router.post('/process/:id/pay', checkPermission('employee:write'), payPayslip);

// Slips & Ledger (Self access for employees and list for admin)
router.get('/payslips', checkPermission('student:read'), getPayslips);
router.get('/payslips/:id', checkPermission('student:read'), getPayslip);

// Analytics
router.get('/analytics', checkPermission('employee:read'), getPayrollAnalytics);

// Shift Settings
router.get('/shift-settings', checkPermission('employee:shift_read'), getEmployeeShiftSettings);
router.post('/shift-settings', checkPermission('employee:shift_write'), updateEmployeeShiftSettings);

export default router;
