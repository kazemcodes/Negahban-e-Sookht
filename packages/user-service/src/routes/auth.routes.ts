import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

// Public routes
router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/refresh', authController.refreshAccessToken);
router.post('/logout', authController.logout);

// Protected routes
router.get('/verify', authenticate, authController.verifyToken);

export default router;
