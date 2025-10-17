// Incident Service API Routes
import { Router, Request, Response } from 'express';
import { IncidentRepository } from './repository';
import { IncidentActionRepository } from './action-repository';
import { CorrectionsRepository } from './corrections-repository';
import {
  CreateIncidentRequestSchema,
  GetIncidentsQuerySchema,
  VerifyIncidentRequestSchema,
  GetVerificationQueueQuerySchema,
  ErrorResponse,
} from '@fuelshield/shared';
import { z } from 'zod';

export function createIncidentRoutes(
  repository: IncidentRepository,
  actionRepository: IncidentActionRepository,
  correctionsRepository: CorrectionsRepository,
  suspicionCalculator?: any
): Router {
  const router = Router();

  // Middleware to extract user info from request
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

  // POST /api/v1/incidents - Create new incident
  router.post('/', async (req: AuthRequest, res: Response) => {
    try {
      const validatedData = CreateIncidentRequestSchema.parse(req.body);

      const incident = await repository.create(validatedData);

      // Create ALERT_SENT action for automatic incidents
      if (incident.type === 'AUTOMATIC') {
        await actionRepository.create({
          incidentId: incident.id,
          incidentTimestamp: incident.timestamp,
          type: 'ALERT_SENT',
          performedBy: 'SYSTEM',
          metadata: {
            priority: incident.priority,
            blacklistMatch: incident.blacklistMatch,
          },
        });
      }

      // Load actions
      const actions = await actionRepository.findByIncidentId(
        incident.id,
        incident.timestamp
      );
      const incidentWithActions = { ...incident, actions };

      res.status(201).json(incidentWithActions);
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
        console.error('Error creating incident:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to create incident',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // GET /api/v1/incidents - Get paginated incidents with filters
  router.get('/', async (req: Request, res: Response) => {
    try {
      const queryParams = {
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        plateNumber: req.query.plateNumber as string,
        cameraId: req.query.cameraId as string,
        stationId: req.query.stationId as string,
        priority: req.query.priority as any,
        status: req.query.status as any,
      };

      const validatedQuery = GetIncidentsQuerySchema.parse(queryParams);
      const { incidents, total } = await repository.findAll(validatedQuery);

      // Load actions for each incident
      const incidentsWithActions = await Promise.all(
        incidents.map(async (incident) => {
          const actions = await actionRepository.findByIncidentId(
            incident.id,
            incident.timestamp
          );
          return { ...incident, actions };
        })
      );

      const totalPages = Math.ceil(total / validatedQuery.limit);

      res.json({
        data: incidentsWithActions,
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
        console.error('Error fetching incidents:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch incidents',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // GET /api/v1/incidents/verification-queue - Get verification queue
  // NOTE: This route must come before /:id to avoid matching "verification-queue" as an id
  router.get('/verification-queue', async (req: Request, res: Response) => {
    try {
      const queryParams = {
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
        stationId: req.query.stationId as string,
      };

      const validatedQuery = GetVerificationQueueQuerySchema.parse(queryParams);
      const { incidents, total } = await repository.getVerificationQueue(
        validatedQuery.page,
        validatedQuery.limit,
        validatedQuery.stationId
      );

      // Load actions for each incident
      const incidentsWithActions = await Promise.all(
        incidents.map(async (incident) => {
          const actions = await actionRepository.findByIncidentId(
            incident.id,
            incident.timestamp
          );
          return { ...incident, actions };
        })
      );

      const totalPages = Math.ceil(total / validatedQuery.limit);

      res.json({
        data: incidentsWithActions,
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
        console.error('Error fetching verification queue:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch verification queue',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // GET /api/v1/incidents/:id - Get single incident
  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const timestamp = req.query.timestamp as string;

      if (!timestamp) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Timestamp query parameter is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      const incident = await repository.findById(id, timestamp);

      if (!incident) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Incident not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      // Load actions
      const actions = await actionRepository.findByIncidentId(id, timestamp);
      const incidentWithActions = { ...incident, actions };

      res.json(incidentWithActions);
    } catch (error) {
      console.error('Error fetching incident:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch incident',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // POST /api/v1/incidents/calculate-suspicion - Calculate suspicion score
  router.post('/calculate-suspicion', async (req: Request, res: Response) => {
    try {
      if (!suspicionCalculator) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Suspicion calculator not available',
          },
        };
        res.status(503).json(errorResponse);
        return;
      }

      const {
        normalizedPlate,
        stationId,
        cameraId,
        pumpId,
        timestamp,
        blacklistMatch,
        config,
      } = req.body;

      // Validate required fields
      if (!normalizedPlate || !stationId || !cameraId || !timestamp || !config) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Missing required fields: normalizedPlate, stationId, cameraId, timestamp, config',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      const result = await suspicionCalculator.calculateScore(
        normalizedPlate,
        stationId,
        cameraId,
        pumpId,
        timestamp,
        blacklistMatch || false,
        config
      );

      res.json(result);
    } catch (error) {
      console.error('Error calculating suspicion score:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to calculate suspicion score',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // GET /api/v1/incidents/repeat-visits/:plateNumber - Get repeat visits for a plate
  router.get('/repeat-visits/:plateNumber', async (req: Request, res: Response) => {
    try {
      const { plateNumber } = req.params;
      const stationId = req.query.stationId as string;
      const hoursWindow = req.query.hoursWindow
        ? parseInt(req.query.hoursWindow as string, 10)
        : 24;

      if (!stationId) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'stationId query parameter is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      if (!suspicionCalculator) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Suspicion calculator not available',
          },
        };
        res.status(503).json(errorResponse);
        return;
      }

      const visits = await suspicionCalculator.getRepeatVisits(
        plateNumber,
        stationId,
        hoursWindow
      );

      res.json({
        plateNumber,
        stationId,
        hoursWindow,
        visitCount: visits.length,
        visits,
      });
    } catch (error) {
      console.error('Error fetching repeat visits:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch repeat visits',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // PUT /api/v1/incidents/:id/verify - Verify incident
  router.put('/:id/verify', async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const timestamp = req.query.timestamp as string;

      if (!timestamp) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Timestamp query parameter is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      const validatedData = VerifyIncidentRequestSchema.parse(req.body);
      const user = getUserInfo(req);

      // Get the original incident before updating
      const originalIncident = await repository.findById(id, timestamp);
      if (!originalIncident) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Incident not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      // Update incident status
      const incident = await repository.updateStatus(
        id,
        timestamp,
        validatedData.status,
        validatedData.correctedPlateNumber
      );

      if (!incident) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Incident not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      // Create verification action
      await actionRepository.create({
        incidentId: id,
        incidentTimestamp: timestamp,
        type: 'VERIFICATION',
        performedBy: user.id,
        reason: validatedData.notes,
        metadata: {
          status: validatedData.status,
          correctedPlateNumber: validatedData.correctedPlateNumber,
        },
      });

      // Store correction as training data if plate was corrected or marked as false positive
      if (validatedData.correctedPlateNumber || validatedData.status === 'FALSE_POSITIVE') {
        await correctionsRepository.create({
          incidentId: id,
          incidentTimestamp: timestamp,
          originalPlateNumber: originalIncident.plateNumber,
          correctedPlateNumber: validatedData.correctedPlateNumber || originalIncident.plateNumber,
          originalConfidence: originalIncident.confidence,
          cameraId: originalIncident.cameraId,
          stationId: originalIncident.stationId,
          correctedBy: user.id,
          verificationStatus: validatedData.status,
          notes: validatedData.notes,
          metadata: {
            originalNormalizedPlate: originalIncident.normalizedPlate,
            priority: originalIncident.priority,
          },
        });
      }

      // Load all actions
      const actions = await actionRepository.findByIncidentId(id, timestamp);
      const incidentWithActions = { ...incident, actions };

      res.json(incidentWithActions);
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
        console.error('Error verifying incident:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to verify incident',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  // GET /api/v1/incidents/camera/:cameraId/false-positive-rate - Get false positive rate for camera
  router.get('/camera/:cameraId/false-positive-rate', async (req: Request, res: Response) => {
    try {
      const { cameraId } = req.params;
      const days = req.query.days ? parseInt(req.query.days as string, 10) : 30;

      const falsePositiveRate = await repository.getFalsePositiveRate(cameraId, days);

      res.json({
        cameraId,
        days,
        falsePositiveRate: parseFloat(falsePositiveRate.toFixed(2)),
      });
    } catch (error) {
      console.error('Error fetching false positive rate:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch false positive rate',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // GET /api/v1/incidents/training-data - Get corrections for training
  router.get('/training-data', async (req: Request, res: Response) => {
    try {
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const cameraId = req.query.cameraId as string;
      const stationId = req.query.stationId as string;

      const trainingData = await correctionsRepository.getTrainingData(
        startDate,
        endDate,
        cameraId,
        stationId
      );

      res.json({
        count: trainingData.length,
        data: trainingData,
      });
    } catch (error) {
      console.error('Error fetching training data:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch training data',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // POST /api/v1/incidents/:id/actions/pump-block - Record pump block action
  router.post('/:id/actions/pump-block', async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const timestamp = req.query.timestamp as string;

      if (!timestamp) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Timestamp query parameter is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      const { pumpId, reason } = req.body;

      if (!pumpId) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'pumpId is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      // Verify incident exists
      const incident = await repository.findById(id, timestamp);
      if (!incident) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Incident not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      // Create pump block action
      const action = await actionRepository.create({
        incidentId: id,
        incidentTimestamp: timestamp,
        type: 'PUMP_BLOCK',
        performedBy: 'SYSTEM',
        reason: reason || 'Automatic pump block due to blacklist match',
        metadata: {
          pumpId,
          plateNumber: incident.plateNumber,
          priority: incident.priority,
        },
      });

      res.status(201).json(action);
    } catch (error) {
      console.error('Error recording pump block action:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to record pump block action',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // POST /api/v1/incidents/:id/actions/pump-override - Record pump override action
  router.post('/:id/actions/pump-override', async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const timestamp = req.query.timestamp as string;

      if (!timestamp) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Timestamp query parameter is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      const { pumpId, reason } = req.body;
      const user = getUserInfo(req);

      if (!pumpId) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'pumpId is required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      if (!reason) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'reason is required for pump override',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      // Verify incident exists
      const incident = await repository.findById(id, timestamp);
      if (!incident) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Incident not found',
          },
        };
        res.status(404).json(errorResponse);
        return;
      }

      // Create pump override action
      const action = await actionRepository.create({
        incidentId: id,
        incidentTimestamp: timestamp,
        type: 'PUMP_OVERRIDE',
        performedBy: user.id,
        reason,
        metadata: {
          pumpId,
          plateNumber: incident.plateNumber,
          userRole: user.role,
        },
      });

      res.status(201).json(action);
    } catch (error) {
      console.error('Error recording pump override action:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to record pump override action',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  // GET /api/v1/incidents/actions/stats - Get action statistics
  router.get('/actions/stats', async (req: Request, res: Response) => {
    try {
      const stationId = req.query.stationId as string;
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;

      if (!stationId || !startDate || !endDate) {
        const errorResponse: ErrorResponse = {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'stationId, startDate, and endDate are required',
          },
        };
        res.status(400).json(errorResponse);
        return;
      }

      const stats = await actionRepository.getActionStats(
        stationId,
        startDate,
        endDate
      );

      res.json({
        stationId,
        period: {
          startDate,
          endDate,
        },
        stats,
      });
    } catch (error) {
      console.error('Error fetching action stats:', error);
      const errorResponse: ErrorResponse = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch action stats',
        },
      };
      res.status(500).json(errorResponse);
    }
  });

  return router;
}
