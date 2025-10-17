// Bulk Import/Export Routes for Blacklist
import { Router, Request, Response } from 'express';
import { BlacklistRepository } from './repository';
import { AuditLogger } from './audit';
import { BlacklistBroadcaster } from './broadcaster';
import { CSVHandler, ImportError } from './csv-handler';
import { ErrorResponse, BulkImportBlacklistResponse } from '@fuelshield/shared';

export function createBulkRoutes(
  repository: BlacklistRepository,
  auditLogger: AuditLogger,
  broadcaster?: BlacklistBroadcaster
): Router {
  const router = Router();
  const csvHandler = new CSVHandler();

  interface AuthRequest extends Request {
    user?: {
      id: string;
      role: string;
    };
  }

  const getUserInfo = (req: AuthRequest) => {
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

  // POST /api/v1/blacklist/bulk-import - Bulk import from CSV
  router.post('/bulk-import', async (req: AuthRequest, res: Response) => {
    try {
      const csvContent = req.body.csv as string;

      if (!csvContent) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'CSV content is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      const user = getUserInfo(req);
      const { rows, errors } = csvHandler.parseCSV(csvContent);

      let successCount = 0;
      const importErrors: ImportError[] = [...errors];

      // Process each row
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];

        try {
          // Check if entry already exists
          const existing = await repository.findByPlateNumber(row.plateNumber);

          if (existing) {
            importErrors.push({
              row: i + 1,
              plateNumber: row.plateNumber,
              error: 'Plate number already exists in blacklist',
            });
            continue;
          }

          // Create entry
          const entry = await repository.create(
            {
              plateNumber: row.plateNumber,
              reason: row.reason,
              expiresAt: row.expiresAt,
              metadata: {
                originalPlate: row.originalPlate,
                region: row.region,
                notes: row.notes,
              },
            },
            user.id
          );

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

          successCount++;
        } catch (error) {
          importErrors.push({
            row: i + 1,
            plateNumber: row.plateNumber,
            error: `Failed to import: ${error instanceof Error ? error.message : 'Unknown error'}`,
          });
        }
      }

      const response: BulkImportBlacklistResponse = {
        success: successCount,
        failed: importErrors.length,
        errors: importErrors,
      };

      res.json(response);
    } catch (error) {
      console.error('Error during bulk import:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to process bulk import',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // GET /api/v1/blacklist/export - Export blacklist to CSV
  router.get('/export', async (req: Request, res: Response) => {
    try {
      const status = (req.query.status as any) || 'ACTIVE';

      // Fetch all entries with the specified status
      const { entries } = await repository.findAll({
        page: 1,
        limit: 100000, // Large limit to get all entries
        status,
      });

      const csvContent = csvHandler.generateCSV(entries);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="blacklist-export-${Date.now()}.csv"`
      );
      res.send(csvContent);
    } catch (error) {
      console.error('Error during export:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to export blacklist',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  return router;
}
