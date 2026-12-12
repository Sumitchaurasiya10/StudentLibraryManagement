import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import {
  adminGetLeaves,
  adminUpdateLeaveStatus,
  adminGetSeatChanges,
  adminUpdateSeatChangeStatus,
  adminGetWaitingList,
  adminAllocateFromWaitingList
} from '../controllers/student-portal.controller';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsRead,
  deleteNotification,
  broadcastAnnouncement,
  archiveNotification,
  restoreNotification,
  bulkNotificationAction,
  getNotificationSettings,
  updateNotificationSettings,
  getScheduledAnnouncements,
  cancelScheduledAnnouncement,
  getNotificationAnalytics
} from '../controllers/notifications.controller';
import { getActivityFeed } from '../controllers/activity.controller';
import {
  createBranch,
  getBranches,
  getBranchById,
  updateBranch,
  deleteBranch,
  createFloor,
  getFloors,
  updateFloor,
  deleteFloor,
  createRoom,
  getRooms,
  updateRoom,
  deleteRoom,
  createShift,
  getShifts,
  updateShift,
  deleteShift,
  createPlan,
  getPlans,
  updatePlan,
  deletePlan,
  getSeatTypes,
  createSeatType,
  updateSeatType,
  deleteSeatType,
  getPermissions,
  getRoles,
  createRole,
  updateRole,
  deleteRole,
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getExpenses,
  createExpense,
  deleteExpense,
  sendBulkNotification,
  getDashboardStats,
  paySalary,
  paySalaryBulk,
  paySalarySelected,
  getSalaryPayments,
} from '../controllers/admin.controller';

const router = Router();

// Apply auth middleware to all admin configuration routes
router.use(authenticateJWT);

// Branches routes
router.post('/branches', checkPermission('admin:all'), createBranch);
router.get('/branches', getBranches);
router.get('/branches/:id', getBranchById);
router.put('/branches/:id', checkPermission('admin:all'), updateBranch);
router.delete('/branches/:id', checkPermission('admin:all'), deleteBranch);

// Floors routes
router.post('/floors', checkPermission('seat:write'), createFloor);
router.get('/floors', getFloors);
router.put('/floors/:id', checkPermission('seat:write'), updateFloor);
router.delete('/floors/:id', checkPermission('seat:write'), deleteFloor);

// Rooms routes
router.post('/rooms', checkPermission('seat:write'), createRoom);
router.get('/rooms', getRooms);
router.put('/rooms/:id', checkPermission('seat:write'), updateRoom);
router.delete('/rooms/:id', checkPermission('seat:write'), deleteRoom);

// Shifts routes
router.post('/shifts', checkPermission('seat:write'), createShift);
router.get('/shifts', getShifts);
router.put('/shifts/:id', checkPermission('seat:write'), updateShift);
router.delete('/shifts/:id', checkPermission('seat:write'), deleteShift);

// Subscription Plans routes
router.post('/plans', checkPermission('billing:read'), createPlan);
router.get('/plans', getPlans);
router.put('/plans/:id', checkPermission('billing:read'), updatePlan);
router.delete('/plans/:id', checkPermission('billing:read'), deletePlan);

// Seat Types routes
router.post('/seat-types', checkPermission('seat:write'), createSeatType);
router.get('/seat-types', getSeatTypes);
router.put('/seat-types/:id', checkPermission('seat:write'), updateSeatType);
router.delete('/seat-types/:id', checkPermission('seat:write'), deleteSeatType);

// Roles & Permissions routes
router.get('/permissions', checkPermission('employee:read'), getPermissions);
router.get('/roles', checkPermission('employee:read'), getRoles);
router.post('/roles', checkPermission('employee:write'), createRole);
router.put('/roles/:id', checkPermission('employee:write'), updateRole);
router.delete('/roles/:id', checkPermission('employee:write'), deleteRole);

// Employees routes
router.get('/employees', checkPermission('employee:read'), getEmployees);
router.get('/employees/:id', checkPermission('employee:read'), getEmployeeById);
router.post('/employees', checkPermission('employee:write'), createEmployee);
router.put('/employees/:id', checkPermission('employee:write'), updateEmployee);
router.delete('/employees/:id', checkPermission('employee:delete'), deleteEmployee);
router.post('/salary-payments', checkPermission('employee:write'), paySalary);
router.post('/salary-payments/bulk', checkPermission('employee:write'), paySalaryBulk);
router.post('/salary-payments/selected', checkPermission('employee:write'), paySalarySelected);
router.get('/salary-payments', checkPermission('employee:read'), getSalaryPayments);

// Expenses routes
router.get('/expenses', checkPermission('billing:read'), getExpenses);
router.post('/expenses', checkPermission('expense:write'), createExpense);
router.delete('/expenses/:id', checkPermission('expense:write'), deleteExpense);

// Notifications/Announcements route
router.post('/notifications/send-reminder', checkPermission('admin:all'), sendBulkNotification);

// Dashboard Stats route
router.get('/dashboard-stats', getDashboardStats);

// Student Leave Requests Review
router.get('/leaves', checkPermission('student:read'), adminGetLeaves);
router.put('/leaves/:id', checkPermission('student:write'), adminUpdateLeaveStatus);

// Student Seat Change Requests Review
router.get('/seat-changes', checkPermission('student:read'), adminGetSeatChanges);
router.put('/seat-changes/:id', checkPermission('student:write'), adminUpdateSeatChangeStatus);

// Notification Broadcasting
router.post('/notifications', checkPermission('student:write'), broadcastAnnouncement);

// Centralized User Notifications
router.get('/notifications', getNotifications);
router.put('/notifications/read-all', markAllNotificationsRead);
router.put('/notifications/:id/read', markNotificationAsRead);
router.put('/notifications/:id/archive', archiveNotification);
router.put('/notifications/:id/restore', restoreNotification);
router.delete('/notifications/:id', deleteNotification);
router.post('/notifications/bulk', bulkNotificationAction);
router.get('/notifications/settings', getNotificationSettings);
router.put('/notifications/settings', updateNotificationSettings);
router.get('/notifications/scheduled', checkPermission('student:write'), getScheduledAnnouncements);
router.delete('/notifications/scheduled/:id', checkPermission('student:write'), cancelScheduledAnnouncement);
router.get('/notifications/analytics', checkPermission('billing:read'), getNotificationAnalytics);

// Activity Feed Audit Log
router.get('/activity-feed', getActivityFeed);

// Waiting List Queue Review and Allocation
router.get('/waiting-list', checkPermission('student:read'), adminGetWaitingList);
router.post('/waiting-list/:id/allocate', checkPermission('student:write'), adminAllocateFromWaitingList);

export default router;
