import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import { collectFee, getInvoices, payDue } from '../controllers/billing.controller';

const router = Router();

router.use(authenticateJWT);

router.post('/collect', checkPermission('billing:collect'), collectFee);
router.post('/pay-due', checkPermission('billing:collect'), payDue);
router.get('/history', checkPermission('billing:read'), getInvoices);

export default router;
