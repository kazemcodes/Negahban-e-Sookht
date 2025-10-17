# FuelShield System Design

## Overview

FuelShield is a distributed, real-time vehicle monitoring system designed to detect and prevent illegal petrol smuggling at fuel stations. The system combines edge computing for low-latency ANPR processing with cloud services for centralized management, analytics, and multi-station coordination.

### Key Design Principles

1. **Edge-First Processing**: ANPR processing occurs at the edge (station level) to minimize latency and reduce bandwidth requirements
2. **Offline Resilience**: Mobile apps and edge devices continue operating during network outages with automatic synchronization
3. **Immutable Audit Trail**: All critical actions are logged immutably for legal compliance and investigation support
4. **Privacy by Design**: Configurable data retention, encryption at rest/transit, and role-based access control
5. **Horizontal Scalability**: Microservices architecture supporting hundreds of stations and thousands of cameras

## Architecture

### System Topology

```
┌─────────────────────────────────────────────────────────────┐
│                        Cloud Layer                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   API        │  │  Analytics   │  │   Notification│      │
│  │   Gateway    │  │   Service    │  │   Service     │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Blacklist   │  │   Incident   │  │    User      │      │
│  │  Service     │  │   Service    │  │    Service   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────────────────────────────────────────┐      │
│  │         PostgreSQL + TimescaleDB                  │      │
│  │         Redis Cache + Message Queue               │      │
│  │         S3-compatible Object Storage              │      │
│  └──────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │   Internet/VPN    │
                    └─────────┬─────────┘
                              │
┌─────────────────────────────┴───────────────────────────────┐
│                      Station Edge Layer                      │
│  ┌──────────────────────────────────────────────────┐       │
│  │           Edge Processing Node                    │       │
│  │  ┌──────────────┐  ┌──────────────┐             │       │
│  │  │ ANPR Engine  │  │  Local Cache │             │       │
│  │  │ (YOLOv8 +    │  │  (SQLite +   │             │       │
│  │  │  PaddleOCR)  │  │   Files)     │             │       │
│  │  └──────────────┘  └──────────────┘             │       │
│  │  ┌──────────────┐  ┌──────────────┐             │       │
│  │  │ Sync Agent   │  │ Pump Control │             │       │
│  │  │              │  │ Interface    │             │       │
│  │  └──────────────┘  └──────────────┘             │       │
│  └──────────────────────────────────────────────────┘       │
│           │                    │                             │
│  ┌────────┴────────┐  ┌────────┴────────┐                  │
│  │  RTSP/ONVIF     │  │  Pump Controller│                  │
│  │  IP Cameras     │  │  API/Modbus     │                  │
│  └─────────────────┘  └─────────────────┘                  │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                      Client Layer                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Mobile App │  │  Web Dashboard│ │  Admin Portal│      │
│  │  (React      │  │  (React +     │  │  (React +    │      │
│  │   Native)    │  │   WebSocket)  │  │   Analytics) │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

### Design Rationale

**Edge Processing**: ANPR processing at the edge reduces cloud bandwidth costs, achieves sub-2-second latency (Req 12.3), and enables offline operation. The edge node caches blacklist data locally and syncs periodically.

**Microservices Architecture**: Separate services for blacklist management, incident handling, analytics, and notifications enable independent scaling and deployment (Req 12.1). Each service can scale horizontally based on load.

**Hybrid Storage**: PostgreSQL for structured data with TimescaleDB extension for time-series incident data, Redis for caching and pub/sub, and S3-compatible storage for images. This combination optimizes for different access patterns.

**WebSocket for Live Feeds**: Real-time camera feeds and alerts use WebSocket connections to support 10,000 concurrent clients (Req 12.4) with low latency.

## Components and Interfaces

### Edge Components

#### ANPR Engine

**Technology Stack**: YOLOv8 for vehicle/plate detection, PaddleOCR for text recognition, OpenCV for image processing

**Responsibilities**:
- Process RTSP/ONVIF camera streams (Req 3.1)
- Detect vehicles and extract license plates
- Normalize plate text (Persian/Arabic/Latin numerals) (Req 10.1)
- Output detection events with confidence scores (Req 3.3)
- Support configurable ROI per camera (Req 6.5)

**Interface**:
```typescript
interface ANPRDetection {
  plateText: string;              // Original OCR output
  normalizedPlate: string;        // Canonical format (Req 10.1)
  confidence: number;             // 0.0 to 1.0
  timestamp: string;              // ISO 8601
  cameraId: string;
  vehicleBbox: BoundingBox;
  plateBbox: BoundingBox;
  vehicleImage: string;           // Base64 or file path
  plateImage: string;             // Cropped plate image
}

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
```

**Performance Targets**:
- Edge latency: < 1.5 seconds (Req 12.3)
- Precision: 95%, Recall: 90% in daylight (Req 3.2)
- Support 4-8 cameras per edge device

#### Local Cache & Sync Agent

**Responsibilities**:
- Cache blacklist database locally (SQLite)
- Queue detections and alerts during network outages (Req 1.5, 11.5)
- Sync bidirectionally with cloud services
- Implement exponential backoff for failed syncs

**Sync Strategy**:
- Blacklist: Full sync every 5 minutes, incremental updates via WebSocket
- Detections: Upload immediately when online, queue when offline
- Configuration: Pull on startup and when notified of changes

#### Pump Control Interface

**Responsibilities**:
- Send block/unblock commands to pump controllers (Req 4.1)
- Support multiple protocols: REST API, Modbus TCP, proprietary APIs
- Implement timeout and retry logic
- Fall back to visual warnings if pump integration unavailable (Req 4.3)

**Interface**:
```typescript
interface PumpControlCommand {
  pumpId: string;
  action: 'BLOCK' | 'UNBLOCK';
  reason: string;
  plateNumber: string;
  timestamp: string;
}

