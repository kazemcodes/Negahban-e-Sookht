// Integration tests for incident routes
import request from 'supertest';
import express from 'express';
import { createDatabaseClient } from '@fuelshield/shared';
import { IncidentRepository } from '../repository';
import { IncidentActionRepository } from '../action-repository';
import { CorrectionsRepository } from '../corrections-repository';
import { createIncidentRoutes } from '../routes';

describe('Incident Routes', () => {
  let app: express.Application;
  let repository: IncidentRepository;
  let actionRepository: IncidentActionRepository;
  let correctionsRepository: CorrectionsRepository;

  beforeAll(async () => {
    // Initialize database connection
    const dbClient = createDatabaseClient();
    repository = new IncidentRepository(dbClient);
    actionRepository = new IncidentActionRepository(dbClient);
    correctionsRepository = new CorrectionsRepository(dbClient);

    // Create Express app with routes
    app = express();
    app.use(express.json());
    app.use('/api/v1/incidents', createIncidentRoutes(repository, actionRepository, correctionsRepository));
  });

  describe('POST /api/v1/incidents', () => {
    it('should create a new incident and record ALERT_SENT action', async () => {
      const incidentData = {
        type: 'AUTOMATIC',
        plateNumber: 'ABC123',
        normalizedPlate: 'ABC123',
        confidence: 0.95,
        timestamp: new Date().toISOString(),
        cameraId: 'camera-1',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        vehicleImage: 'https://s3.example.com/vehicle-images/test.jpg',
        plateImage: 'https://s3.example.com/plate-images/test.jpg',
        blacklistMatch: true,
        suspicionScore: 0.8,
        priority: 'HIGH',
        metadata: {
          vehicleBbox: { x: 100, y: 100, width: 200, height: 150 },
          plateBbox: { x: 150, y: 120, width: 80, height: 40 },
        },
      };

      const response = await request(app)
        .post('/api/v1/incidents')
        .send(incidentData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.plateNumber).toBe('ABC123');
      expect(response.body.status).toBe('PENDING');
      expect(response.body.priority).toBe('HIGH');
      expect(response.body.actions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'ALERT_SENT',
            performedBy: 'SYSTEM',
          }),
        ])
      );
    });

    it('should return 400 for invalid incident data', async () => {
      const invalidData = {
        type: 'INVALID_TYPE',
        plateNumber: '',
      };

      const response = await request(app)
        .post('/api/v1/incidents')
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/incidents', () => {
    it('should retrieve incidents with pagination', async () => {
      const response = await request(app)
        .get('/api/v1/incidents')
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.pagination).toHaveProperty('page');
      expect(response.body.pagination).toHaveProperty('limit');
      expect(response.body.pagination).toHaveProperty('total');
      expect(response.body.pagination).toHaveProperty('totalPages');
    });

    it('should filter incidents by plate number', async () => {
      const response = await request(app)
        .get('/api/v1/incidents')
        .query({ plateNumber: 'ABC', page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter incidents by station ID', async () => {
      const stationId = '550e8400-e29b-41d4-a716-446655440000';
      const response = await request(app)
        .get('/api/v1/incidents')
        .query({ stationId, page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter incidents by date range', async () => {
      const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date().toISOString();

      const response = await request(app)
        .get('/api/v1/incidents')
        .query({ startDate, endDate, page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter incidents by priority', async () => {
      const response = await request(app)
        .get('/api/v1/incidents')
        .query({ priority: 'HIGH', page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter incidents by status', async () => {
      const response = await request(app)
        .get('/api/v1/incidents')
        .query({ status: 'PENDING', page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('GET /api/v1/incidents/:id', () => {
    it('should retrieve a single incident by ID', async () => {
      // First create an incident
      const incidentData = {
        type: 'AUTOMATIC',
        plateNumber: 'XYZ789',
        normalizedPlate: 'XYZ789',
        confidence: 0.92,
        timestamp: new Date().toISOString(),
        cameraId: 'camera-2',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        vehicleImage: 'https://s3.example.com/vehicle-images/test2.jpg',
        plateImage: 'https://s3.example.com/plate-images/test2.jpg',
        blacklistMatch: false,
        suspicionScore: 0.3,
        priority: 'LOW',
      };

      const createResponse = await request(app)
        .post('/api/v1/incidents')
        .send(incidentData)
        .expect(201);

      const incidentId = createResponse.body.id;
      const timestamp = createResponse.body.timestamp;

      // Retrieve the incident
      const response = await request(app)
        .get(`/api/v1/incidents/${incidentId}`)
        .query({ timestamp })
        .expect(200);

      expect(response.body.id).toBe(incidentId);
      expect(response.body.plateNumber).toBe('XYZ789');
    });

    it('should return 404 for non-existent incident', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655440099';
      const timestamp = new Date().toISOString();

      const response = await request(app)
        .get(`/api/v1/incidents/${fakeId}`)
        .query({ timestamp })
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 when timestamp is missing', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655440099';

      const response = await request(app)
        .get(`/api/v1/incidents/${fakeId}`)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

describe('Verification Queue', () => {
  describe('GET /api/v1/incidents/verification-queue', () => {
    it('should return low-confidence incidents in verification queue', async () => {
      // Create a low-confidence incident
      const lowConfidenceIncident = {
        type: 'AUTOMATIC',
        plateNumber: 'XYZ789',
        normalizedPlate: 'XYZ789',
        confidence: 0.65,
        timestamp: new Date().toISOString(),
        cameraId: 'camera-2',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        vehicleImage: 'https://s3.example.com/vehicle-images/low-conf.jpg',
        plateImage: 'https://s3.example.com/plate-images/low-conf.jpg',
        blacklistMatch: false,
        suspicionScore: 0.3,
        priority: 'LOW',
      };

      await request(app)
        .post('/api/v1/incidents')
        .send(lowConfidenceIncident)
        .expect(201);

      // Get verification queue
      const response = await request(app)
        .get('/api/v1/incidents/verification-queue')
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);

      // Verify incidents are ordered by confidence (lowest first)
      const incidents = response.body.data;
      for (let i = 0; i < incidents.length - 1; i++) {
        expect(incidents[i].confidence).toBeLessThanOrEqual(incidents[i + 1].confidence);
      }
    });

    it('should filter verification queue by station', async () => {
      const stationId = '550e8400-e29b-41d4-a716-446655440001';

      const response = await request(app)
        .get(`/api/v1/incidents/verification-queue?stationId=${stationId}`)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);

      // All incidents should belong to the specified station
      response.body.data.forEach((incident: any) => {
        expect(incident.stationId).toBe(stationId);
      });
    });

    it('should support pagination for verification queue', async () => {
      const response = await request(app)
        .get('/api/v1/incidents/verification-queue?page=1&limit=10')
        .expect(200);

      expect(response.body.pagination).toMatchObject({
        page: 1,
        limit: 10,
      });
      expect(response.body.data.length).toBeLessThanOrEqual(10);
    });
  });

  describe('PUT /api/v1/incidents/:id/verify', () => {
    let testIncidentId: string;
    let testIncidentTimestamp: string;

    beforeEach(async () => {
      // Create a test incident for verification
      const incidentData = {
        type: 'AUTOMATIC',
        plateNumber: 'TEST456',
        normalizedPlate: 'TEST456',
        confidence: 0.70,
        timestamp: new Date().toISOString(),
        cameraId: 'camera-3',
        stationId: '550e8400-e29b-41d4-a716-446655440000',
        vehicleImage: 'https://s3.example.com/vehicle-images/verify-test.jpg',
        plateImage: 'https://s3.example.com/plate-images/verify-test.jpg',
        blacklistMatch: false,
        suspicionScore: 0.4,
        priority: 'MEDIUM',
      };

      const response = await request(app)
        .post('/api/v1/incidents')
        .send(incidentData)
        .expect(201);

      testIncidentId = response.body.id;
      testIncidentTimestamp = response.body.timestamp;
    });

    it('should verify incident with corrected plate number', async () => {
      const verificationData = {
        correctedPlateNumber: 'TEST457',
        status: 'VERIFIED',
        notes: 'OCR misread the last digit',
      };

      const response = await request(app)
        .put(`/api/v1/incidents/${testIncidentId}/verify?timestamp=${testIncidentTimestamp}`)
        .send(verificationData)
        .expect(200);

      expect(response.body.status).toBe('VERIFIED');
      expect(response.body.plateNumber).toBe('TEST457');
      expect(response.body.actions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'VERIFICATION',
          }),
        ])
      );
    });

    it('should mark incident as false positive', async () => {
      const verificationData = {
        status: 'FALSE_POSITIVE',
        notes: 'Not a valid plate detection',
      };

      const response = await request(app)
        .put(`/api/v1/incidents/${testIncidentId}/verify?timestamp=${testIncidentTimestamp}`)
        .send(verificationData)
        .expect(200);

      expect(response.body.status).toBe('FALSE_POSITIVE');
      expect(response.body.actions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'VERIFICATION',
          }),
        ])
      );
    });

    it('should return 404 for non-existent incident', async () => {
      const verificationData = {
        status: 'VERIFIED',
      };

      await request(app)
        .put(`/api/v1/incidents/00000000-0000-0000-0000-000000000000/verify?timestamp=${new Date().toISOString()}`)
        .send(verificationData)
        .expect(404);
    });

    it('should return 400 when timestamp is missing', async () => {
      const verificationData = {
        status: 'VERIFIED',
      };

      await request(app)
        .put(`/api/v1/incidents/${testIncidentId}/verify`)
        .send(verificationData)
        .expect(400);
    });
  });

  describe('GET /api/v1/incidents/camera/:cameraId/false-positive-rate', () => {
    it('should return false positive rate for camera', async () => {
      const cameraId = 'camera-1';

      const response = await request(app)
        .get(`/api/v1/incidents/camera/${cameraId}/false-positive-rate`)
        .expect(200);

      expect(response.body).toHaveProperty('cameraId', cameraId);
      expect(response.body).toHaveProperty('days', 30);
      expect(response.body).toHaveProperty('falsePositiveRate');
      expect(typeof response.body.falsePositiveRate).toBe('number');
      expect(response.body.falsePositiveRate).toBeGreaterThanOrEqual(0);
      expect(response.body.falsePositiveRate).toBeLessThanOrEqual(100);
    });

    it('should support custom time window for false positive rate', async () => {
      const cameraId = 'camera-1';
      const days = 7;

      const response = await request(app)
        .get(`/api/v1/incidents/camera/${cameraId}/false-positive-rate?days=${days}`)
        .expect(200);

      expect(response.body.days).toBe(days);
    });
  });

  describe('GET /api/v1/incidents/training-data', () => {
    it('should return corrections for training', async () => {
      const response = await request(app)
        .get('/api/v1/incidents/training-data')
        .expect(200);

      expect(response.body).toHaveProperty('count');
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter training data by camera', async () => {
      const cameraId = 'camera-1';

      const response = await request(app)
        .get(`/api/v1/incidents/training-data?cameraId=${cameraId}`)
        .expect(200);

      expect(response.body.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            cameraId,
          }),
        ])
      );
    });

    it('should filter training data by date range', async () => {
      const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date().toISOString();

      const response = await request(app)
        .get(`/api/v1/incidents/training-data?startDate=${startDate}&endDate=${endDate}`)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });
});

describe('Incident Actions', () => {
  let testIncidentId: string;
  let testIncidentTimestamp: string;

  beforeEach(async () => {
    // Create a test incident for action tracking
    const incidentData = {
      type: 'AUTOMATIC',
      plateNumber: 'ACTION123',
      normalizedPlate: 'ACTION123',
      confidence: 0.95,
      timestamp: new Date().toISOString(),
      cameraId: 'camera-1',
      stationId: '550e8400-e29b-41d4-a716-446655440000',
      pumpId: 'pump-1',
      vehicleImage: 'https://s3.example.com/vehicle-images/action-test.jpg',
      plateImage: 'https://s3.example.com/plate-images/action-test.jpg',
      blacklistMatch: true,
      suspicionScore: 0.9,
      priority: 'HIGH',
    };

    const response = await request(app)
      .post('/api/v1/incidents')
      .send(incidentData)
      .expect(201);

    testIncidentId = response.body.id;
    testIncidentTimestamp = response.body.timestamp;
  });

  describe('POST /api/v1/incidents/:id/actions/pump-block', () => {
    it('should record pump block action', async () => {
      const blockData = {
        pumpId: 'pump-1',
        reason: 'Blacklist match detected',
      };

      const response = await request(app)
        .post(`/api/v1/incidents/${testIncidentId}/actions/pump-block?timestamp=${testIncidentTimestamp}`)
        .send(blockData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.type).toBe('PUMP_BLOCK');
      expect(response.body.performedBy).toBe('SYSTEM');
      expect(response.body.metadata.pumpId).toBe('pump-1');
    });

    it('should return 400 when pumpId is missing', async () => {
      const response = await request(app)
        .post(`/api/v1/incidents/${testIncidentId}/actions/pump-block?timestamp=${testIncidentTimestamp}`)
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 for non-existent incident', async () => {
      const blockData = {
        pumpId: 'pump-1',
      };

      await request(app)
        .post(`/api/v1/incidents/00000000-0000-0000-0000-000000000000/actions/pump-block?timestamp=${new Date().toISOString()}`)
        .send(blockData)
        .expect(404);
    });
  });

  describe('POST /api/v1/incidents/:id/actions/pump-override', () => {
    it('should record pump override action with reason', async () => {
      const overrideData = {
        pumpId: 'pump-1',
        reason: 'Customer verified by station manager',
      };

      const response = await request(app)
        .post(`/api/v1/incidents/${testIncidentId}/actions/pump-override?timestamp=${testIncidentTimestamp}`)
        .send(overrideData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.type).toBe('PUMP_OVERRIDE');
      expect(response.body.reason).toBe('Customer verified by station manager');
      expect(response.body.metadata.pumpId).toBe('pump-1');
    });

    it('should return 400 when reason is missing', async () => {
      const overrideData = {
        pumpId: 'pump-1',
      };

      const response = await request(app)
        .post(`/api/v1/incidents/${testIncidentId}/actions/pump-override?timestamp=${testIncidentTimestamp}`)
        .send(overrideData)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toContain('reason');
    });

    it('should return 400 when pumpId is missing', async () => {
      const overrideData = {
        reason: 'Test reason',
      };

      const response = await request(app)
        .post(`/api/v1/incidents/${testIncidentId}/actions/pump-override?timestamp=${testIncidentTimestamp}`)
        .send(overrideData)
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/incidents/actions/stats', () => {
    it('should return action statistics for a station', async () => {
      const stationId = '550e8400-e29b-41d4-a716-446655440000';
      const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date().toISOString();

      const response = await request(app)
        .get('/api/v1/incidents/actions/stats')
        .query({ stationId, startDate, endDate })
        .expect(200);

      expect(response.body).toHaveProperty('stationId', stationId);
      expect(response.body).toHaveProperty('period');
      expect(response.body).toHaveProperty('stats');
      expect(response.body.stats).toHaveProperty('PUMP_BLOCK');
      expect(response.body.stats).toHaveProperty('PUMP_OVERRIDE');
      expect(response.body.stats).toHaveProperty('ALERT_SENT');
      expect(response.body.stats).toHaveProperty('BLACKLIST_ADD');
      expect(response.body.stats).toHaveProperty('VERIFICATION');
    });

    it('should return 400 when required parameters are missing', async () => {
      const response = await request(app)
        .get('/api/v1/incidents/actions/stats')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
