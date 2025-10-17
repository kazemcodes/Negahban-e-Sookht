// WebSocket Message Types for FuelShield Real-time Communication
import { z } from 'zod';
import { ANPRDetectionSchema, BoundingBoxSchema } from './index';

// ============================================================================
// WebSocket Message Types
// ============================================================================

export type WebSocketMessageType =
  | 'ALERT'
  | 'DETECTION'
  | 'BLACKLIST_UPDATE'
  | 'CONFIG_UPDATE'
  | 'CAMERA_FEED'
  | 'PUMP_STATUS'
  | 'SYSTEM_STATUS'
  | 'PING'
  | 'PONG'
  | 'SUBSCRIBE'
  | 'UNSUBSCRIBE'
  | 'ERROR';

// ============================================================================
// Base WebSocket Message Schema
// ============================================================================

export const BaseWebSocketMessageSchema = z.object({
  type: z.string(),
  timestamp: z.string().datetime(),
  messageId: z.string().uuid(),
});

// ============================================================================
// Alert Messages
// ============================================================================

export const AlertMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('ALERT'),
  payload: z.object({
    incidentId: z.string().uuid(),
    plateNumber: z.string().min(1),
    normalizedPlate: z.string().min(1),
    confidence: z.number().min(0).max(1),
    stationId: z.string().uuid(),
    cameraId: z.string().min(1),
    pumpId: z.string().optional(),
    priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
    blacklistMatch: z.boolean(),
    suspicionScore: z.number().min(0),
    thumbnailUrl: z.string().url(),
    vehicleImageUrl: z.string().url(),
    plateImageUrl: z.string().url(),
    blacklistReason: z.string().optional(),
  }),
});

// ============================================================================
// Detection Messages (for live camera feeds)
// ============================================================================

export const DetectionMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('DETECTION'),
  payload: z.object({
    cameraId: z.string().min(1),
    stationId: z.string().uuid(),
    detection: ANPRDetectionSchema,
  }),
});

// ============================================================================
// Blacklist Update Messages
// ============================================================================

export const BlacklistUpdateMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('BLACKLIST_UPDATE'),
  payload: z.object({
    action: z.enum(['ADD', 'UPDATE', 'REMOVE']),
    plateNumber: z.string().min(1),
    entryId: z.string().uuid(),
    reason: z.string().optional(),
    status: z.enum(['ACTIVE', 'EXPIRED', 'REMOVED']).optional(),
  }),
});

// ============================================================================
// Configuration Update Messages
// ============================================================================

export const ConfigUpdateMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('CONFIG_UPDATE'),
  payload: z.object({
    stationId: z.string().uuid(),
    configType: z.enum(['CAMERA', 'ANPR_THRESHOLD', 'PUMP_BLOCK', 'SUSPICION', 'NOTIFICATION', 'RETENTION']),
    changes: z.record(z.any()),
  }),
});

// ============================================================================
// Camera Feed Messages
// ============================================================================

export const CameraFeedFrameSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('CAMERA_FEED'),
  payload: z.object({
    cameraId: z.string().min(1),
    stationId: z.string().uuid(),
    frameData: z.string(), // Base64 encoded image or URL
    frameNumber: z.number().int().nonnegative(),
    detections: z.array(
      z.object({
        plateText: z.string(),
        normalizedPlate: z.string(),
        confidence: z.number().min(0).max(1),
        vehicleBbox: BoundingBoxSchema,
        plateBbox: BoundingBoxSchema,
      })
    ).optional(),
  }),
});

// ============================================================================
// Pump Status Messages
// ============================================================================

export const PumpStatusMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('PUMP_STATUS'),
  payload: z.object({
    stationId: z.string().uuid(),
    pumpId: z.string().min(1),
    status: z.enum(['AVAILABLE', 'IN_USE', 'BLOCKED', 'OFFLINE', 'ERROR']),
    blockedBy: z.string().optional(), // Plate number if blocked
    blockedReason: z.string().optional(),
    blockedAt: z.string().datetime().optional(),
  }),
});

