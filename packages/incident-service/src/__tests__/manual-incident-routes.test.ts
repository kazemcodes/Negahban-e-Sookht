// Integration tests for manual incident creation routes
import request from 'supertest';
import express from 'express';
import { createDatabaseClient } from '@fuelshield/shared';
import { IncidentRepository } from '../repository';
import { IncidentActionRepository } from '../action-repository';
import { createManualIncidentRoutes } from '../manual-routes';

describe('Manual Incident Routes', () => {
  let app: express.Application;
  let repository: IncidentRepository;
  let actionRepository: IncidentActionRepository;

  beforeAll(async () => {
    // Initialize database connection
    const dbClient = createDatabaseClient();
    repository = new IncidentRepository(dbClient);
    actionRepository = new IncidentActionRepository(dbClient);

    // Create Express app with routes
    app = express();
    app.use(express.json({ limit: '10mb' }));
    app.use('/api/v1/incidents/manual', createManualIncidentRoutes(
      repository,
      actionRepository,
      process.env.BLACKLIST_SERVICE_URL
    ));
  });

  describe('POST /api/v1/incidents/manual', () => {
    it('should create a manual incident with single image', async () => {
      const manualIncidentData = {
        plateNumber: 'MANUAL123',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        pumpId: 'pump-1',
        images: [
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
        ],
        notes: 'Suspicious vehicle observed',
        addToBlacklist: false,
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(manualIncidentData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.type).toBe('MANUAL');
      expect(response.body.plateNumber).toBe('MANUAL123');
      expect(response.body.normalizedPlate).toBe('MANUAL123');
      expect(response.body.confidence).toBe(1.0);
      expect(response.body.cameraId).toBe('manual');
      expect(response.body.stationId).toBe('550e8400-e29b-41d4-a716-446655440000');
      expect(response.body.pumpId).toBe('pump-1');
      expect(response.body.priority).toBe('MEDIUM');
      expect(response.body.metadata.notes).toBe('Suspicious vehicle observed');
      expect(response.body.actions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'ALERT_SENT',
            reason: 'Manual incident created',
          }),
        ])
      );
    });

    it('should create a manual incident with multiple images', async () => {
      const manualIncidentData = {
        plateNumber: 'MULTI456',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        images: [
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
        ],
        notes: 'Multiple angles captured',
        addToBlacklist: false,
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(manualIncidentData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.type).toBe('MANUAL');
      expect(response.body.plateNumber).toBe('MULTI456');
      expect(response.body.vehicleImage).toBeTruthy();
      expect(response.body.plateImage).toBeTruthy();
    });

    it('should create manual incident without pump ID', async () => {
      const manualIncidentData = {
        plateNumber: 'NOPUMP789',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        images: [
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
        ],
        addToBlacklist: false,
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(manualIncidentData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.pumpId).toBeUndefined();
    });

    it('should create manual incident without notes', async () => {
      const manualIncidentData = {
        plateNumber: 'NONOTES999',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        images: [
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
        ],
        addToBlacklist: false,
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(manualIncidentData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.metadata.notes).toBeUndefined();
    });

    it('should return 400 for missing required fields', async () => {
      const invalidData = {
        plateNumber: 'TEST123',
        // Missing stationId and images
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for empty plate number', async () => {
      const invalidData = {
        plateNumber: '',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        images: [
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
        ],
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for invalid station ID format', async () => {
      const invalidData = {
        plateNumber: 'TEST123',
        stationId: 'invalid-uuid',
        images: [
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=',
        ],
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for empty images array', async () => {
      const invalidData = {
        plateNumber: 'TEST123',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        images: [],
      };

      const response = await request(app)
        .post('/api/v1/incidents/manual')
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
