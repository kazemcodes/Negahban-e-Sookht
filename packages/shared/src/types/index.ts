// Core type definitions
import { z } from 'zod';

// ============================================================================
// Enums and Constants
// ============================================================================

export type AlertPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type IncidentStatus = 'PENDING' | 'VERIFIED' | 'FALSE_POSITIVE' | 'RESOLVED';
export type IncidentType = 'AUTOMATIC' | 'MANUAL';
export type UserRole = 'ATTENDANT' | 'MANAGER' | 'REGIONAL_ADMIN' | 'LAW_ENFORCEMENT';
export type BlacklistStatus = 'ACTIVE' | 'EXPIRED' | 'REMOVED';
export type IncidentActionType = 'PUMP_BLOCK' | 'PUMP_OVERRIDE' | 'ALERT_SENT' | 'BLACKLIST_ADD' | 'VERIFICATION';
export type PumpAction = 'BLOCK' | 'UNBLOCK';
export type Language = 'en' | 'fa';
export type NotificationChannel = 'PUSH' | 'SMS' | 'EMAIL';

// ============================================================================
// Zod Schemas
// ============================================================================

export const BoundingBoxSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
});

export const ANPRDetectionSchema = z.object({
  plateText: z.string().min(1),
  normalizedPlate: z.string().min(1),
  confidence: z.number().min(0).max(1),
  timestamp: z.string().datetime(),
  cameraId: z.string().min(1),
  vehicleBbox: BoundingBoxSchema,
  plateBbox: BoundingBoxSchema,
  vehicleImage: z.string(),
  plateImage: z.string(),
});

export const BlacklistEntrySchema = z.object({
  id: z.string().uuid(),
  plateNumber: z.string().min(1),
  reason: z.string().min(1),
  evidenceImages: z.array(z.string().url()),
  addedBy: z.string().uuid(),
  addedAt: z.string().datetime(),
  expiresAt: z.string().datetime().optional(),
  status: z.enum(['ACTIVE', 'EXPIRED', 'REMOVED']),
  metadata: z.object({
    originalPlate: z.string().optional(),
    region: z.string().optional(),
    notes: z.string().optional(),
  }).optional(),
});

export const IncidentActionSchema = z.object({
  id: z.string().uuid(),
  incidentId: z.string().uuid(),
  type: z.enum(['PUMP_BLOCK', 'PUMP_OVERRIDE', 'ALERT_SENT', 'BLACKLIST_ADD', 'VERIFICATION']),
  performedBy: z.string(),
  timestamp: z.string().datetime(),
  reason: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

export const IncidentSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(['AUTOMATIC', 'MANUAL']),
  plateNumber: z.string().min(1),
  normalizedPlate: z.string().min(1),
  confidence: z.number().min(0).max(1),
  timestamp: z.string().datetime(),
  cameraId: z.string().min(1),
  stationId: z.string().uuid(),
  pumpId: z.string().optional(),
  vehicleImage: z.string().url(),
  plateImage: z.string().url(),
  blacklistMatch: z.boolean(),
  suspicionScore: z.number().min(0),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  status: z.enum(['PENDING', 'VERIFIED', 'FALSE_POSITIVE', 'RESOLVED']),
  actions: z.array(IncidentActionSchema),
  metadata: z.object({
    vehicleBbox: BoundingBoxSchema.optional(),
    plateBbox: BoundingBoxSchema.optional(),
    notes: z.string().optional(),
  }).optional(),
});

export const AuditLogSchema = z.object({
  id: z.string().uuid(),
  timestamp: z.string().datetime(),
  userId: z.string().uuid(),
  userRole: z.enum(['ATTENDANT', 'MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT']),
  action: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().uuid(),
  changes: z.record(z.any()).optional(),
  reason: z.string().optional(),
  ipAddress: z.string().ip(),
  immutable: z.literal(true),
});

export const CameraConfigSchema = z.object({
  cameraId: z.string().uuid(),
  name: z.string().min(1),
  rtspUrl: z.string().url(),
  roi: BoundingBoxSchema.optional(),
  frameRate: z.number().positive(),
  resolution: z.string().regex(/^\d+x\d+$/),
  enabled: z.boolean(),
});

export const StationConfigSchema = z.object({
  stationId: z.string().uuid(),
  cameras: z.array(CameraConfigSchema),
  anprThreshold: z.number().min(0).max(1),
  autoPumpBlock: z.boolean(),
  suspicionWeights: z.object({
    blacklistMatch: z.number().min(0),
    visitFrequency: z.number().min(0),
    timeOfDayAnomaly: z.number().min(0),
    pumpHoppingPattern: z.number().min(0),
  }),
  suspicionThreshold: z.number().min(0),
  fuzzyMatchThreshold: z.number().int().min(0),
  notificationRecipients: z.object({
    HIGH: z.array(z.string().uuid()),
    MEDIUM: z.array(z.string().uuid()),
    LOW: z.array(z.string().uuid()),
  }),
  dataRetention: z.object({
    incidentMetadataDays: z.number().int().positive(),
    rawImageDays: z.number().int().positive(),
  }),
});

export const UserSchema = z.object({
  id: z.string().uuid(),
  username: z.string().min(3),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(['ATTENDANT', 'MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT']),
  stationIds: z.array(z.string().uuid()),
  twoFactorEnabled: z.boolean(),
  preferences: z.object({
    language: z.enum(['en', 'fa']),
    alertChannels: z.object({
      HIGH: z.array(z.enum(['PUSH', 'SMS', 'EMAIL'])),
      MEDIUM: z.array(z.enum(['PUSH', 'EMAIL'])),
      LOW: z.array(z.enum(['PUSH'])),
    }),
  }),
  createdAt: z.string().datetime(),
  lastLoginAt: z.string().datetime(),
});

// ============================================================================
// TypeScript Interfaces (inferred from Zod schemas)
// ============================================================================

export interface BoundingBox extends z.infer<typeof BoundingBoxSchema> {}
export interface ANPRDetection extends z.infer<typeof ANPRDetectionSchema> {}
export interface BlacklistEntry extends z.infer<typeof BlacklistEntrySchema> {}
export interface IncidentAction extends z.infer<typeof IncidentActionSchema> {}
export interface Incident extends z.infer<typeof IncidentSchema> {}
export interface AuditLog extends z.infer<typeof AuditLogSchema> {}
export interface CameraConfig extends z.infer<typeof CameraConfigSchema> {}
export interface StationConfig extends z.infer<typeof StationConfigSchema> {}
export interface User extends z.infer<typeof UserSchema> {}