// ============================================================================
// System Status Messages
// ============================================================================

export const SystemStatusMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('SYSTEM_STATUS'),
  payload: z.object({
    stationId: z.string().uuid().optional(),
    component: z.enum(['EDGE_DEVICE', 'CAMERA', 'ANPR_ENGINE', 'SYNC_AGENT', 'PUMP_CONTROLLER']),
    componentId: z.string().min(1),
    status: z.enum(['ONLINE', 'OFFLINE', 'DEGRADED', 'ERROR']),
    message: z.string().optional(),
    metrics: z.object({
      cpuUsage: z.number().min(0).max(100).optional(),
      memoryUsage: z.number().min(0).max(100).optional(),
      gpuUsage: z.number().min(0).max(100).optional(),
      queueDepth: z.number().int().nonnegative().optional(),
      latency: z.number().nonnegative().optional(),
    }).optional(),
  }),
});

// ============================================================================
// Connection Management Messages
// ============================================================================

export const PingMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('PING'),
  payload: z.object({}).optional(),
});

export const PongMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('PONG'),
  payload: z.object({}).optional(),
});

export const SubscribeMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('SUBSCRIBE'),
  payload: z.object({
    channels: z.array(z.string()),
    stationIds: z.array(z.string().uuid()).optional(),
    cameraIds: z.array(z.string()).optional(),
  }),
});

export const UnsubscribeMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('UNSUBSCRIBE'),
  payload: z.object({
    channels: z.array(z.string()),
    stationIds: z.array(z.string().uuid()).optional(),
    cameraIds: z.array(z.string()).optional(),
  }),
});

// ============================================================================
// Error Messages
// ============================================================================

export const ErrorMessageSchema = BaseWebSocketMessageSchema.extend({
  type: z.literal('ERROR'),
  payload: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.any()).optional(),
  }),
});

// ============================================================================
// Union Schema for All Message Types
// ============================================================================

export const WebSocketMessageSchema = z.discriminatedUnion('type', [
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
]);

// ============================================================================
// TypeScript Interfaces (inferred from Zod schemas)
// ============================================================================

export interface BaseWebSocketMessage extends z.infer<typeof BaseWebSocketMessageSchema> {}
export interface AlertMessage extends z.infer<typeof AlertMessageSchema> {}
export interface DetectionMessage extends z.infer<typeof DetectionMessageSchema> {}
export interface BlacklistUpdateMessage extends z.infer<typeof BlacklistUpdateMessageSchema> {}
export interface ConfigUpdateMessage extends z.infer<typeof ConfigUpdateMessageSchema> {}
export interface CameraFeedFrame extends z.infer<typeof CameraFeedFrameSchema> {}
export interface PumpStatusMessage extends z.infer<typeof PumpStatusMessageSchema> {}
export interface SystemStatusMessage extends z.infer<typeof SystemStatusMessageSchema> {}
export interface PingMessage extends z.infer<typeof PingMessageSchema> {}
export interface PongMessage extends z.infer<typeof PongMessageSchema> {}
export interface SubscribeMessage extends z.infer<typeof SubscribeMessageSchema> {}
export interface UnsubscribeMessage extends z.infer<typeof UnsubscribeMessageSchema> {}
export interface ErrorMessage extends z.infer<typeof ErrorMessageSchema> {}

export type WebSocketMessage = z.infer<typeof WebSocketMessageSchema>;

// ============================================================================
// Channel Names (for subscription management)
// ============================================================================

export const WebSocketChannels = {
  ALERTS: 'alerts',
  DETECTIONS: 'detections',
  BLACKLIST_UPDATES: 'blacklist_updates',
  CONFIG_UPDATES: 'config_updates',
  CAMERA_FEEDS: 'camera_feeds',
  PUMP_STATUS: 'pump_status',
  SYSTEM_STATUS: 'system_status',
} as const;

export type WebSocketChannel = typeof WebSocketChannels[keyof typeof WebSocketChannels];
