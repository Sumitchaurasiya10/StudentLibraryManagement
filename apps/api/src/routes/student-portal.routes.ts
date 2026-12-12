import { Router } from 'express';
import { authenticateJWT } from '../middlewares/auth.middleware';
import { 
  getStudentDashboard, 
  getRenewalPreview,
  renewPlanOnline,
  requestLeave,
  getStudentLeaves,
  requestSeatChange,
  getStudentSeatChanges,
  getAvailableSeatsPortal,
  updateStudentPortalProfile,
  joinWaitingList,
  getStudentWaitingList,
  getStudentReceipts,
  getStudentReceiptById,
  downloadStudentReceipt,
  cancelWaitingList,
  getAttendanceAnalytics,
  getMonthlyAttendance,
  getStudentActivityHistory,
  getSeatLayoutPortal,
  getFloorLayoutPortal
} from '../controllers/student-portal.controller';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsRead,
  deleteNotification,
  archiveNotification,
  restoreNotification,
  bulkNotificationAction,
  getNotificationSettings,
  updateNotificationSettings
} from '../controllers/notifications.controller';
import { getActivityFeed } from '../controllers/activity.controller';

const router = Router();

// Apply auth middleware to all student portal operations
router.use(authenticateJWT);

router.get('/dashboard', getStudentDashboard);
router.get('/renewal-preview', getRenewalPreview);
router.post('/renew', renewPlanOnline);

// Receipts
router.get('/receipts', getStudentReceipts);
router.get('/receipts/:id', getStudentReceiptById);
router.get('/receipts/:id/download', downloadStudentReceipt);

// Leave Requests
router.post('/leaves', requestLeave);
router.get('/leaves', getStudentLeaves);

// Seat Change Requests
router.post('/seat-changes', requestSeatChange);
router.get('/seat-changes', getStudentSeatChanges);
router.get('/available-seats', getAvailableSeatsPortal);

// Profile update
router.put('/profile', updateStudentPortalProfile);

// Notifications Center
router.get('/notifications', getNotifications);
router.put('/notifications/read-all', markAllNotificationsRead);
router.put('/notifications/:id/read', markNotificationAsRead);
router.put('/notifications/:id/archive', archiveNotification);
router.put('/notifications/:id/restore', restoreNotification);
router.delete('/notifications/:id', deleteNotification);
router.post('/notifications/bulk', bulkNotificationAction);
router.get('/notifications/settings', getNotificationSettings);
router.put('/notifications/settings', updateNotificationSettings);

// Activity Feed Audit Log
router.get('/activity-feed', getActivityFeed);

// Waiting List Queue
router.post('/waiting-list', joinWaitingList);
router.get('/waiting-list', getStudentWaitingList);
router.delete('/waiting-list/:id', cancelWaitingList);

// Attendance Analytics
router.get('/attendance/analytics', getAttendanceAnalytics);
router.get('/attendance/monthly', getMonthlyAttendance);

// Activity Timeline
router.get('/activity', getStudentActivityHistory);

// Seat Layout Visualization
router.get('/seat-layout', getSeatLayoutPortal);
router.get('/floor/:id/layout', getFloorLayoutPortal);

export default router;
