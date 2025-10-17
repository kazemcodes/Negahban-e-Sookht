// Blacklist Service API Routes
import { Router, Request, Response } from 'express';
import { BlacklistRepository } from './repository';
import { AuditLogger } from './audit';
import { BlacklistBroadcaster } from './broadcaster';
import {
  CreateBlacklistEntryRequestSchema,
  UpdateBlacklistEntryRequestSchema,
  GetBlacklistQuerySchema,
  ErrorResponse,
} from '@fuelshield/shared';
import { z } from 'zod';

export function createBlacklistRoutes(
  repository: BlacklistRepository,
  auditLogger: AuditLogger,
  broadcaster?: BlacklistBroadcaster
): Router {
  const router = Router();

  // Middleware to extract user info from request (assumes auth middleware sets req.user)
  interface AuthRequest extends Request {
    user?: {
      id: string;
      role: string;
    };
  }

  const getUserInfo = (req: AuthRequest) => {
    // In production, this would come from JWT token
    return {
      id: req.user?.id || 'system',
      role: req.user?.role || 'MANAGER',
    };
  };

  const getClientIp = (req: Request): string => {
    return (
      (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      req.socket.remoteAddress ||
      '0.0.0.0'
    );
  };

  // POST /api/v1/blacklist - Create new blacklist entry
  router.post('/', async (req: AuthRequest, res: Response) => {
    try {
      const validatedData = CreateBlacklistEntryRequestSchema.parse(req.body);
      const user = getUserInfo(req);

      const entry = await repository.create(validatedData, user.id);

      // Log audit trail
      await auditLogger.logBlacklistAdd(
        user.id,
        user.role,
        entry.id,
        entry.plateNumber,
        getClientIp(req)
      );

      // Broadcast update to edge devices
      if (broadcaster) {
        await broadcaster.broadcastAdd(entry);
      }

      res.status(201).json(entry);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: error.errors,
          },
        };
        res.status(400).json(errorResponse);
      } else {
        console.error('Error creating blacklist entry:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to create blacklist entry',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // GET /api/v1/blacklist - Get paginated blacklist entries
  router.get('/', async (req: Request, res: Response) => {
    try {
      const queryParams = {
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
        status: req.query.status as any,
        search: req.query.search as string,
      };

      const validatedQuery = GetBlacklistQuerySchema.parse(queryParams);
      const { entries, total } = await repository.findAll(validatedQuery);

      const totalPages = Math.ceil(total / validatedQuery.limit);

      res.json({
        data: entries,
        pagination: {
          page: validatedQuery.page,
          limit: validatedQuery.limit,
          total,
          totalPages,
        },
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid query parameters',
            details: error.errors,
          },
        };
        res.status(400).json(errorResponse);
      } else {
        console.error('Error fetching blacklist entries:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch blacklist entries',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // GET /api/v1/blacklist/:id - Get single blacklist entry
  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const entry = await repository.findById(id);

      if (!entry) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Blacklist entry not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      res.json(entry);
    } catch (error) {
      console.error('Error fetching blacklist entry:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch blacklist entry',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // PUT /api/v1/blacklist/:id - Update blacklist entry
  router.put('/:id', async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const validatedData = UpdateBlacklistEntryRequestSchema.parse(req.body);
      const user = getUserInfo(req);

      const entry = await repository.update(id, validatedData);

      if (!entry) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Blacklist entry not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      // Log audit trail
      await auditLogger.logBlacklistUpdate(
        user.id,
        user.role,
        entry.id,
        validatedData,
        getClientIp(req)
      );

      // Broadcast update to edge devices
      if (broadcaster) {
        await broadcaster.broadcastUpdate(entry, validatedData);
      }

      res.json(entry);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: error.errors,
          },
        };
        res.status(400).json(errorResponse);
      } else {
        console.error('Error updating blacklist entry:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to update blacklist entry',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // DELETE /api/v1/blacklist/:id - Delete (soft delete) blacklist entry
  router.delete('/:id', async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const user = getUserInfo(req);
      const reason = (req.body.reason as string) || 'No reason provided';

      // Get entry before deletion for broadcasting
      const entry = await repository.findById(id);
      
      if (!entry) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Blacklist entry not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      const success = await repository.delete(id);

      if (!success) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to delete blacklist entry',
          },
        };
        res.status(500).json(errorResponse);
        return;
      }

      // Log audit trail
      await auditLogger.logBlacklistDelete(
        user.id,
        user.role,
        id,
        reason,
        getClientIp(req)
      );

      // Broadcast removal to edge devices
      if (broadcaster) {
        await broadcaster.broadcastRemove(id, entry.plateNumber);
      }

      res.status(204).send();
    } catch (error) {
      console.error('Error deleting blacklist entry:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to delete blacklist entry',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  return router;
}
