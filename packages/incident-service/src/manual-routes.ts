// Manual Incident Creation Routes
import { Router, Request, Response } from 'express';
import { IncidentRepository } from './repository';
import { IncidentActionRepository } from './action-repository';
import { getStorage, S3StorageClient } from '@fuelshield/shared';
import {
  CreateManualIncidentRequestSchema,
  ErrorResponse,
  CreateIncidentRequest,
} from '@fuelshield/shared';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';

export function createManualIncidentRoutes(
  repository: IncidentRepository,
  actionRepository: IncidentActionRepository,
  blacklistServiceUrl?: string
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

  // POST /api/v1/incidents/manual - Create manual incident
  router.post('/', async (req: AuthRequest, res: Response) => {
    try {
      const validatedData = CreateManualIncidentRequestSchema.parse(req.body);
      const user = getUserInfo(req);
      const storage = getStorage();

      // Generate incident ID
      const incidentId = uuidv4();
      const timestamp = new Date().toISOString();

      // Upload images to S3
      const imageUrls: string[] = [];
      for (let i = 0; i < validatedData.images.length; i++) {
        const imageData = validatedData.images[i];

        // Decode base64 image
        const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');

        // Generate S3 key
        const key = S3StorageClient.generateVehicleImageKey(
          validatedData.stationId,
          `${incidentId}-${i}`,
          new Date(timestamp)
        );

        // Upload to S3
        const url = await storage.uploadImage(key, buffer, {
          quality: 85,
          compress: true,
        });

        imageUrls.push(url);
      }

      // Use first image as vehicle image, second (if exists) as plate image
      const vehicleImage = imageUrls[0];
      const plateImage = imageUrls[1] || imageUrls[0];

      // Create incident
      const incidentData: CreateIncidentRequest = {
        type: 'MANUAL',
        plateNumber: validatedData.plateNumber,
        normalizedPlate: validatedData.plateNumber.toUpperCase().trim(),
        confidence: 1.0, // Manual incidents have 100% confidence
        timestamp,
        cameraId: 'manual', // Manual incidents don't have a camera
        stationId: validatedData.stationId,
        pumpId: validatedData.pumpId,
        vehicleImage,
        plateImage,
        blacklistMatch: false, // Will be updated if added to blacklist
        suspicionScore: 0,
        priority: 'MEDIUM',
        metadata: {
          notes: validatedData.notes,
        },
      };

      const incident = await repository.create(incidentData);

      // Create action for manual incident creation
      await actionRepository.create({
        incidentId: incident.id,
        incidentTimestamp: incident.timestamp,
        type: 'ALERT_SENT',
        performedBy: user.id,
        reason: 'Manual incident created',
        metadata: {
          createdBy: user.id,
          notes: validatedData.notes,
        },
      });

      // If addToBlacklist is true, add to blacklist
      if (validatedData.addToBlacklist && blacklistServiceUrl) {
        try {
          const blacklistData = {
            plateNumber: validatedData.plateNumber,
            reason: validatedData.blacklistReason || validatedData.notes || 'Manual incident',
            evidenceImages: imageUrls,
            metadata: {
              incidentId: incident.id,
              addedFrom: 'manual_incident',
            },
          };

          // Call blacklist service API
          const response = await fetch(`${blacklistServiceUrl}/api/v1/blacklist`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(blacklistData),
          });

          if (response.ok) {
            // Create action for blacklist addition
            await actionRepository.create({
              incidentId: incident.id,
              incidentTimestamp: incident.timestamp,
              type: 'BLACKLIST_ADD',
              performedBy: user.id,
              reason: validatedData.blacklistReason || 'Added from manual incident',
            });
          }
        } catch (error) {
          console.error('Failed to add to blacklist:', error);
          // Continue even if blacklist addition fails
        }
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
        console.error('Error creating manual incident:', error);
        const errorResponse: ErrorResponse = {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to create manual incident',
          },
        };
        res.status(500).json(errorResponse);
      }
    }
  });

  return router;
}