interface PumpControlResponse {
  success: boolean;
  pumpId: string;
  message?: string;
}
```

### Cloud Services

#### API Gateway

**Technology**: Kong or AWS API Gateway

**Responsibilities**:
- Route requests to microservices
- Handle authentication (JWT tokens)
- Rate limiting and throttling
- TLS termination (Req 13.1)

#### Blacklist Service

**Responsibilities**:
- CRUD operations for blacklist entries (Req 2.1, 2.2)
- Bulk import/export CSV (Req 2.3, 2.4)
- Fuzzy matching using Levenshtein distance (Req 10.2)
- Audit logging for all modifications (Req 2.5, 8.1)
- Broadcast updates to edge devices via WebSocket

**API Endpoints**:
```
POST   /api/v1/blacklist
GET    /api/v1/blacklist?page=1&limit=50
PUT    /api/v1/blacklist/:id
DELETE /api/v1/blacklist/:id
POST   /api/v1/blacklist/bulk-import
GET    /api/v1/blacklist/export
POST   /api/v1/blacklist/search
```

**Fuzzy Matching Algorithm** (Req 10.2):
1. Normalize both plates (convert numerals, remove diacritics)
2. Calculate Levenshtein distance
3. If distance ≤ 1: Flag as MEDIUM priority for review
4. If distance = 0: Exact match, trigger HIGH priority alert

#### Incident Service

**Responsibilities**:
- Store detection events and manual incidents (Req 11)
- Calculate suspicion scores (Req 5.2)
- Manage verification queue for low-confidence detections (Req 15.1)
- Associate incidents with images and metadata (Req 8.3)
- Implement data retention policies (Req 7.5, 13.3)

**Suspicion Score Calculation** (Req 5.2):
```
suspicionScore = (
  blacklistMatch * w1 +
  visitFrequency * w2 +
  timeOfDayAnomaly * w3 +
  pumpHoppingPattern * w4
)

