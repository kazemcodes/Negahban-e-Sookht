import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@fuelshield/shared';
import { config } from '../config';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
    role: UserRole;
    stationIds: string[];
  };
}

// Middleware to verify JWT token (delegates to User Service)
export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Missing or invalid authorization header',
      });
      return;
    }

    const token = authHeader.substring(7);

    // Call User Service to verify token
    try {
      const response = await fetch(`${config.services.userService}/auth/verify`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid or expired token',
        });
        return;
      }

      const data = await response.json() as { user: AuthenticatedRequest['user'] };
      req.user = data.user;
      next();
    } catch (error) {
      console.error('Token verification error:', error);
      res.status(503).json({
        error: 'Service Unavailable',
        message: 'Unable to verify authentication',
      });
    }
  } catch (error) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired token',
    });
  }
};

// Middleware to check if user has required role
export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Insufficient permissions',
      });
      return;
    }

    next();
  };
};

// Middleware to check if user has access to specific station
export const authorizeStation = (stationIdParam: string = 'stationId') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    const stationId = req.params[stationIdParam] || req.body.stationId || req.query.stationId;

    // Regional admins and law enforcement have access to all stations
    if (req.user.role === 'REGIONAL_ADMIN' || req.user.role === 'LAW_ENFORCEMENT') {
      next();
      return;
    }

    // Check if user has access to the requested station
    if (!stationId || !req.user.stationIds.includes(stationId as string)) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied to this station',
      });
      return;
    }

    next();
  };
};
