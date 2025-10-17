// API Contract Types for FuelShield
import { z } from 'zod';
import { UserSchema } from './index';

// ============================================================================
// Common API Types
// ============================================================================

export const PaginationParamsSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(50),
});

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    data: z.array(dataSchema),
    pagination: z.object({
      page: z.number().int().positive(),
      limit: z.number().int().positive(),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
    }),
  });

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.any()).optional(),
  }),
});

// ============================================================================
// Blacklist Service API
// ============================================================================

export const CreateBlacklistEntryRequestSchema = z.object({
  plateNumber: z.string().min(1),
  reason: z.string().min(1),
  evidenceImages: z.array(z.string().url()).optional(),
  expiresAt: z.string().datetime().optional(),
  metadata: z.object({
    originalPlate: z.string().optional(),
    region: z.string().optional(),
    notes: z.string().optional(),
  }).optional(),
});

export const UpdateBlacklistEntryRequestSchema = z.object({
  reason: z.string().min(1).optional(),
  evidenceImages: z.array(z.string().url()).optional(),
  expiresAt: z.string().datetime().optional(),
  status: z.enum(['ACTIVE', 'EXPIRED', 'REMOVED']).optional(),
  metadata: z.object({
    originalPlate: z.string().optional(),
    region: z.string().optional(),
    notes: z.string().optional(),
  }).optional(),
});

export const GetBlacklistQuerySchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(50),
  status: z.enum(['ACTIVE', 'EXPIRED', 'REMOVED']).optional(),
  search: z.string().optional(),
});

export const SearchBlacklistRequestSchema = z.object({
  plateNumber: z.string().min(1),
  fuzzyMatch: z.boolean().default(true),
  threshold: z.number().int().min(0).max(3).default(1),
});

export const BulkImportBlacklistRequestSchema = z.object({
  entries: z.array(
    z.object({
      plateNumber: z.string().min(1),
      reason: z.string().min(1),
      expiresAt: z.string().datetime().optional(),
      metadata: z.object({
        originalPlate: z.string().optional(),
        region: z.string().optional(),
        notes: z.string().optional(),
      }).optional(),
    })
  ),
});

export const BulkImportBlacklistResponseSchema = z.object({
  success: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  errors: z.array(
    z.object({
      row: z.number().int().positive(),
      plateNumber: z.string(),
      error: z.string(),
    })
  ),
});

// ============================================================================
// Incident Service API
// ============================================================================

export const CreateIncidentRequestSchema = z.object({
  type: z.enum(['AUTOMATIC', 'MANUAL']),
  plateNumber: z.string().min(1),
  normalizedPlate: z.string().min(1),
  confidence: z.number().min(0).max(1),
  timestamp: z.string().datetime(),
  cameraId: z.string().min(1),
  stationId: z.string().uuid(),
  pumpId: z.string().optional(),
  vehicleImage: z.string(),
  plateImage: z.string(),
  blacklistMatch: z.boolean(),
  suspicionScore: z.number().min(0),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  metadata: z.object({
    vehicleBbox: z.object({
      x: z.number(),
      y: z.number(),
      width: z.number().positive(),
      height: z.number().positive(),
    }).optional(),
    plateBbox: z.object({
      x: z.number(),
      y: z.number(),
      width: z.number().positive(),
      height: z.number().positive(),
    }).optional(),
    notes: z.string().optional(),
  }).optional(),
});

export const CreateManualIncidentRequestSchema = z.object({
  plateNumber: z.string().min(1),
  stationId: z.string().uuid(),
  pumpId: z.string().optional(),
  images: z.array(z.string()),
  notes: z.string().optional(),
  addToBlacklist: z.boolean().default(false),
  blacklistReason: z.string().optional(),
});

export const GetIncidentsQuerySchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(50),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  plateNumber: z.string().optional(),
  cameraId: z.string().optional(),
  stationId: z.string().uuid().optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  status: z.enum(['PENDING', 'VERIFIED', 'FALSE_POSITIVE', 'RESOLVED']).optional(),
});

