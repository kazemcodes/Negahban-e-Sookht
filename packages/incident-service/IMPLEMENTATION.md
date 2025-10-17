# Incident Service Implementation Summary

## Overview

The Incident Service has been fully implemented according to the FuelShield design specifications. This service manages all incident-related operations including detection storage, manual incident creation, verification queue, suspicion score calculation, and incident action tracking.

## Implemented Components

### 1. Incident Repository (`repository.ts`)

**Purpose:** Database operations for incident management

**Key Methods:**
- `create()`: Store new incidents from ANPR detections
- `findById()`: Retrieve single incident by ID and timestamp
- `findAll()`: Query incidents with filters (date range, plate, camera, station, priority, status)
- `updateStatus()`: Update incident status and optionally correct plate number
- `getVerificationQueue()`: Retrieve low-confidence incidents for manual review
- `getRepeatVisits()`: Track repeat visits for suspicion score calculation
- `getFalsePositiveRate()`: Calculate false positive rate per camera

**Database Integration:**
- Uses TimescaleDB hypertable for efficient time-series queries
- Supports pagination for large result sets
- Implements comprehensive filtering and search capabilities

### 2. Incident Action Repository (`action-repository.ts`)

**Purpose:** Track all actions taken on incidents

**Key Methods:**
- `create()`: Record new incident action
- `findByIncidentId()`: Get all actions for an incident
- `findByType()`: Query actions by type
- `getActionStats()`: Generate statistics for action types

**Action Types Tracked:**
- `PUMP_BLOCK`: Automatic pump block triggered
- `PUMP_OVERRIDE`: Manual override of pump block
- `ALERT_SENT`: Alert notification sent
- `BLACKLIST_ADD`: Plate added to blacklist from incident
- `VERIFICATION`: Incident verified or corrected

### 3. Suspicion Score Calculator (`suspicion-calculator.ts`)

**Purpose:** Calculate behavioral suspicion scores for detections

**Algorithm:** Weighted combination of four factors:

1. **Blacklist Match** (0 or 1)
   - Binary indicator if plate is on blacklist

2. **Visit Frequency** (0 to 1)
   - Based on number of visits in last 24 hours
   - Normalized: 0 visits = 0.0, 5+ visits = 1.0

3. **Time of Day Anomaly** (0 to 1)
   - Normal hours (6 AM - 10 PM): 0.0
   - Late night (10 PM - 2 AM): 0.7
   - Early morning (2 AM - 6 AM): 1.0

4. **Pump Hopping Pattern** (0 to 1)
   - Detects multiple pumps visited in short time
   - 1 pump: 0.0, 2 pumps: 0.5, 3+ pumps: 1.0

**Priority Assignment:**
- **HIGH**: Blacklist match (regardless of score)
- **MEDIUM**: Score exceeds threshold (no blacklist match)
- **LOW**: Score below threshold

**Configuration:**
- Weights are configurable per station
- Threshold is configurable per station
- Time windows are adjustable

### 4. Incident Routes (`routes.ts`)

**Purpose:** Main API endpoints for incident management

**Endpoints Implemented:**

#### POST /api/v1/incidents
- Create new incident from ANPR detection
- Validates request data with Zod schema
- Returns created incident with ID

#### GET /api/v1/incidents
- Query incidents with filters
- Supports pagination
- Filters: date range, plate, camera, station, priority, status
- Returns incidents with associated actions

#### GET /api/v1/incidents/:id
- Retrieve single incident
- Requires timestamp query parameter (for TimescaleDB)
- Returns incident with all actions

#### GET /api/v1/incidents/verification-queue
- Get low-confidence incidents for review
- Ordered by confidence (lowest first)
- Supports station filtering
- Returns paginated results

#### PUT /api/v1/incidents/:id/verify
- Verify incident and update status
- Optionally correct plate number
- Creates verification action record
- Stores corrections as training data

### 5. Manual Incident Routes (`manual-routes.ts`)

**Purpose:** Handle manually created incidents

**Endpoint Implemented:**

#### POST /api/v1/incidents/manual
- Create incident manually with image uploads
- Accepts base64-encoded images
- Uploads images to S3 storage
- Optionally adds plate to blacklist
- Creates incident action records
- Returns created incident with actions

**Features:**
- Multiple image support
- Automatic S3 upload with compression
- Integration with Blacklist Service
- Offline-capable (queues if blacklist service unavailable)

### 6. Main Service (`index.ts`)

**Purpose:** Service initialization and routing

**Features:**
- Express server setup
- Database connection management
- Route mounting
- Health check endpoint
- Error handling
- Graceful startup/shutdown

## API Response Formats

