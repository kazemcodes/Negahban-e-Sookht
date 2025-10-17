// Search Routes with Fuzzy Matching
import { Router, Request, Response } from 'express';
import { BlacklistRepository } from './repository';
import { PlateMatcher } from './plate-matcher';
import { SearchBlacklistRequestSchema, ErrorResponse } from '@fuelshield/shared';
import { z } from 'zod';

export function createSearchRoutes(
  repository: BlacklistRepository,
  plateMatcher: PlateMatcher
): Router {
  const router = Router();

  // POST /api/v1/blacklist/search - Search with fuzzy matching
  router.post('/search', async (req: Request, res: Response) => {
    try {
      const validatedData = SearchBlacklistRequestSchema.parse(req.body);
      const { plateNumber, fuzzyMatch, threshold } = validatedData;

      // Get all active blacklist entries
      const { entries } = await repository.findAll({
        page: 1,
        limit: 100000, // Large limit to get all active entries
        status: 'ACTIVE',
      });

      if (!fuzzyMatch) {
        // Exact match only
        const normalizedPlate = plateMatcher.normalizePlate(plateNumber);
        const exactMatch = entries.find(
          (entry) =>
            plateMatcher.normalizePlate(entry.plateNumber) === normalizedPlate
        );

        if (exactMatch) {
          res.json({
            matches: [
              {
                entry: exactMatch,
                distance: 0,
                priority: 'HIGH',
                isExactMatch: true,
              },
            ],
          });
        } else {
          res.json({ matches: [] });
        }
        return;
      }

      // Fuzzy matching
      const matches = plateMatcher.findMatches(plateNumber, entries, threshold);

      res.json({
        matches: matches.map((match) => ({
          entry: match.entry,
          distance: match.distance,
          priority: match.priority,
          isExactMatch: match.isExactMatch,
          normalizedPlate: plateMatcher.normalizePlate(match.entry.plateNumber),
          normalizedQuery: plateMatcher.normalizePlate(plateNumber),
        })),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid search request',
            details: error.errors,
          },
        };
        res.status(400).json(errorResponse);
      } else {
        console.error('Error during search:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to search blacklist',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // GET /api/v1/blacklist/normalize/:plate - Normalize a plate number
  router.get('/normalize/:plate', (req: Request, res: Response) => {
    try {
      const { plate } = req.params;
      const normalized = plateMatcher.normalizePlate(plate);

      res.json({
        original: plate,
        normalized,
      });
    } catch (error) {
      console.error('Error normalizing plate:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to normalize plate',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  return router;
}
