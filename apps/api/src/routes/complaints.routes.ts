import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import { createComplaint, getComplaints, updateComplaint } from '../controllers/complaints.controller';

const router = Router();

router.use(authenticateJWT);

router.post('/', createComplaint);
router.get('/', getComplaints);
router.put('/:id', checkPermission('employee:write'), updateComplaint);

export default router;
