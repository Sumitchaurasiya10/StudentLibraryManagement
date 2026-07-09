import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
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
  getTopStudents
} from '../controllers/attendance.controller';

const router = Router();

router.use(authenticateJWT);

// Session check-in/out logs
router.post('/check-in', checkIn);
router.post('/check-out', checkOut);
router.get('/history', getAttendanceHistory);
router.get('/today', getTodaySession);

// Analytics
router.get('/analytics', getAttendanceAnalytics);
router.get('/streak', getStreak);
router.get('/heatmap', getHeatmap);
router.get('/occupancy', getOccupancy);

// QR Gate checking
router.post('/scan', scanQR);

// Reports & Leaderboards
router.get('/reports', checkPermission('student:read'), getAttendanceReports);
router.get('/export', checkPermission('student:read'), exportAttendanceReports);
router.get('/top-students', checkPermission('student:read'), getTopStudents);

export default router;