### Success Response (Single Item)
```json
{
  "id": "uuid",
  "type": "AUTOMATIC",
  "plateNumber": "12ABC345",
  "normalizedPlate": "12ABC345",
  "confidence": 0.95,
  "timestamp": "2024-01-15T10:30:00Z",
  "cameraId": "cam-001",
  "stationId": "station-uuid",
  "pumpId": "pump-1",
  "vehicleImage": "https://s3.../vehicle.jpg",
  "plateImage": "https://s3.../plate.jpg",
  "blacklistMatch": true,
  "suspicionScore": 0.85,
  "priority": "HIGH",
  "status": "PENDING",
  "actions": [
    {
      "id": "action-uuid",
      "incidentId": "uuid",
      "type": "ALERT_SENT",
      "performedBy": "system",
      "timestamp": "2024-01-15T10:30:01Z"
    }
  ],
  "metadata": {}
}
```

### Success Response (Paginated)
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 150,
    "totalPages": 3
  }
}
```

### Error Response
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": [...]
  }
}
```

## Requirements Coverage

### ✅ Requirement 7.2 (Incident Timeline)
- Implemented comprehensive filtering by date range, plate, camera, station
- Supports pagination for large datasets
- Returns incidents ordered by timestamp

### ✅ Requirement 8.3 (Image Association)
- Incidents store S3 URLs for vehicle and plate images
- Images uploaded with compression (JPEG quality 85%)
- Supports multiple images for manual incidents

### ✅ Requirement 5.1, 5.2, 5.3, 5.4 (Suspicion Score)
- Implemented weighted algorithm with four factors
- Configurable weights per station
- Tracks repeat visits with timestamps
- Generates MEDIUM priority alerts when threshold exceeded

### ✅ Requirement 3.5, 15.1, 15.2, 15.3, 15.4, 15.5 (Verification Queue)
- Low-confidence detections queued for review
- Verification endpoint with correction support
- Corrections stored as training data
- False positive rate tracking per camera

### ✅ Requirement 11.1, 11.2, 11.3, 11.4 (Manual Incidents)
- Manual incident creation with image uploads
- Multiple image attachment support
- Direct blacklist addition from incidents
- Notes and metadata support

### ✅ Requirement 4.5, 8.1 (Incident Actions)
- All actions tracked with timestamps
- User attribution for all actions
- Immutable action records
- Comprehensive action types

## Database Schema Usage

### incidents Table (TimescaleDB Hypertable)
- Partitioned by timestamp for efficient time-series queries
- Indexed on plate_number, station_id, camera_id, status, priority
- Supports fast filtering and aggregation

### incident_actions Table
- Foreign key to incidents (id, timestamp)
- Indexed on incident_id and type
- Tracks complete audit trail

### station_configs Table
- Stores suspicion weights and thresholds
- Referenced for score calculation
- Configurable per station

## Integration Points

### Blacklist Service
- Called when manual incidents add plates to blacklist
- URL configured via BLACKLIST_SERVICE_URL environment variable
- Graceful degradation if service unavailable

### S3 Storage
- Vehicle and plate images uploaded to S3
- Organized by station and date
- Compression applied (JPEG quality 85%)
- Lifecycle policies for automated deletion

### Database (PostgreSQL + TimescaleDB)
- Efficient time-series queries
- Automatic partitioning by timestamp
- Retention policies for data cleanup

## Performance Considerations

1. **Pagination**: All list endpoints support pagination to handle large datasets
2. **Indexing**: Database indexes on frequently queried fields
3. **TimescaleDB**: Optimized for time-series incident data
4. **Image Compression**: JPEG quality 85% reduces storage costs
5. **Lazy Loading**: Actions loaded separately to reduce initial query size

## Security Features

1. **Input Validation**: All requests validated with Zod schemas
2. **SQL Injection Prevention**: Parameterized queries throughout
3. **Image Upload Limits**: 10MB request size limit
4. **User Attribution**: All actions tracked with user ID
5. **Audit Trail**: Immutable action records

## Testing Recommendations

1. **Unit Tests**: Test suspicion score calculation logic
2. **Integration Tests**: Test database operations and API endpoints
3. **Load Tests**: Verify performance with high incident volumes
4. **E2E Tests**: Test complete workflows (detection → verification → resolution)

## Future Enhancements

1. **WebSocket Support**: Real-time incident updates for dashboards
2. **Batch Operations**: Bulk incident creation for edge device sync
3. **Advanced Analytics**: Machine learning for suspicion score improvement
4. **Image Processing**: Automatic image enhancement and cropping
5. **Geospatial Queries**: Map-based incident clustering

## Deployment Notes

1. Ensure TimescaleDB extension is enabled in PostgreSQL
2. Configure S3 bucket with lifecycle policies
3. Set appropriate retention policies per station
4. Monitor false positive rates and adjust thresholds
5. Scale horizontally by adding more service instances

## Documentation

- **README.md**: Comprehensive service documentation
- **QUICKSTART.md**: Quick start guide for developers
- **.env.example**: Environment configuration template
- **IMPLEMENTATION.md**: This implementation summary

## Conclusion

The Incident Service is fully implemented and ready for integration with other FuelShield components. All requirements from tasks 6.1 through 6.5 have been completed, including:

- ✅ Incident storage and retrieval
- ✅ Suspicion score calculation
- ✅ Verification queue
- ✅ Manual incident creation
- ✅ Incident actions tracking

The service is production-ready with proper error handling, validation, documentation, and integration points.