where:
- blacklistMatch: 1.0 if on blacklist, 0.0 otherwise
- visitFrequency: visits per day / threshold
- timeOfDayAnomaly: deviation from normal hours (0.0-1.0)
- pumpHoppingPattern: 1.0 if multiple pumps in time window
- w1, w2, w3, w4: configurable weights (Req 9.3)
```

**API Endpoints**:
```
POST   /api/v1/incidents
GET    /api/v1/incidents?startDate=&endDate=&plate=&camera=
GET    /api/v1/incidents/:id
PUT    /api/v1/incidents/:id/verify
GET    /api/v1/incidents/verification-queue
POST   /api/v1/incidents/manual
```

#### Analytics Service

**Responsibilities**:
- Generate statistical reports (Req 7.1)
- Provide timeline and map views (Req 7.2, 7.3)
- Export reports to CSV/PDF (Req 7.4)
- Track false positive rates per camera (Req 15.5)
- Aggregate metrics across stations for regional admins

**Report Types**:
- Daily/Weekly/Monthly summaries
- Top flagged plates
- Detection count trends
- Pump block statistics
- Camera performance metrics

#### Notification Service

**Responsibilities**:
- Send push notifications via FCM/APNS (Req 1.2)
- Send SMS via Twilio/AWS SNS (Req 14.3)
- Send emails via SendGrid/AWS SES
- Implement priority-based routing (Req 14.1, 14.2)
- Track delivery status and retry failures

**Alert Priority Routing** (Req 14):
- HIGH: Push + SMS + Email (blacklist match)
- MEDIUM: Push + Email (behavior-based suspicion)
- LOW: Push only (verification queue items)

#### User Service

**Responsibilities**:
- User authentication and authorization
- Role-based access control (Req 8.4)
- Two-factor authentication for elevated roles (Req 13.2)
- Session management
- User preferences and notification settings (Req 14.5)

**Roles**:
- Station Attendant: View alerts, create manual incidents, override pump blocks
- Station Manager: All attendant permissions + blacklist management, configuration, reports
- Regional Admin: Multi-station access, analytics, elevated permissions
- Law Enforcement: Read-only access to incidents and audit logs

### Client Applications

#### Mobile App (React Native)

**Target Users**: Station Attendants, Station Managers

**Key Features**:
- Real-time alert notifications with images (Req 1.2, 1.3)
- Manual incident creation with camera integration (Req 11)
- Pump block override with reason entry (Req 4.4)
- Offline support with local SQLite cache (Req 1.5, 11.5)
- Blacklist quick-add from alerts (Req 5.5, 11.4)

**Offline Strategy**:
- Cache recent alerts and blacklist locally
- Queue manual incidents and actions
- Sync when connectivity restored
- Display sync status indicator

#### Web Dashboard (React + TypeScript)

**Target Users**: Station Managers, Regional Admins

**Key Features**:
- Live camera feeds with detection overlays (Req 6.1, 6.2)
- Support up to 16 simultaneous streams (Req 6.4)
- Blacklist management interface (Req 2)
- Verification queue for low-confidence detections (Req 15.2, 15.3)
- Configuration panel for thresholds and settings (Req 9)
- Incident timeline and map views (Req 7.2, 7.3)
- Report generation and export (Req 7.4)

**WebSocket Integration**:
- Subscribe to camera feeds per station
- Receive real-time detection overlays
- Get instant alert notifications
- Automatic reconnection with exponential backoff

## Data Models

### Blacklist Entry

```typescript
interface BlacklistEntry {
  id: string;
  plateNumber: string;           // Normalized format
  reason: string;
  evidenceImages: string[];      // S3 URLs
  addedBy: string;               // User ID
  addedAt: string;               // ISO 8601
  expiresAt?: string;            // Optional expiry
  status: 'ACTIVE' | 'EXPIRED' | 'REMOVED';
  metadata: {
    originalPlate?: string;      // If different from normalized
    region?: string;
    notes?: string;
  };
}
```

### Incident

```typescript
interface Incident {
  id: string;
  type: 'AUTOMATIC' | 'MANUAL';
  plateNumber: string;
  normalizedPlate: string;
  confidence: number;
  timestamp: string;
  cameraId: string;
  stationId: string;
  pumpId?: string;
  vehicleImage: string;          // S3 URL
  plateImage: string;            // S3 URL
  blacklistMatch: boolean;
  suspicionScore: number;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'PENDING' | 'VERIFIED' | 'FALSE_POSITIVE' | 'RESOLVED';
  actions: IncidentAction[];
  metadata: {
    vehicleBbox?: BoundingBox;
    plateBbox?: BoundingBox;
    notes?: string;
  };
}

interface IncidentAction {
  id: string;
  incidentId: string;
  type: 'PUMP_BLOCK' | 'PUMP_OVERRIDE' | 'ALERT_SENT' | 'BLACKLIST_ADD' | 'VERIFICATION';
  performedBy: string;           // User ID or 'SYSTEM'
  timestamp: string;
  reason?: string;
  metadata?: Record<string, any>;
}
```

### Audit Log

```typescript
interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userRole: string;
  action: string;                // e.g., 'BLACKLIST_ADD', 'PUMP_OVERRIDE'
  entityType: string;            // e.g., 'BlacklistEntry', 'Incident'
  entityId: string;
  changes?: Record<string, any>; // Before/after values
  reason?: string;
  ipAddress: string;
  immutable: true;               // Cannot be modified or deleted
}
```

### Station Configuration

```typescript
interface StationConfig {
  stationId: string;
  cameras: CameraConfig[];
  anprThreshold: number;         // Confidence threshold (Req 9.1)
  autoPumpBlock: boolean;        // Enable/disable auto-blocking (Req 9.2)
  suspicionWeights: {            // Weights for score calculation (Req 9.3)
    blacklistMatch: number;
    visitFrequency: number;
    timeOfDayAnomaly: number;
    pumpHoppingPattern: number;
  };
  suspicionThreshold: number;    // Threshold for MEDIUM alerts
  fuzzyMatchThreshold: number;   // Levenshtein distance threshold
  notificationRecipients: {      // Recipients per priority (Req 9.4)
    HIGH: string[];
    MEDIUM: string[];
    LOW: string[];
  };
  dataRetention: {
    incidentMetadataDays: number;  // Default 365 (Req 7.5)
    rawImageDays: number;          // Default 30 (Req 7.5)
  };
}

