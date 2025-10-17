# Incident Service Quick Start Guide

This guide will help you get the Incident Service up and running quickly.

## Prerequisites

1. PostgreSQL with TimescaleDB extension running
2. S3-compatible storage (MinIO or AWS S3) running
3. Blacklist Service running (optional, for manual incident blacklist integration)

## Setup Steps

### 1. Install Dependencies

```bash
cd packages/incident-service
npm install
```

### 2. Configure Environment

Copy the example environment file and update with your settings:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
PORT=3003
DATABASE_URL=postgresql://fuelshield:password@localhost:5432/fuelshield
S3_ENDPOINT=http://localhost:9000
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
BLACKLIST_SERVICE_URL=http://localhost:3001
```

### 3. Verify Database Schema

Ensure the database schema is up to date. The required tables are:
- `incidents` (TimescaleDB hypertable)
- `incident_actions`
- `station_configs`

These should have been created by the shared database setup.

### 4. Build the Service

```bash
npm run build
```

### 5. Start the Service

Development mode:
```bash
npm run dev
```

Production mode:
```bash
node dist/index.js
```

### 6. Verify Service is Running

```bash
curl http://localhost:3003/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "incident-service"
}
```

## Testing the API

### Create an Incident

```bash
curl -X POST http://localhost:3003/api/v1/incidents \
  -H "Content-Type: application/json" \
  -d '{
    "type": "AUTOMATIC",
    "plateNumber": "12ABC345",
    "normalizedPlate": "12ABC345",
    "confidence": 0.95,
    "timestamp": "2024-01-15T10:30:00Z",
    "cameraId": "cam-001",
    "stationId": "550e8400-e29b-41d4-a716-446655440000",
    "pumpId": "pump-1",
    "vehicleImage": "https://s3.example.com/vehicle.jpg",
    "plateImage": "https://s3.example.com/plate.jpg",
    "blacklistMatch": true,
    "suspicionScore": 0.85,
    "priority": "HIGH"
  }'
```

### Get Incidents

```bash
curl "http://localhost:3003/api/v1/incidents?page=1&limit=10"
```

### Get Verification Queue

```bash
curl "http://localhost:3003/api/v1/incidents/verification-queue?page=1&limit=10"
```

### Verify an Incident

```bash
curl -X PUT "http://localhost:3003/api/v1/incidents/{incident-id}/verify?timestamp=2024-01-15T10:30:00Z" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "VERIFIED",
    "notes": "Confirmed correct detection"
  }'
```

### Create Manual Incident

```bash
curl -X POST http://localhost:3003/api/v1/incidents/manual \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "12ABC345",
    "stationId": "550e8400-e29b-41d4-a716-446655440000",
    "pumpId": "pump-1",
    "images": ["data:image/jpeg;base64,/9j/4AAQSkZJRg..."],
    "notes": "Suspicious behavior observed",
    "addToBlacklist": false
  }'
```

## Common Issues

### Database Connection Error

**Error:** `Failed to start server: connection refused`

**Solution:** Ensure PostgreSQL is running and the DATABASE_URL is correct.

### S3 Storage Error

**Error:** `Failed to upload image`

**Solution:** Verify S3 endpoint, credentials, and bucket exist.

### Build Errors

**Error:** TypeScript compilation errors

**Solution:** Ensure all dependencies are installed and shared package is built:
```bash
cd ../shared
npm run build
cd ../incident-service
npm install
npm run build
```

## Integration with Other Services

### Blacklist Service Integration

The Incident Service can automatically add plates to the blacklist when creating manual incidents:

1. Set `BLACKLIST_SERVICE_URL` in `.env`
2. When creating a manual incident, set `addToBlacklist: true`
3. The service will call the Blacklist Service API

### Edge Device Integration

Edge devices should POST detections to:
```
POST /api/v1/incidents
```

With the detection data from the ANPR engine.

### Web Dashboard Integration

The web dashboard can:
- Query incidents: `GET /api/v1/incidents`
- View verification queue: `GET /api/v1/incidents/verification-queue`
- Verify incidents: `PUT /api/v1/incidents/:id/verify`

## Next Steps

1. Set up the Analytics Service to generate reports from incident data
2. Configure the Notification Service to send alerts for high-priority incidents
3. Implement authentication middleware for production use
4. Set up monitoring and logging

## Support

For issues or questions, refer to the main README.md or the FuelShield documentation.
