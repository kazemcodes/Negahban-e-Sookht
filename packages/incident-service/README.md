# FuelShield Incident Service

The Incident Service manages detection events, manual incidents, verification queue, and suspicion score calculation for the FuelShield system.

## Features

- **Incident Storage**: Store and retrieve ANPR detection events
- **Manual Incidents**: Create incidents manually with image uploads
- **Verification Queue**: Queue low-confidence detections for manual review
- **Suspicion Score**: Calculate behavioral suspicion scores based on visit patterns
- **Incident Actions**: Track all actions taken on incidents (pump blocks, verifications, etc.)
- **False Positive Tracking**: Monitor false positive rates per camera

## API Endpoints

### Incident Management

#### Create Incident
```
POST /api/v1/incidents
```

Creates a new incident from an ANPR detection.

**Request Body:**
```json
{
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
  "metadata": {
    "vehicleBbox": { "x": 100, "y": 200, "width": 300, "height": 400 },
    "plateBbox": { "x": 150, "y": 250, "width": 100, "height": 50 }
  }
}
```

#### Get Incidents
```
GET /api/v1/incidents?page=1&limit=50&startDate=2024-01-01T00:00:00Z&endDate=2024-01-31T23:59:59Z&plateNumber=ABC&stationId=uuid&priority=HIGH&status=PENDING
```

Retrieves paginated incidents with optional filters.

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50, max: 100)
- `startDate` (optional): Filter by start date (ISO 8601)
- `endDate` (optional): Filter by end date (ISO 8601)
- `plateNumber` (optional): Filter by plate number (partial match)
- `cameraId` (optional): Filter by camera ID
- `stationId` (optional): Filter by station ID
- `priority` (optional): Filter by priority (HIGH, MEDIUM, LOW)
- `status` (optional): Filter by status (PENDING, VERIFIED, FALSE_POSITIVE, RESOLVED)

#### Get Single Incident
```
GET /api/v1/incidents/:id?timestamp=2024-01-15T10:30:00Z
```

Retrieves a single incident by ID and timestamp.

### Verification Queue

#### Get Verification Queue
```
GET /api/v1/incidents/verification-queue?page=1&limit=50&stationId=uuid
```

Retrieves incidents pending verification (low confidence detections).

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50, max: 100)
- `stationId` (optional): Filter by station ID

#### Verify Incident
```
PUT /api/v1/incidents/:id/verify?timestamp=2024-01-15T10:30:00Z
```

Verifies an incident and optionally corrects the plate number.

**Request Body:**
```json
{
  "correctedPlateNumber": "12ABC346",
  "status": "VERIFIED",
  "notes": "Corrected OCR error"
}
```

### Manual Incidents

#### Create Manual Incident
```
POST /api/v1/incidents/manual
```

Creates a manual incident with image uploads.

**Request Body:**
```json
{
  "plateNumber": "12ABC345",
  "stationId": "station-uuid",
  "pumpId": "pump-1",
  "images": [
    "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
    "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  ],
  "notes": "Suspicious behavior observed",
  "addToBlacklist": true,
  "blacklistReason": "Suspected smuggling"
}
```

## Suspicion Score Calculation

The suspicion score is calculated using four weighted factors:

1. **Blacklist Match** (0 or 1): Whether the plate is on the blacklist
2. **Visit Frequency** (0 to 1): Number of visits in the last 24 hours
3. **Time of Day Anomaly** (0 to 1): Unusual hours (late night/early morning)
4. **Pump Hopping** (0 to 1): Multiple pumps visited in short time

**Formula:**
```
score = (blacklistMatch × w1) + (visitFrequency × w2) + (timeOfDayAnomaly × w3) + (pumpHopping × w4)
```

Weights are configurable per station in the station configuration.

**Priority Assignment:**
- **HIGH**: Blacklist match
- **MEDIUM**: Score exceeds threshold (no blacklist match)
- **LOW**: Score below threshold

## Incident Actions

All actions taken on incidents are tracked:

- **PUMP_BLOCK**: Automatic pump block triggered
- **PUMP_OVERRIDE**: Manual override of pump block
- **ALERT_SENT**: Alert notification sent
- **BLACKLIST_ADD**: Plate added to blacklist from incident
- **VERIFICATION**: Incident verified or corrected

## Environment Variables

See `.env.example` for required configuration.

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build
npm run build

# Clean build artifacts
npm run clean
```

## Database Schema

The service uses the following tables:
- `incidents`: Main incident records (TimescaleDB hypertable)
- `incident_actions`: Actions taken on incidents
- `station_configs`: Station configuration including suspicion weights

## Integration

The Incident Service integrates with:
- **Blacklist Service**: Check blacklist matches, add plates from manual incidents
- **S3 Storage**: Store vehicle and plate images
- **Notification Service**: Send alerts for high-priority incidents
- **Analytics Service**: Provide data for reports and statistics

## Requirements

- PostgreSQL 14+ with TimescaleDB extension
- S3-compatible object storage (MinIO, AWS S3, etc.)
- Node.js 18+
