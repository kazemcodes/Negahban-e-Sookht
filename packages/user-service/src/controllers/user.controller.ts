import { Request, Response } from 'express';
import { z } from 'zod';
import * as userModel from '../models/user.model';
import * as sessionModel from '../models/session.model';
import { validatePasswordStrength } from '../utils/password';
import { generateTwoFactorSecret, verifyTwoFactorToken, hashBackupCode } from '../utils/two-factor';
import { query } from '../db';

const UpdateUserSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().optional(),
  role: z.enum(['ATTENDANT', 'MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT']).optional(),
  stationIds: z.array(z.string().uuid()).optional(),
  preferences: z.object({
    language: z.enum(['en', 'fa']),
    alertChannels: z.object({
      HIGH: z.array(z.enum(['PUSH', 'SMS', 'EMAIL'])),
      MEDIUM: z.array(z.enum(['PUSH', 'EMAIL'])),
      LOW: z.array(z.enum(['PUSH'])),
    }),
  }).optional(),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const Enable2FASchema = z.object({
  token: z.string().length(6),
});

export const getUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestingUser = (req as any).user;

    // Check permissions
    if (requestingUser.id !== id && 
        requestingUser.role !== 'REGIONAL_ADMIN' && 
        requestingUser.role !== 'MANAGER') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have permission to view this user',
      });
      return;
    }

    const user = await userModel.findUserById(id);
    if (!user) {
      res.status(404).json({
        error: 'Not found',
        message: 'User not found',
      });
      return;
    }

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to retrieve user',
    });
  }
};

export const updateUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestingUser = (req as any).user;
    const input = UpdateUserSchema.parse(req.body);

    // Check permissions
    if (requestingUser.id !== id && 
        requestingUser.role !== 'REGIONAL_ADMIN' && 
        requestingUser.role !== 'MANAGER') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have permission to update this user',
      });
      return;
    }

    // Only REGIONAL_ADMIN can change roles
    if (input.role && requestingUser.role !== 'REGIONAL_ADMIN') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Only regional admins can change user roles',
      });
      return;
    }

    // Check if role change requires 2FA (Requirement 13.2)
    if (input.role && (input.role === 'REGIONAL_ADMIN' || input.role === 'LAW_ENFORCEMENT')) {
      const currentUser = await userModel.findUserById(id);
      if (currentUser && !currentUser.twoFactorEnabled) {
        res.status(400).json({
          error: 'Bad request',
          message: 'Two-factor authentication must be enabled before assigning this role',
          requires2FA: true,
        });
        return;
      }
    }

    const user = await userModel.updateUser(id, input);
    if (!user) {
      res.status(404).json({
        error: 'Not found',
        message: 'User not found',
      });
      return;
    }

    res.json({
      message: 'User updated successfully',
      user,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: error.errors,
      });
      return;
    }

    console.error('Update user error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to update user',
    });
  }
};

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestingUser = (req as any).user;

    // Only REGIONAL_ADMIN can delete users
    if (requestingUser.role !== 'REGIONAL_ADMIN') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Only regional admins can delete users',
      });
      return;
    }

    // Cannot delete yourself
    if (requestingUser.id === id) {
      res.status(400).json({
        error: 'Bad request',
        message: 'You cannot delete your own account',
      });
      return;
    }

    const deleted = await userModel.deleteUser(id);
    if (!deleted) {
      res.status(404).json({
        error: 'Not found',
        message: 'User not found',
      });
      return;
    }

    res.json({
      message: 'User deleted successfully',
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to delete user',
    });
  }
};

export const listUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const requestingUser = (req as any).user;

    // Only MANAGER and above can list users
    if (requestingUser.role === 'ATTENDANT') {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have permission to list users',
      });
      return;
    }

    const filters = {
      role: req.query.role as any,
      stationId: req.query.stationId as string,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
    };

    const users = await userModel.listUsers(filters);

    res.json({ users });
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to list users',
    });
  }
};

