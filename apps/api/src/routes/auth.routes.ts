import { Router } from 'express';
import { login, refresh, logout, forgotPassword, studentRegister, studentLogin, getProfile, updateProfile } from '../controllers/auth.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();

router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);

// Student Authentication
router.post('/student/register', studentRegister);
router.post('/student/login', studentLogin);

// Profile Management
router.get('/profile', authenticateJWT, getProfile);
router.put('/profile', authenticateJWT, updateProfile);

export default router;
