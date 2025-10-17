// Sync Routes for Edge Devices
import { Router, Request, Response } from 'express';
import { BlacklistRepository } from './repository';
import { BlacklistBroadcaster } from './broadcaster';
import { ErrorResponse } from '@fuelshield/shared';

export function createSyncRoutes(
  repository: BlacklistRepository,
  broadcaster?: BlacklistBroadcaster
): Router {
  const router = Router();

  /**
   * GET /api/v1/blacklist/sync/full
   * Full sync endpoint for edge devices
   * Returns all active blacklist entries for initial sync or recovery
   */
  router.get('/sync/full', async (req: Request, res: Response) => {
    try {
      const lastSyncTime = req.query.lastSync as string | undefined;

      // Fetch all active entries
      const { entries, total } = await repository.findAll({
        page: 1,
        limit: 100000, // Large limit to get all entries
        status: 'ACTIVE',
      });

      // If lastSyncTime is provided, filter for incremental sync
      let syncEntries = entries;
      if (lastSyncTime) {
        const lastSync = new Date(lastSyncTime);
        syncEntries = entries.filter((entry) => {
          const addedAt = new Date(entry.addedAt);
          return addedAt > lastSync;
        });
      }

      res.json({
        timestamp: new Date().toISOString(),
        total: syncEntries.length,
        entries: syncEntries.map((entry) => ({
          id: entry.id,
          plateNumber: entry.plateNumber,
          reason: entry.reason,
          status: entry.status,
          addedAt: entry.addedAt,
          expiresAt: entry.expiresAt,
          metadata: entry.metadata,
        })),
      });
    } catch (error) {
      console.error('Error during full sync:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve blacklist for sync',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  /**
   * POST /api/v1/blacklist/sync/request
   * Request full sync broadcast to all edge devices
   * Used by admins to force edge devices to re-sync
   */
  router.post('/sync/request', async (req: Request, res: Response) => {
    try {
      if (broadcaster) {
        await broadcaster.broadcastSyncRequest();
        res.json({
          success: true,
          message: 'Sync request broadcast to all edge devices',
          timestamp: new Date().toISOString(),
        });
      } else {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Broadcaster not available',
          },
        };
        res.status(503).json(errorResponse);
      }
    } catch (error) {
      console.error('Error broadcasting sync request:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to broadcast sync request',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  /**
   * GET /api/v1/blacklist/sync/status
   * Get sync status information
   * Returns metadata about the blacklist for edge devices to verify sync state
   */
  router.get('/sync/status', async (req: Request, res: Response) => {
    try {
      const { total } = await repository.findAll({
        page: 1,
        limit: 1,
        status: 'ACTIVE',
      });

      // Get the most recently updated entry
      const { entries: recentEntries } = await repository.findAll({
        page: 1,
        limit: 1,
        status: 'ACTIVE',
      });

      res.json({
        timestamp: new Date().toISOString(),
        totalActive: total,
        lastModified: recentEntries.length > 0 ? recentEntries[0].addedAt : null,
      });
    } catch (error) {
      console.error('Error getting sync status:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve sync status',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  return router;
}
