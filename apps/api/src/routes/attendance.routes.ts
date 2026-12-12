import { Router } from 'express';
import { authenticateJWT, checkPermission, requireBranchAccess } from '../middlewares/auth.middleware';
import { 
  checkIn, 
  checkOut, 
  getAttendanceHistory, 
  getTodaySession, 
  getAttendanceAnalytics, 
  getStreak, 
  getHeatmap, 
  getOccupancy, 
  scanQR, 
  getAttendanceReports, 
  exportAttendanceReports,
  getTopStudents,
  getAttendanceConfig,
  updateAttendanceConfig,
  getActiveQRs,
  generateQR,
  revokeQR,
  getLiveDynamicQR,
  verifyGateQR,
  getLiveSessions,
  manualAttendanceAction,
  getDashboardSummary
} from '../controllers/attendance.controller';

const router = Router();

router.use(authenticateJWT);

// Session check-in/out logs
router.post('/check-in', checkIn);
router.post('/check-out', checkOut);
router.get('/history', requireBranchAccess, getAttendanceHistory);
router.get('/today', getTodaySession);

// QR Gate & Attendance Upgrade Endpoints (Enforcing Branch-Level Access)
router.get('/config/:branchId', requireBranchAccess, getAttendanceConfig);
router.put('/config/:branchId', requireBranchAccess, updateAttendanceConfig);
router.get('/qr/active/:branchId', requireBranchAccess, getActiveQRs);
router.post('/qr/generate', requireBranchAccess, generateQR);
router.post('/qr/revoke', requireBranchAccess, revokeQR);
router.get('/qr/dynamic/:branchId', requireBranchAccess, getLiveDynamicQR);
router.post('/verify-gate-qr', verifyGateQR);
router.get('/live-sessions/:branchId', requireBranchAccess, getLiveSessions);
router.post('/manual-action', requireBranchAccess, manualAttendanceAction);

// Analytics
router.get('/dashboard-summary', requireBranchAccess, getDashboardSummary);
router.get('/analytics', getAttendanceAnalytics);
router.get('/streak', getStreak);
router.get('/heatmap', getHeatmap);
router.get('/occupancy', requireBranchAccess, getOccupancy);

// Legacy QR Gate checking
router.post('/scan', scanQR);

// Reports & Leaderboards
router.get('/reports', checkPermission('student:read'), requireBranchAccess, getAttendanceReports);
router.get('/export', checkPermission('student:read'), requireBranchAccess, exportAttendanceReports);
router.get('/top-students', checkPermission('student:read'), requireBranchAccess, getTopStudents);

export default router;
