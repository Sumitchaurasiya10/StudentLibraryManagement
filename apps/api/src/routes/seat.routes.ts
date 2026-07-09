import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import {
  createSeat,
  bulkCreateSeats,
  getSeatsByRoom,
  updateSeatStatus,
  bulkUpdateSeatTypes,
  deleteSeat,
} from '../controllers/seat.controller';

const router = Router();

// Apply auth middleware to all seat management routes
router.use(authenticateJWT);

router.post('/', checkPermission('seat:write'), createSeat);
router.post('/bulk', checkPermission('seat:write'), bulkCreateSeats);
router.get('/room/:roomId', checkPermission('seat:read'), getSeatsByRoom);
router.put('/bulk-type', checkPermission('seat:write'), bulkUpdateSeatTypes);
router.put('/:id/status', checkPermission('seat:write'), updateSeatStatus);
router.delete('/:id', checkPermission('seat:write'), deleteSeat);

export default router;