export const changePassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestingUser = (req as any).user;
    const { currentPassword, newPassword } = ChangePasswordSchema.parse(req.body);

    // Users can only change their own password
    if (requestingUser.id !== id) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only change your own password',
      });
      return;
    }

    // Validate new password strength
    const passwordValidation = validatePasswordStrength(newPassword);
    if (!passwordValidation.valid) {
      res.status(400).json({
        error: 'Weak password',
        message: 'Password does not meet security requirements',
        details: passwordValidation.errors,
      });
      return;
    }

    // Verify current password
    const user = await userModel.findUserByUsername(requestingUser.username);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const { comparePassword } = await import('../utils/password');
    const isPasswordValid = await comparePassword(currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({
        error: 'Authentication failed',
        message: 'Current password is incorrect',
      });
      return;
    }

    // Update password
    await userModel.updatePassword(id, newPassword);

    // Invalidate all sessions (force re-login)
    await sessionModel.deleteAllUserSessions(id);

    res.json({
      message: 'Password changed successfully. Please log in again.',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: error.errors,
      });
      return;
    }

    console.error('Change password error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to change password',
    });
  }
};

export const setup2FA = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestingUser = (req as any).user;

    // Users can only setup 2FA for themselves
    if (requestingUser.id !== id) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only setup 2FA for your own account',
      });
      return;
    }

    // Check if 2FA is required for this role
    const user = await userModel.findUserById(id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Generate 2FA secret
    const twoFactorData = await generateTwoFactorSecret(user.username);

    // Store secret temporarily (not enabled yet)
    await userModel.updateUser(id, {
      twoFactorSecret: twoFactorData.secret,
      twoFactorEnabled: false,
    });

    // Store backup codes
    for (const code of twoFactorData.backupCodes) {
      const codeHash = await hashBackupCode(code);
      await query(
        'INSERT INTO user_backup_codes (user_id, code_hash) VALUES ($1, $2)',
        [id, codeHash]
      );
    }

    res.json({
      message: '2FA setup initiated',
      qrCode: twoFactorData.qrCode,
      backupCodes: twoFactorData.backupCodes,
      instructions: 'Scan the QR code with your authenticator app and verify with a token to enable 2FA',
    });
  } catch (error) {
    console.error('Setup 2FA error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to setup 2FA',
    });
  }
};

export const enable2FA = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestingUser = (req as any).user;
    const { token } = Enable2FASchema.parse(req.body);

    // Users can only enable 2FA for themselves
    if (requestingUser.id !== id) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only enable 2FA for your own account',
      });
      return;
    }

    const user = await userModel.findUserByUsername(requestingUser.username);
    if (!user || !user.twoFactorSecret) {
      res.status(400).json({
        error: 'Bad request',
        message: '2FA setup not initiated. Please call /setup-2fa first',
      });
      return;
    }

    // Verify token
    const isValid = verifyTwoFactorToken(user.twoFactorSecret, token);
    if (!isValid) {
      res.status(400).json({
        error: 'Invalid token',
        message: 'The provided token is invalid',
      });
      return;
    }

    // Enable 2FA
    await userModel.updateUser(id, {
      twoFactorEnabled: true,
    });

    res.json({
      message: '2FA enabled successfully',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: error.errors,
      });
      return;
    }

    console.error('Enable 2FA error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to enable 2FA',
    });
  }
};

export const disable2FA = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestingUser = (req as any).user;

    // Users can only disable 2FA for themselves
    if (requestingUser.id !== id) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only disable 2FA for your own account',
      });
      return;
    }

    const user = await userModel.findUserById(id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Check if 2FA is required for this role (Requirement 13.2)
    if (user.role === 'REGIONAL_ADMIN' || user.role === 'LAW_ENFORCEMENT') {
      res.status(403).json({
        error: 'Forbidden',
        message: '2FA is required for your role and cannot be disabled',
      });
      return;
    }

    // Disable 2FA
    await userModel.updateUser(id, {
      twoFactorEnabled: false,
      twoFactorSecret: undefined,
    });

    // Delete backup codes
    await query('DELETE FROM user_backup_codes WHERE user_id = $1', [id]);

    res.json({
      message: '2FA disabled successfully',
    });
  } catch (error) {
    console.error('Disable 2FA error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to disable 2FA',
    });
  }
};
