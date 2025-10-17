import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requireRole, requireUserAccess } from '../middleware/rbac.middleware';

const router = Router();

// All user routes require authentication
router.use(authenticate);

// User CRUD operations
router.get('/', requireRole('MANAGER', 'REGIONAL_ADMIN'), userController.listUsers);
router.get('/:id', requireUserAccess(), userController.getUser);
router.put('/:id', requireUserAccess(), userController.updateUser);
router.delete('/:id', requireRole('REGIONAL_ADMIN'), userController.deleteUser);

// Password management
router.post('/:id/change-password', requireUserAccess(), userController.changePassword);

// Two-factor authentication
router.post('/:id/setup-2fa', requireUserAccess(), userController.setup2FA);
router.post('/:id/enable-2fa', requireUserAccess(), userController.enable2FA);
router.post('/:id/disable-2fa', requireUserAccess(), userController.disable2FA);

export default router;