interface CameraConfig {
  cameraId: string;
  name: string;
  rtspUrl: string;
  roi?: BoundingBox;             // Region of interest (Req 6.5)
  frameRate: number;             // FPS for processing
  resolution: string;            // e.g., '1920x1080'
  enabled: boolean;
}
```

### User

```typescript
interface User {
  id: string;
  username: string;
  email: string;
  phone?: string;
  role: 'ATTENDANT' | 'MANAGER' | 'REGIONAL_ADMIN' | 'LAW_ENFORCEMENT';
  stationIds: string[];          // Stations user has access to
  twoFactorEnabled: boolean;     // Required for elevated roles (Req 13.2)
  preferences: {
    language: 'en' | 'fa';
    alertChannels: {
      HIGH: ('PUSH' | 'SMS' | 'EMAIL')[];
      MEDIUM: ('PUSH' | 'EMAIL')[];
      LOW: ('PUSH')[];
    };
  };
  createdAt: string;
  lastLoginAt: string;
}
```

## Error Handling

### Edge Device Failures

**Network Outage**:
- Continue ANPR processing locally
- Queue detections and alerts in SQLite
- Display offline indicator in mobile app
- Sync automatically when connectivity restored
- Maximum queue size: 10,000 events (then drop oldest)

**Camera Failure**:
- Log error and alert station manager
- Mark camera as offline in dashboard
- Continue processing other cameras
- Retry connection every 30 seconds

**ANPR Engine Crash**:
- Automatic restart via systemd/supervisor
- Log crash details for debugging
- Alert system administrator if crashes exceed threshold

### Cloud Service Failures

**Service Degradation**:
- Implement circuit breakers between services
- Fall back to cached data when services unavailable
- Return degraded responses rather than hard failures
- Health check endpoints for monitoring

**Database Failures**:
- PostgreSQL: Use read replicas for queries, automatic failover for writes
- Redis: Cluster mode with automatic failover
- S3: Retry with exponential backoff, use multi-region replication

**Message Queue Failures**:
- Persist messages to disk
- Retry delivery with exponential backoff
- Dead letter queue for failed messages after max retries

### Client Application Errors

**Mobile App**:
- Graceful degradation when offline
- User-friendly error messages in Farsi and English
- Automatic retry for failed operations
- Crash reporting via Sentry or similar

**Web Dashboard**:
- WebSocket reconnection with exponential backoff
- Fallback to polling if WebSocket unavailable
- Display connection status indicator
- Cache recent data for offline viewing

## Testing Strategy

### Unit Testing

**Coverage Targets**: 80% for business logic, 60% overall

**Key Areas**:
- Plate normalization and fuzzy matching algorithms
- Suspicion score calculation
- Data validation and sanitization
- Authentication and authorization logic

**Tools**: Jest for TypeScript/JavaScript, pytest for Python

### Integration Testing

**Focus Areas**:
- API endpoint contracts
- Database operations and transactions
- Message queue pub/sub
- External service integrations (SMS, email, pump controllers)

**Tools**: Supertest for API testing, Testcontainers for database/Redis

### End-to-End Testing

**Critical Flows**:
- Blacklist vehicle detection → Alert → Pump block
- Manual incident creation → Blacklist add
- Low-confidence detection → Verification queue → Correction
- Configuration change → Edge device sync

**Tools**: Playwright or Cypress for web, Detox for mobile

### Performance Testing

**Scenarios**:
- 1000 concurrent camera streams (Req 12.2)
- 10,000 concurrent WebSocket connections (Req 12.4)
- Blacklist search with 100,000+ entries
- Report generation with 1M+ incidents

**Tools**: k6 or Gatling for load testing

### ANPR Accuracy Testing

**Dataset**: Annotated images with ground truth plates

**Metrics**:
- Precision: 95% target (Req 3.2)
- Recall: 90% target (Req 3.2)
- Per-character accuracy
- Performance across lighting conditions, angles, and plate types

**Continuous Evaluation**: Track accuracy in production using verified corrections (Req 15.4)

## Security Considerations

### Authentication & Authorization

- JWT tokens with short expiration (15 minutes) and refresh tokens
- Two-factor authentication for Regional Admin and Law Enforcement roles (Req 13.2)
- Role-based access control enforced at API gateway and service level (Req 8.4)
- Session invalidation on password change or suspicious activity

### Data Protection

- TLS 1.3 for all network traffic (Req 13.1)
- AES-256 encryption for data at rest (Req 8.5)
- Encrypted database backups
- Secure key management using AWS KMS or HashiCorp Vault

### Privacy Compliance

- Configurable data retention policies (Req 7.5, 13.3)
- Automated deletion of expired data (Req 13.3)
- Mechanism for deleting false-positive records (Req 13.4)
- Privacy policy in Farsi and English (Req 13.5)
- Audit trail for all data access and modifications

### Network Security

- VPN or private network for edge-to-cloud communication
- Firewall rules restricting edge device access
- DDoS protection at API gateway
- Rate limiting per user and IP address

### Secure Development

- Dependency scanning for vulnerabilities
- Static code analysis (SonarQube, Semgrep)
- Secrets management (no hardcoded credentials)
- Regular security audits and penetration testing

## Deployment Architecture

### Edge Deployment

**Hardware Options**:
- NVIDIA Jetson Nano/Xavier (GPU acceleration for ANPR)
- Intel NUC with NPU (Neural Processing Unit)
- Standard PC with GPU (NVIDIA GTX 1650 or better)

**Software Stack**:
- Ubuntu 20.04 LTS or 22.04 LTS
- Docker for containerized services
- NVIDIA Container Runtime for GPU access
- Systemd for service management

**Installation**:
- Automated provisioning script
- Pre-configured Docker images
- Remote management and updates via cloud service

### Cloud Deployment

**Infrastructure**: Kubernetes on AWS EKS, Google GKE, or Azure AKS

**Services**:
- API Gateway: Kong or managed service
- Microservices: Containerized Node.js/Python services
- Database: Managed PostgreSQL (RDS, Cloud SQL)
- Cache: Managed Redis (ElastiCache, MemoryStore)
- Object Storage: S3 or compatible
- Message Queue: RabbitMQ or managed service (SQS, Pub/Sub)

**Scaling**:
- Horizontal Pod Autoscaler based on CPU/memory
- Cluster autoscaler for node provisioning
- Database read replicas for query scaling
- CDN for static assets and images

**Monitoring**:
- Prometheus + Grafana for metrics
- ELK stack or managed logging (CloudWatch, Stackdriver)
- Distributed tracing with Jaeger or Zipkin
- Uptime monitoring with PagerDuty or similar

## Performance Optimization

### Edge Optimization

- Model quantization (INT8) for faster inference
- Batch processing of frames when possible
- Frame skipping based on motion detection
- GPU memory management to prevent OOM

### Cloud Optimization

- Database indexing on frequently queried fields (plate number, timestamp, station ID)
- Redis caching for blacklist lookups (TTL: 5 minutes)
- Image compression before upload (JPEG quality 85%)
- Lazy loading and pagination for large datasets
- Connection pooling for database and external services

### Network Optimization

- WebSocket compression
- Image thumbnail generation for mobile apps
- CDN for static assets
- Multipart upload for large files

## Internationalization

- Support for Farsi (Persian) and English languages
- RTL (right-to-left) layout support in web and mobile apps
- Persian calendar support alongside Gregorian
- Localized date/time formatting
- Translation files for all UI strings
- Persian numeral display with Latin numeral storage

## Monitoring and Observability

### Key Metrics

**Edge Devices**:
- ANPR processing latency (target: < 1.5s)
- Detection accuracy (precision/recall)
- Camera uptime
- Sync queue depth
- CPU/GPU/memory utilization

**Cloud Services**:
- API response times (p50, p95, p99)
- Service uptime (target: 99.9%)
- Database query performance
- WebSocket connection count
- Alert delivery success rate

**Business Metrics**:
- Detections per day
- Blacklist matches per day
- Pump blocks per day
- False positive rate
- Average verification time

### Alerting

- Edge device offline > 5 minutes
- ANPR accuracy drops below 85%
- API error rate > 1%
- Database connection pool exhausted
- Disk space < 10% on edge devices
- Failed alert delivery > 5% in 15 minutes

## Future Enhancements

- Machine learning model retraining pipeline using verified corrections
- Vehicle make/model recognition for additional context
- Integration with national vehicle registration databases
- Predictive analytics for smuggling pattern detection
- Mobile edge computing for multi-station coordination
- Advanced video analytics (loitering detection, vehicle counting)
