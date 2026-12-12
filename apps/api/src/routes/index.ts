import { Router } from 'express';
import { tenantResolver, authenticateJWT } from '../middlewares/auth.middleware';
import { getStudentQRCard } from '../controllers/attendance.controller';
import { studentLogin } from '../controllers/auth.controller';
import authRouter from './auth.routes';
import adminRouter from './admin.routes';
import seatRouter from './seat.routes';
import studentRouter from './student.routes';
import attendanceRouter from './attendance.routes';
import billingRouter from './billing.routes';
import aiRouter from './ai.routes';
import studentPortalRouter from './student-portal.routes';
import complaintsRouter from './complaints.routes';
import payrollRouter from './payroll.routes';
import platformRouter from './platform.routes';

import { getDatabaseInfo } from '../config/database';

const router = Router();

// Public health check & safe database diagnostic endpoint
router.get('/health', (req, res) => {
  const dbInfo = getDatabaseInfo();
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    database: {
      host: dbInfo.host,
      database: dbInfo.database,
      user: dbInfo.user,
      environment: dbInfo.environment,
    }
  });
});

// Platform management routes for software administrator
router.use('/platform', platformRouter);

// Tenant resolving middleware for all client interactions
router.use(tenantResolver);

// Register Modular Sub-routers
router.post('/student/auth/login', studentLogin);
router.use('/auth', authRouter);
router.use('/admin', adminRouter);
router.use('/seats', seatRouter);
router.use('/students', studentRouter);
router.use('/attendance', attendanceRouter);
router.use('/billing', billingRouter);
router.use('/ai', aiRouter);
router.use('/student-portal', studentPortalRouter);
router.use('/complaints', complaintsRouter);
router.use('/admin/payroll', payrollRouter);

// Gate access QR Card endpoint
router.get('/student/qr-card', authenticateJWT, getStudentQRCard);

export default router;
