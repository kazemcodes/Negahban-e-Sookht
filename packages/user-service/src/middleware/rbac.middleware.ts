import { Response, NextFunction } from 'express';
import { UserRole } from '@fuelshield/shared';
import { AuthenticatedRequest } from './auth.middleware';

/**
 * Role-Based Access Control Middleware
 * Requirement 8.4: Implement role-based access control middleware
 */

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = req.user;

    if (!user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}`,
      });
      return;
    }

    next();
  };
};

/**
 * Check if user has access to a specific station
 */
export const requireStationAccess = (stationIdParam: string = 'stationId') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = req.user;

    if (!user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    // Regional admins have access to all stations
    if (user.role === 'REGIONAL_ADMIN') {
      next();
      return;
    }

    const stationId = req.params[stationIdParam] || req.body.stationId || req.query.stationId;

    if (!stationId) {
      res.status(400).json({
        error: 'Bad request',
        message: 'Station ID is required',
      });
      return;
    }

    if (!user.stationIds.includes(stationId as string)) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have access to this station',
      });
      return;
    }

    next();
  };
};

/**
 * Check if user can access another user's data
 */
export const requireUserAccess = (userIdParam: string = 'id') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = req.user;

    if (!user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    const targetUserId = req.params[userIdParam];

    // Users can always access their own data
    if (user.userId === targetUserId) {
      next();
      return;
    }

    // Regional admins and managers can access other users
    if (user.role === 'REGIONAL_ADMIN' || user.role === 'MANAGER') {
      next();
      return;
    }

    res.status(403).json({
      error: 'Forbidden',
      message: 'You do not have permission to access this user',
    });
  };
};

/**
 * Enforce 2FA requirement for elevated roles
 * Requirement 13.2: Two-factor authentication for Regional Admin and Law Enforcement roles
 */
export const enforce2FARequirement = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const user = req.user;

  if (!user) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication required',
    });
    return;
  }

  // Check if role requires 2FA
  const requires2FA = user.role === 'REGIONAL_ADMIN' || user.role === 'LAW_ENFORCEMENT';

  if (requires2FA) {
    // Import user model to check 2FA status
    const { findUserById } = await import('../models/user.model');
    const fullUser = await findUserById(user.userId);

    if (!fullUser || !fullUser.twoFactorEnabled) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Two-factor authentication is required for your role. Please enable 2FA.',
        requires2FA: true,
      });
      return;
    }
  }

  next();
};