export const VerifyIncidentRequestSchema = z.object({
  correctedPlateNumber: z.string().min(1).optional(),
  status: z.enum(['VERIFIED', 'FALSE_POSITIVE', 'RESOLVED']),
  notes: z.string().optional(),
});

export const GetVerificationQueueQuerySchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(50),
  stationId: z.string().uuid().optional(),
});

// ============================================================================
// Analytics Service API
// ============================================================================

export const GenerateReportRequestSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  stationIds: z.array(z.string().uuid()).optional(),
  reportType: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM']),
  format: z.enum(['JSON', 'CSV', 'PDF']).default('JSON'),
});

export const ReportDataSchema = z.object({
  period: z.object({
    startDate: z.string().datetime(),
    endDate: z.string().datetime(),
  }),
  statistics: z.object({
    totalDetections: z.number().int().nonnegative(),
    blacklistMatches: z.number().int().nonnegative(),
    pumpBlocks: z.number().int().nonnegative(),
    manualIncidents: z.number().int().nonnegative(),
    falsePositives: z.number().int().nonnegative(),
  }),
  topFlaggedPlates: z.array(
    z.object({
      plateNumber: z.string(),
      count: z.number().int().positive(),
    })
  ),
  stationBreakdown: z.array(
    z.object({
      stationId: z.string().uuid(),
      detections: z.number().int().nonnegative(),
      blocks: z.number().int().nonnegative(),
    })
  ),
});

export const GetTimelineQuerySchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  plateNumber: z.string().optional(),
  cameraId: z.string().optional(),
  stationId: z.string().uuid().optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(50),
});

export const GetMapViewQuerySchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  bounds: z.object({
    north: z.number(),
    south: z.number(),
    east: z.number(),
    west: z.number(),
  }).optional(),
});

export const MapViewResponseSchema = z.object({
  clusters: z.array(
    z.object({
      stationId: z.string().uuid(),
      latitude: z.number(),
      longitude: z.number(),
      incidentCount: z.number().int().nonnegative(),
    })
  ),
});

// ============================================================================
// User Service API
// ============================================================================

export const LoginRequestSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(8),
  twoFactorCode: z.string().length(6).optional(),
});

export const LoginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: UserSchema,
  requiresTwoFactor: z.boolean(),
});

export const RefreshTokenRequestSchema = z.object({
  refreshToken: z.string(),
});

export const CreateUserRequestSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
  role: z.enum(['ATTENDANT', 'MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT']),
  stationIds: z.array(z.string().uuid()),
  twoFactorEnabled: z.boolean().default(false),
});

export const UpdateUserRequestSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().optional(),
  stationIds: z.array(z.string().uuid()).optional(),
  twoFactorEnabled: z.boolean().optional(),
  preferences: z.object({
    language: z.enum(['en', 'fa']).optional(),
    alertChannels: z.object({
      HIGH: z.array(z.enum(['PUSH', 'SMS', 'EMAIL'])).optional(),
      MEDIUM: z.array(z.enum(['PUSH', 'EMAIL'])).optional(),
      LOW: z.array(z.enum(['PUSH'])).optional(),
    }).optional(),
  }).optional(),
});

// ============================================================================
// Station Configuration API
// ============================================================================

export const UpdateStationConfigRequestSchema = z.object({
  cameras: z.array(
    z.object({
      cameraId: z.string().uuid(),
      name: z.string().min(1),
      rtspUrl: z.string().url(),
      roi: z.object({
        x: z.number(),
        y: z.number(),
        width: z.number().positive(),
        height: z.number().positive(),
      }).optional(),
      frameRate: z.number().positive(),
      resolution: z.string().regex(/^\d+x\d+$/),
      enabled: z.boolean(),
    })
  ).optional(),
  anprThreshold: z.number().min(0).max(1).optional(),
  autoPumpBlock: z.boolean().optional(),
  suspicionWeights: z.object({
    blacklistMatch: z.number().min(0).optional(),
    visitFrequency: z.number().min(0).optional(),
    timeOfDayAnomaly: z.number().min(0).optional(),
    pumpHoppingPattern: z.number().min(0).optional(),
  }).optional(),
  suspicionThreshold: z.number().min(0).optional(),
  fuzzyMatchThreshold: z.number().int().min(0).optional(),
  notificationRecipients: z.object({
    HIGH: z.array(z.string().uuid()).optional(),
    MEDIUM: z.array(z.string().uuid()).optional(),
    LOW: z.array(z.string().uuid()).optional(),
  }).optional(),
  dataRetention: z.object({
    incidentMetadataDays: z.number().int().positive().optional(),
    rawImageDays: z.number().int().positive().optional(),
  }).optional(),
});

