# FuelShield Analytics Service

The Analytics Service provides statistical reporting, timeline views, and map visualizations for the FuelShield system.

## Features

- **Statistical Reports**: Generate daily, weekly, and monthly reports with detection counts, pump blocks, and top flagged plates
- **Timeline View**: Query incidents with filtering by date, plate, camera, and station
- **Map View**: Geospatial clustering of incidents by station location
- **Export Functionality**: Export reports and timelines to CSV and PDF formats
- **Camera Statistics**: Track false positive rates and performance metrics per camera

## API Endpoints

### Reports

#### Generate Report
```
POST /api/v1/analytics/reports
```

Request body:
```json
{
  "startDate": "2024-01-01T00:00:00Z",
  "endDate": "2024-01-31T23:59:59Z",
  "stationIds": ["uuid1", "uuid2"],
  "reportType": "DAILY",
  "format": "JSON"
}
```

Response:
```json
{
  "period": {
    "startDate": "2024-01-01T00:00:00Z",
    "endDate": "2024-01-31T23:59:59Z"
  },
  "statistics": {
    "totalDetections": 1500,
    "blacklistMatches": 45,
    "pumpBlocks": 38,
    "manualIncidents": 12,
    "falsePositives": 23
  },
  "topFlaggedPlates": [
    { "plateNumber": "ABC123", "count": 15 },
    { "plateNumber": "XYZ789", "count": 12 }
  ],
  "stationBreakdown": [
    {
      "stationId": "uuid1",
      "stationName": "Station A",
      "detections": 800,
      "blocks": 20
    }
  ],
  "aggregation": [
    { "date": "2024-01-01", "detections": 50, "blocks": 2 }
  ]
}
```

#### Export Report
```
POST /api/v1/analytics/reports/export
```

Same request body as generate report. Set `format` to `CSV` or `PDF`.

### Timeline

#### Get Timeline
```
GET /api/v1/analytics/timeline?startDate=2024-01-01T00:00:00Z&endDate=2024-01-31T23:59:59Z&page=1&limit=50
```

Query parameters:
- `startDate` (optional): Start date filter
- `endDate` (optional): End date filter
- `plateNumber` (optional): Filter by plate number
- `cameraId` (optional): Filter by camera
- `stationId` (optional): Filter by station
- `page` (default: 1): Page number
- `limit` (default: 50): Items per page

Response:
```json
{
  "data": [
    {
      "id": "uuid",
      "plateNumber": "ABC123",
      "timestamp": "2024-01-15T10:30:00Z",
      "stationName": "Station A",
      "cameraName": "Camera 1",
      "priority": "HIGH",
      "status": "VERIFIED",
      "blacklistMatch": true
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 150,
    "totalPages": 3
  }
}
```

#### Export Timeline
```
GET /api/v1/analytics/timeline/export?startDate=2024-01-01T00:00:00Z&endDate=2024-01-31T23:59:59Z
```

Returns CSV file download.

### Map View

#### Get Map Clusters
```
GET /api/v1/analytics/map?startDate=2024-01-01T00:00:00Z&endDate=2024-01-31T23:59:59Z
```

Query parameters:
- `startDate` (optional): Start date filter
- `endDate` (optional): End date filter
- `bounds` (optional): JSON object with `north`, `south`, `east`, `west` coordinates

Response:
```json
{
  "clusters": [
    {
      "stationId": "uuid1",
      "stationName": "Station A",
      "latitude": 35.6892,
      "longitude": 51.3890,
      "incidentCount": 150
    }
  ]
}
```

### Camera Statistics

#### Get Camera Stats
```
GET /api/v1/analytics/camera-stats/:cameraId?days=30
```

Response:
```json
{
  "cameraId": "uuid",
  "cameraName": "Camera 1",
  "totalDetections": 500,
  "falsePositives": 25,
  "falsePositiveRate": 5.0,
  "averageConfidence": 0.92
}
```

## Setup

1. Copy `.env.example` to `.env` and configure:
```bash
cp .env.example .env
```

2. Install dependencies:
```bash
npm install
```

3. Build the service:
```bash
npm run build
```

4. Run in development mode:
```bash
npm run dev
```

5. Run in production:
```bash
npm start
```

## Environment Variables

- `PORT`: Service port (default: 3004)
- `DATABASE_URL`: PostgreSQL connection string
- `DB_POOL_MAX`: Maximum database connections (default: 20)
- `DB_IDLE_TIMEOUT`: Idle connection timeout in ms (default: 30000)
- `DB_CONNECTION_TIMEOUT`: Connection timeout in ms (default: 10000)

## Requirements

This service implements requirements:
- **7.1**: Statistical report generation with daily/weekly/monthly aggregation
- **7.2**: Incident timeline and map views with filtering
- **7.3**: CSV and PDF export functionality
- **7.4**: Report export in multiple formats

## Architecture

The service uses:
- **Express**: Web framework
- **PostgreSQL + TimescaleDB**: Time-series data storage
- **Zod**: Request validation
- **Repository Pattern**: Data access layer

## Performance

- Reports are generated using optimized SQL queries with proper indexing
- Timeline queries support pagination to handle large datasets
- Map clustering aggregates incidents at the station level for performance
- Export operations are limited to prevent memory issues

## Testing

Run tests:
```bash
npm test
```

## Docker

Build Docker image:
```bash
docker build -t fuelshield-analytics-service .
```

Run container:
```bash
docker run -p 3004:3004 --env-file .env fuelshield-analytics-service
```
