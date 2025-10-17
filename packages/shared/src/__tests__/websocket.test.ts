import { describe, it, expect } from 'vitest';
import {
  AlertMessageSchema,
  DetectionMessageSchema,
  BlacklistUpdateMessageSchema,
  ConfigUpdateMessageSchema,
  CameraFeedFrameSchema,
  PumpStatusMessageSchema,
  SystemStatusMessageSchema,
  PingMessageSchema,
  PongMessageSchema,
  SubscribeMessageSchema,
  UnsubscribeMessageSchema,
  ErrorMessageSchema,
  WebSocketMessageSchema,
} from '../types/websocket';

describe('WebSocket Message Types', () => {
  const baseMessage = {
    timestamp: new Date().toISOString(),
    messageId: '123e4567-e89b-12d3-a456-426614174000',
  };

  describe('AlertMessage', () => {
    it('should validate a valid alert message', () => {
      const validMessage = {
        ...baseMessage,
        type: 'ALERT' as const,
        payload: {
          incidentId: '123e4567-e89b-12d3-a456-426614174001',
          plateNumber: 'ABC123',
          normalizedPlate: 'ABC123',
          confidence: 0.95,
          stationId: '123e4567-e89b-12d3-a456-426614174002',
          cameraId: 'cam-001',
          priority: 'HIGH' as const,
          blacklistMatch: true,
          suspicionScore: 0.8,
          thumbnailUrl: 'https://example.com/thumb.jpg',
          vehicleImageUrl: 'https://example.com/vehicle.jpg',
          plateImageUrl: 'https://example.com/plate.jpg',
        },
      };
      expect(() => AlertMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate alert with blacklist reason', () => {
      const validMessage = {
        ...baseMessage,
        type: 'ALERT' as const,
        payload: {
          incidentId: '123e4567-e89b-12d3-a456-426614174001',
          plateNumber: 'ABC123',
          normalizedPlate: 'ABC123',
          confidence: 0.95,
          stationId: '123e4567-e89b-12d3-a456-426614174002',
          cameraId: 'cam-001',
          priority: 'HIGH' as const,
          blacklistMatch: true,
          suspicionScore: 0.8,
          thumbnailUrl: 'https://example.com/thumb.jpg',
          vehicleImageUrl: 'https://example.com/vehicle.jpg',
          plateImageUrl: 'https://example.com/plate.jpg',
          blacklistReason: 'Suspected smuggling',
        },
      };
      expect(() => AlertMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('DetectionMessage', () => {
    it('should validate a valid detection message', () => {
      const validMessage = {
        ...baseMessage,
        type: 'DETECTION' as const,
        payload: {
          cameraId: 'cam-001',
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          detection: {
            plateText: 'ABC123',
            normalizedPlate: 'ABC123',
            confidence: 0.95,
            timestamp: new Date().toISOString(),
            cameraId: 'cam-001',
            vehicleBbox: { x: 100, y: 200, width: 300, height: 400 },
            plateBbox: { x: 150, y: 250, width: 100, height: 50 },
            vehicleImage: 'base64image',
            plateImage: 'base64plate',
          },
        },
      };
      expect(() => DetectionMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('BlacklistUpdateMessage', () => {
    it('should validate ADD action', () => {
      const validMessage = {
        ...baseMessage,
        type: 'BLACKLIST_UPDATE' as const,
        payload: {
          action: 'ADD' as const,
          plateNumber: 'ABC123',
          entryId: '123e4567-e89b-12d3-a456-426614174001',
          reason: 'Suspected smuggling',
        },
      };
      expect(() => BlacklistUpdateMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate REMOVE action', () => {
      const validMessage = {
        ...baseMessage,
        type: 'BLACKLIST_UPDATE' as const,
        payload: {
          action: 'REMOVE' as const,
          plateNumber: 'ABC123',
          entryId: '123e4567-e89b-12d3-a456-426614174001',
          status: 'REMOVED' as const,
        },
      };
      expect(() => BlacklistUpdateMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('ConfigUpdateMessage', () => {
    it('should validate camera configuration update', () => {
      const validMessage = {
        ...baseMessage,
        type: 'CONFIG_UPDATE' as const,
        payload: {
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          configType: 'CAMERA' as const,
          changes: {
            cameraId: 'cam-001',
            frameRate: 30,
          },
        },
      };
      expect(() => ConfigUpdateMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate ANPR threshold update', () => {
      const validMessage = {
        ...baseMessage,
        type: 'CONFIG_UPDATE' as const,
        payload: {
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          configType: 'ANPR_THRESHOLD' as const,
          changes: {
            threshold: 0.85,
          },
        },
      };
      expect(() => ConfigUpdateMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('CameraFeedFrame', () => {
    it('should validate camera feed without detections', () => {
      const validMessage = {
        ...baseMessage,
        type: 'CAMERA_FEED' as const,
        payload: {
          cameraId: 'cam-001',
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          frameData: 'base64encodedframe',
          frameNumber: 12345,
        },
      };
      expect(() => CameraFeedFrameSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate camera feed with detections', () => {
      const validMessage = {
        ...baseMessage,
        type: 'CAMERA_FEED' as const,
        payload: {
          cameraId: 'cam-001',
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          frameData: 'base64encodedframe',
          frameNumber: 12345,
          detections: [
            {
              plateText: 'ABC123',
              normalizedPlate: 'ABC123',
              confidence: 0.95,
              vehicleBbox: { x: 100, y: 200, width: 300, height: 400 },
              plateBbox: { x: 150, y: 250, width: 100, height: 50 },
            },
          ],
        },
      };
      expect(() => CameraFeedFrameSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('PumpStatusMessage', () => {
    it('should validate AVAILABLE pump status', () => {
      const validMessage = {
        ...baseMessage,
        type: 'PUMP_STATUS' as const,
        payload: {
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          pumpId: 'pump-001',
          status: 'AVAILABLE' as const,
        },
      };
      expect(() => PumpStatusMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate BLOCKED pump status with details', () => {
      const validMessage = {
        ...baseMessage,
        type: 'PUMP_STATUS' as const,
        payload: {
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          pumpId: 'pump-001',
          status: 'BLOCKED' as const,
          blockedBy: 'ABC123',
          blockedReason: 'Blacklist match',
          blockedAt: new Date().toISOString(),
        },
      };
      expect(() => PumpStatusMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('SystemStatusMessage', () => {
    it('should validate edge device status', () => {
      const validMessage = {
        ...baseMessage,
        type: 'SYSTEM_STATUS' as const,
        payload: {
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          component: 'EDGE_DEVICE' as const,
          componentId: 'edge-001',
          status: 'ONLINE' as const,
        },
      };
      expect(() => SystemStatusMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate camera status with metrics', () => {
      const validMessage = {
        ...baseMessage,
        type: 'SYSTEM_STATUS' as const,
        payload: {
          stationId: '123e4567-e89b-12d3-a456-426614174000',
          component: 'CAMERA' as const,
          componentId: 'cam-001',
          status: 'ONLINE' as const,
          metrics: {
            cpuUsage: 45.5,
            memoryUsage: 60.2,
            gpuUsage: 75.8,
            latency: 1.2,
          },
        },
      };
      expect(() => SystemStatusMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate ANPR engine status with queue depth', () => {
      const validMessage = {
        ...baseMessage,
        type: 'SYSTEM_STATUS' as const,
        payload: {
          component: 'ANPR_ENGINE' as const,
          componentId: 'anpr-001',
          status: 'DEGRADED' as const,
          message: 'High processing load',
          metrics: {
            queueDepth: 150,
            latency: 2.5,
          },
        },
      };
      expect(() => SystemStatusMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('Connection Management Messages', () => {
    it('should validate PING message', () => {
      const validMessage = {
        ...baseMessage,
        type: 'PING' as const,
      };
      expect(() => PingMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate PONG message', () => {
      const validMessage = {
        ...baseMessage,
        type: 'PONG' as const,
      };
      expect(() => PongMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate SUBSCRIBE message', () => {
      const validMessage = {
        ...baseMessage,
        type: 'SUBSCRIBE' as const,
        payload: {
          channels: ['alerts', 'detections'],
          stationIds: ['123e4567-e89b-12d3-a456-426614174000'],
          cameraIds: ['cam-001', 'cam-002'],
        },
      };
      expect(() => SubscribeMessageSchema.parse(validMessage)).not.toThrow();
    });

    it('should validate UNSUBSCRIBE message', () => {
      const validMessage = {
        ...baseMessage,
        type: 'UNSUBSCRIBE' as const,
        payload: {
          channels: ['alerts'],
        },
      };
      expect(() => UnsubscribeMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('ErrorMessage', () => {
    it('should validate error message', () => {
      const validMessage = {
        ...baseMessage,
        type: 'ERROR' as const,
        payload: {
          code: 'INVALID_REQUEST',
          message: 'The request was invalid',
          details: {
            field: 'plateNumber',
            reason: 'Required field missing',
          },
        },
      };
      expect(() => ErrorMessageSchema.parse(validMessage)).not.toThrow();
    });
  });

  describe('WebSocketMessageSchema (discriminated union)', () => {
    it('should validate any valid message type', () => {
      const alertMessage = {
        ...baseMessage,
        type: 'ALERT' as const,
        payload: {
          incidentId: '123e4567-e89b-12d3-a456-426614174001',
          plateNumber: 'ABC123',
          normalizedPlate: 'ABC123',
          confidence: 0.95,
          stationId: '123e4567-e89b-12d3-a456-426614174002',
          cameraId: 'cam-001',
          priority: 'HIGH' as const,
          blacklistMatch: true,
          suspicionScore: 0.8,
          thumbnailUrl: 'https://example.com/thumb.jpg',
          vehicleImageUrl: 'https://example.com/vehicle.jpg',
          plateImageUrl: 'https://example.com/plate.jpg',
        },
      };
      expect(() => WebSocketMessageSchema.parse(alertMessage)).not.toThrow();
    });

    it('should reject invalid message type', () => {
      const invalidMessage = {
        ...baseMessage,
        type: 'INVALID_TYPE',
        payload: {},
      };
      expect(() => WebSocketMessageSchema.parse(invalidMessage)).toThrow();
    });
  });
});
