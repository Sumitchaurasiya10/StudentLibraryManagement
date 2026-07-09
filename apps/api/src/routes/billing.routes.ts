import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import { collectFee, getInvoices } from '../controllers/billing.controller';

const router = Router();

router.use(authenticateJWT);

router.post('/collect', checkPermission('billing:collect'), collectFee);
router.get('/history', checkPermission('billing:read'), getInvoices);

export default router;
