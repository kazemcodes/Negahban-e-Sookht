import { describe, it, expect } from 'vitest';
import {
  CreateBlacklistEntryRequestSchema,
  UpdateBlacklistEntryRequestSchema,
  SearchBlacklistRequestSchema,
  BulkImportBlacklistRequestSchema,
  CreateIncidentRequestSchema,
  CreateManualIncidentRequestSchema,
  VerifyIncidentRequestSchema,
  GenerateReportRequestSchema,
  LoginRequestSchema,
  CreateUserRequestSchema,
  UpdateStationConfigRequestSchema,
  PumpControlCommandSchema,
  GetBlacklistQuerySchema,
  GetIncidentsQuerySchema,
} from '../types/api';

describe('API Contract Types', () => {
  describe('Blacklist Service API', () => {
    it('should validate CreateBlacklistEntryRequest', () => {
      const validRequest = {
        plateNumber: 'ABC123',
        reason: 'Suspected smuggling',
        evidenceImages: ['https://example.com/image1.jpg'],
      };
      expect(() => CreateBlacklistEntryRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate UpdateBlacklistEntryRequest with partial fields', () => {
      const validRequest = {
        reason: 'Updated reason',
      };
      expect(() => UpdateBlacklistEntryRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate SearchBlacklistRequest with fuzzy matching', () => {
      const validRequest = {
        plateNumber: 'ABC123',
        fuzzyMatch: true,
        threshold: 1,
      };
      expect(() => SearchBlacklistRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate BulkImportBlacklistRequest', () => {
      const validRequest = {
        entries: [
          {
            plateNumber: 'ABC123',
            reason: 'Reason 1',
          },
          {
            plateNumber: 'XYZ789',
            reason: 'Reason 2',
            metadata: {
              region: 'Tehran',
            },
          },
        ],
      };
      expect(() => BulkImportBlacklistRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate GetBlacklistQuery with pagination', () => {
      const validQuery = {
        page: 1,
        limit: 50,
        status: 'ACTIVE' as const,
      };
      expect(() => GetBlacklistQuerySchema.parse(validQuery)).not.toThrow();
    });
  });

  describe('Incident Service API', () => {
    it('should validate CreateIncidentRequest', () => {
      const validRequest = {
        type: 'AUTOMATIC' as const,
        plateNumber: 'ABC123',
        normalizedPlate: 'ABC123',
        confidence: 0.95,
        timestamp: new Date().toISOString(),
        cameraId: 'cam-001',
        stationId: '123e4567-e89b-12d3-a456-426614174000',
        vehicleImage: 'base64image',
        plateImage: 'base64plate',
        blacklistMatch: true,
        suspicionScore: 0.8,
        priority: 'HIGH' as const,
      };
      expect(() => CreateIncidentRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate CreateManualIncidentRequest', () => {
      const validRequest = {
        plateNumber: 'ABC123',
        stationId: '123e4567-e89b-12d3-a456-426614174000',
        images: ['base64image1', 'base64image2'],
        notes: 'Suspicious behavior observed',
        addToBlacklist: true,
        blacklistReason: 'Manual observation',
      };
      expect(() => CreateManualIncidentRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate VerifyIncidentRequest', () => {
      const validRequest = {
        correctedPlateNumber: 'ABC124',
        status: 'VERIFIED' as const,
        notes: 'Corrected OCR error',
      };
      expect(() => VerifyIncidentRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate GetIncidentsQuery with filters', () => {
      const validQuery = {
        page: 1,
        limit: 50,
        startDate: new Date().toISOString(),
        endDate: new Date().toISOString(),
        plateNumber: 'ABC123',
        priority: 'HIGH' as const,
      };
      expect(() => GetIncidentsQuerySchema.parse(validQuery)).not.toThrow();
    });
  });

  describe('Analytics Service API', () => {
    it('should validate GenerateReportRequest', () => {
      const validRequest = {
        startDate: new Date().toISOString(),
        endDate: new Date().toISOString(),
        reportType: 'DAILY' as const,
        format: 'JSON' as const,
      };
      expect(() => GenerateReportRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should default format to JSON', () => {
      const request = {
        startDate: new Date().toISOString(),
        endDate: new Date().toISOString(),
        reportType: 'WEEKLY' as const,
      };
      const parsed = GenerateReportRequestSchema.parse(request);
      expect(parsed.format).toBe('JSON');
    });
  });

  describe('User Service API', () => {
    it('should validate LoginRequest', () => {
      const validRequest = {
        username: 'testuser',
        password: 'password123',
      };
      expect(() => LoginRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate LoginRequest with 2FA code', () => {
      const validRequest = {
        username: 'testuser',
        password: 'password123',
        twoFactorCode: '123456',
      };
      expect(() => LoginRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate CreateUserRequest', () => {
      const validRequest = {
        username: 'newuser',
        email: 'newuser@example.com',
        password: 'password123',
        role: 'MANAGER' as const,
        stationIds: ['123e4567-e89b-12d3-a456-426614174000'],
      };
      expect(() => CreateUserRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should reject short username', () => {
      const invalidRequest = {
        username: 'ab',
        email: 'test@example.com',
        password: 'password123',
        role: 'MANAGER' as const,
        stationIds: ['123e4567-e89b-12d3-a456-426614174000'],
      };
      expect(() => CreateUserRequestSchema.parse(invalidRequest)).toThrow();
    });
  });

  describe('Station Configuration API', () => {
    it('should validate UpdateStationConfigRequest with camera updates', () => {
      const validRequest = {
        cameras: [
          {
            cameraId: '123e4567-e89b-12d3-a456-426614174000',
            name: 'Camera 1',
            rtspUrl: 'rtsp://example.com/stream',
            frameRate: 30,
            resolution: '1920x1080',
            enabled: true,
          },
        ],
        anprThreshold: 0.85,
      };
      expect(() => UpdateStationConfigRequestSchema.parse(validRequest)).not.toThrow();
    });

    it('should validate partial configuration updates', () => {
      const validRequest = {
        autoPumpBlock: false,
        suspicionThreshold: 0.75,
      };
      expect(() => UpdateStationConfigRequestSchema.parse(validRequest)).not.toThrow();
    });
  });

  describe('Pump Control API', () => {
    it('should validate PumpControlCommand for BLOCK action', () => {
      const validCommand = {
        pumpId: 'pump-001',
        action: 'BLOCK' as const,
        reason: 'Blacklist match',
        plateNumber: 'ABC123',
        timestamp: new Date().toISOString(),
      };
      expect(() => PumpControlCommandSchema.parse(validCommand)).not.toThrow();
    });

    it('should validate PumpControlCommand for UNBLOCK action', () => {
      const validCommand = {
        pumpId: 'pump-001',
        action: 'UNBLOCK' as const,
        reason: 'Manual override',
        plateNumber: 'ABC123',
        timestamp: new Date().toISOString(),
      };
      expect(() => PumpControlCommandSchema.parse(validCommand)).not.toThrow();
    });
  });
});