// ============================================================================
// Pump Control API
// ============================================================================

export const PumpControlCommandSchema = z.object({
  pumpId: z.string().min(1),
  action: z.enum(['BLOCK', 'UNBLOCK']),
  reason: z.string().min(1),
  plateNumber: z.string().min(1),
  timestamp: z.string().datetime(),
});

export const PumpControlResponseSchema = z.object({
  success: z.boolean(),
  pumpId: z.string(),
  message: z.string().optional(),
});

// ============================================================================
// Audit Log API
// ============================================================================

export const GetAuditLogsQuerySchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(50),
  userId: z.string().uuid().optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

// ============================================================================
// TypeScript Interfaces (inferred from Zod schemas)
// ============================================================================

export interface PaginationParams extends z.infer<typeof PaginationParamsSchema> {}
export interface ErrorResponse extends z.infer<typeof ErrorResponseSchema> {}

// Blacklist Service
export interface CreateBlacklistEntryRequest extends z.infer<typeof CreateBlacklistEntryRequestSchema> {}
export interface UpdateBlacklistEntryRequest extends z.infer<typeof UpdateBlacklistEntryRequestSchema> {}
export interface GetBlacklistQuery extends z.infer<typeof GetBlacklistQuerySchema> {}
export interface SearchBlacklistRequest extends z.infer<typeof SearchBlacklistRequestSchema> {}
export interface BulkImportBlacklistRequest extends z.infer<typeof BulkImportBlacklistRequestSchema> {}
export interface BulkImportBlacklistResponse extends z.infer<typeof BulkImportBlacklistResponseSchema> {}

// Incident Service
export interface CreateIncidentRequest extends z.infer<typeof CreateIncidentRequestSchema> {}
export interface CreateManualIncidentRequest extends z.infer<typeof CreateManualIncidentRequestSchema> {}
export interface GetIncidentsQuery extends z.infer<typeof GetIncidentsQuerySchema> {}
export interface VerifyIncidentRequest extends z.infer<typeof VerifyIncidentRequestSchema> {}
export interface GetVerificationQueueQuery extends z.infer<typeof GetVerificationQueueQuerySchema> {}

// Analytics Service
export interface GenerateReportRequest extends z.infer<typeof GenerateReportRequestSchema> {}
export interface ReportData extends z.infer<typeof ReportDataSchema> {}
export interface GetTimelineQuery extends z.infer<typeof GetTimelineQuerySchema> {}
export interface GetMapViewQuery extends z.infer<typeof GetMapViewQuerySchema> {}
export interface MapViewResponse extends z.infer<typeof MapViewResponseSchema> {}

// User Service
export interface LoginRequest extends z.infer<typeof LoginRequestSchema> {}
export interface LoginResponse extends z.infer<typeof LoginResponseSchema> {}
export interface RefreshTokenRequest extends z.infer<typeof RefreshTokenRequestSchema> {}
export interface CreateUserRequest extends z.infer<typeof CreateUserRequestSchema> {}
export interface UpdateUserRequest extends z.infer<typeof UpdateUserRequestSchema> {}

// Station Configuration
export interface UpdateStationConfigRequest extends z.infer<typeof UpdateStationConfigRequestSchema> {}

// Pump Control
export interface PumpControlCommand extends z.infer<typeof PumpControlCommandSchema> {}
export interface PumpControlResponse extends z.infer<typeof PumpControlResponseSchema> {}

// Audit Log
export interface GetAuditLogsQuery extends z.infer<typeof GetAuditLogsQuerySchema> {}
