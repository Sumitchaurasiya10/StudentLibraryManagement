import { Router } from 'express';
import { authenticateJWT, requirePlatformAdmin } from '../middlewares/auth.middleware';
import {
  getPlatformStats,
  listOrganizations,
  createOrganization,
  getOrganizationDetails,
  updateOrganizationStatus,
  resetUserPassword,
  getPlatformAuditLogs,
} from '../controllers/platform.controller';

const router = Router();

// All platform routes require valid JWT authentication and Platform Admin privileges
router.use(authenticateJWT, requirePlatformAdmin);

router.get('/stats', getPlatformStats);
router.get('/organizations', listOrganizations);
router.post('/organizations', createOrganization);
router.get('/organizations/:id', getOrganizationDetails);
router.patch('/organizations/:id/status', updateOrganizationStatus);
router.patch('/organizations/:id/users/:userId/password', resetUserPassword);
router.get('/audit-logs', getPlatformAuditLogs);

export default router;
