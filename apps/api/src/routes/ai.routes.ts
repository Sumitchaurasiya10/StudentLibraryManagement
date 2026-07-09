import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import { predictSeatOccupancy, forecastRevenue } from '../controllers/ai.controller';

const router = Router();

router.use(authenticateJWT);

router.get('/seat-prediction', checkPermission('seat:read'), predictSeatOccupancy);
router.get('/revenue-forecast', checkPermission('billing:read'), forecastRevenue);

export default router;
