import { describe, it, expect } from 'vitest';
import {
  ANPRDetectionSchema,
  BoundingBoxSchema,
  BlacklistEntrySchema,
  IncidentSchema,
  AuditLogSchema,
  UserSchema,
  StationConfigSchema,
} from '../types';

describe('Core Data Model Types', () => {
  describe('BoundingBoxSchema', () => {
    it('should validate a valid bounding box', () => {
      const validBox = {
        x: 100,
        y: 200,
        width: 50,
        height: 75,
      };
      expect(() => BoundingBoxSchema.parse(validBox)).not.toThrow();
    });

    it('should reject negative width or height', () => {
      const invalidBox = {
        x: 100,
        y: 200,
        width: -50,
        height: 75,
      };
      expect(() => BoundingBoxSchema.parse(invalidBox)).toThrow();
    });
  });

  describe('ANPRDetectionSchema', () => {
    it('should validate a valid ANPR detection', () => {
      const validDetection = {
        plateText: 'ABC123',
        normalizedPlate: 'ABC123',
        confidence: 0.95,
        timestamp: new Date().toISOString(),
        cameraId: 'cam-001',
        vehicleBbox: { x: 100, y: 200, width: 300, height: 400 },
        plateBbox: { x: 150, y: 250, width: 100, height: 50 },
        vehicleImage: 'base64encodedimage',
        plateImage: 'base64encodedplate',
      };
      expect(() => ANPRDetectionSchema.parse(validDetection)).not.toThrow();
    });

    it('should reject confidence outside 0-1 range', () => {
      const invalidDetection = {
        plateText: 'ABC123',
        normalizedPlate: 'ABC123',
        confidence: 1.5,
        timestamp: new Date().toISOString(),
        cameraId: 'cam-001',
        vehicleBbox: { x: 100, y: 200, width: 300, height: 400 },
        plateBbox: { x: 150, y: 250, width: 100, height: 50 },
        vehicleImage: 'base64encodedimage',
        plateImage: 'base64encodedplate',
      };
      expect(() => ANPRDetectionSchema.parse(invalidDetection)).toThrow();
    });
  });

  describe('BlacklistEntrySchema', () => {
    it('should validate a valid blacklist entry', () => {
      const validEntry = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        plateNumber: 'ABC123',
        reason: 'Suspected smuggling',
        evidenceImages: ['https://example.com/image1.jpg'],
        addedBy: '123e4567-e89b-12d3-a456-426614174001',
        addedAt: new Date().toISOString(),
        status: 'ACTIVE' as const,
      };
      expect(() => BlacklistEntrySchema.parse(validEntry)).not.toThrow();
    });

    it('should validate optional metadata', () => {
      const entryWithMetadata = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        plateNumber: 'ABC123',
        reason: 'Suspected smuggling',
        evidenceImages: ['https://example.com/image1.jpg'],
        addedBy: '123e4567-e89b-12d3-a456-426614174001',
        addedAt: new Date().toISOString(),
        status: 'ACTIVE' as const,
        metadata: {
          originalPlate: 'ابج123',
          region: 'Tehran',
          notes: 'Additional notes',
        },
      };
      expect(() => BlacklistEntrySchema.parse(entryWithMetadata)).not.toThrow();
    });
  });

  describe('IncidentSchema', () => {
    it('should validate a valid incident', () => {
      const validIncident = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        type: 'AUTOMATIC' as const,
        plateNumber: 'ABC123',
        normalizedPlate: 'ABC123',
        confidence: 0.95,
        timestamp: new Date().toISOString(),
        cameraId: 'cam-001',
        stationId: '123e4567-e89b-12d3-a456-426614174001',
        vehicleImage: 'https://example.com/vehicle.jpg',
        plateImage: 'https://example.com/plate.jpg',
        blacklistMatch: true,
        suspicionScore: 0.8,
        priority: 'HIGH' as const,
        status: 'PENDING' as const,
        actions: [],
      };
      expect(() => IncidentSchema.parse(validIncident)).not.toThrow();
    });

    it('should validate incident with actions', () => {
      const incidentWithActions = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        type: 'AUTOMATIC' as const,
        plateNumber: 'ABC123',
        normalizedPlate: 'ABC123',
        confidence: 0.95,
        timestamp: new Date().toISOString(),
        cameraId: 'cam-001',
        stationId: '123e4567-e89b-12d3-a456-426614174001',
        vehicleImage: 'https://example.com/vehicle.jpg',
        plateImage: 'https://example.com/plate.jpg',
        blacklistMatch: true,
        suspicionScore: 0.8,
        priority: 'HIGH' as const,
        status: 'PENDING' as const,
        actions: [
          {
            id: '123e4567-e89b-12d3-a456-426614174002',
            incidentId: '123e4567-e89b-12d3-a456-426614174000',
            type: 'PUMP_BLOCK' as const,
            performedBy: 'SYSTEM',
            timestamp: new Date().toISOString(),
            reason: 'Blacklist match',
          },
        ],
      };
      expect(() => IncidentSchema.parse(incidentWithActions)).not.toThrow();
    });
  });

  describe('AuditLogSchema', () => {
    it('should validate a valid audit log', () => {
      const validLog = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        timestamp: new Date().toISOString(),
        userId: '123e4567-e89b-12d3-a456-426614174001',
        userRole: 'MANAGER' as const,
        action: 'BLACKLIST_ADD',
        entityType: 'BlacklistEntry',
        entityId: '123e4567-e89b-12d3-a456-426614174002',
        ipAddress: '192.168.1.1',
        immutable: true as const,
      };
      expect(() => AuditLogSchema.parse(validLog)).not.toThrow();
    });

    it('should enforce immutable field to be true', () => {
      const invalidLog = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        timestamp: new Date().toISOString(),
        userId: '123e4567-e89b-12d3-a456-426614174001',
        userRole: 'MANAGER' as const,
        action: 'BLACKLIST_ADD',
        entityType: 'BlacklistEntry',
        entityId: '123e4567-e89b-12d3-a456-426614174002',
        ipAddress: '192.168.1.1',
        immutable: false,
      };
      expect(() => AuditLogSchema.parse(invalidLog)).toThrow();
    });
  });

  describe('UserSchema', () => {
    it('should validate a valid user', () => {
      const validUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        username: 'testuser',
        email: 'test@example.com',
        role: 'MANAGER' as const,
        stationIds: ['123e4567-e89b-12d3-a456-426614174001'],
        twoFactorEnabled: false,
        preferences: {
          language: 'en' as const,
          alertChannels: {
            HIGH: ['PUSH' as const, 'SMS' as const, 'EMAIL' as const],
            MEDIUM: ['PUSH' as const, 'EMAIL' as const],
            LOW: ['PUSH' as const],
          },
        },
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      expect(() => UserSchema.parse(validUser)).not.toThrow();
    });

    it('should reject invalid email', () => {
      const invalidUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        username: 'testuser',
        email: 'invalid-email',
        role: 'MANAGER' as const,
        stationIds: ['123e4567-e89b-12d3-a456-426614174001'],
        twoFactorEnabled: false,
        preferences: {
          language: 'en' as const,
          alertChannels: {
            HIGH: ['PUSH' as const, 'SMS' as const, 'EMAIL' as const],
            MEDIUM: ['PUSH' as const, 'EMAIL' as const],
            LOW: ['PUSH' as const],
          },
        },
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      expect(() => UserSchema.parse(invalidUser)).toThrow();
    });
  });

  describe('StationConfigSchema', () => {
    it('should validate a valid station config', () => {
      const validConfig = {
        stationId: '123e4567-e89b-12d3-a456-426614174000',
        cameras: [
          {
            cameraId: '123e4567-e89b-12d3-a456-426614174001',
            name: 'Camera 1',
            rtspUrl: 'rtsp://example.com/stream',
            frameRate: 30,
            resolution: '1920x1080',
            enabled: true,
          },
        ],
        anprThreshold: 0.8,
        autoPumpBlock: true,
        suspicionWeights: {
          blacklistMatch: 1.0,
          visitFrequency: 0.5,
          timeOfDayAnomaly: 0.3,
          pumpHoppingPattern: 0.7,
        },
        suspicionThreshold: 0.7,
        fuzzyMatchThreshold: 1,
        notificationRecipients: {
          HIGH: ['123e4567-e89b-12d3-a456-426614174002'],
          MEDIUM: ['123e4567-e89b-12d3-a456-426614174002'],
          LOW: ['123e4567-e89b-12d3-a456-426614174002'],
        },
        dataRetention: {
          incidentMetadataDays: 365,
          rawImageDays: 30,
        },
      };
      expect(() => StationConfigSchema.parse(validConfig)).not.toThrow();
    });

    it('should validate camera with ROI', () => {
      const configWithROI = {
        stationId: '123e4567-e89b-12d3-a456-426614174000',
        cameras: [
          {
            cameraId: '123e4567-e89b-12d3-a456-426614174001',
            name: 'Camera 1',
            rtspUrl: 'rtsp://example.com/stream',
            roi: { x: 100, y: 100, width: 800, height: 600 },
            frameRate: 30,
            resolution: '1920x1080',
            enabled: true,
          },
        ],
        anprThreshold: 0.8,
        autoPumpBlock: true,
        suspicionWeights: {
          blacklistMatch: 1.0,
          visitFrequency: 0.5,
          timeOfDayAnomaly: 0.3,
          pumpHoppingPattern: 0.7,
        },
        suspicionThreshold: 0.7,
        fuzzyMatchThreshold: 1,
        notificationRecipients: {
          HIGH: ['123e4567-e89b-12d3-a456-426614174002'],
          MEDIUM: ['123e4567-e89b-12d3-a456-426614174002'],
          LOW: ['123e4567-e89b-12d3-a456-426614174002'],
        },
        dataRetention: {
          incidentMetadataDays: 365,
          rawImageDays: 30,
        },
      };
      expect(() => StationConfigSchema.parse(configWithROI)).not.toThrow();
    });
  });
});
