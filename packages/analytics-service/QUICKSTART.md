# Analytics Service - Quick Start Guide

This guide will help you quickly set up and test the Analytics Service.

## Prerequisites

- PostgreSQL with TimescaleDB running
- Database schema initialized (from `packages/shared/src/db/schema.sql`)
- Some incident data in the database for testing

## Quick Setup

1. **Navigate to the analytics service directory:**
```bash
cd packages/analytics-service
```

2. **Create environment file:**
```bash
cp .env.example .env
```

Edit `.env` with your database credentials:
```
DATABASE_URL=postgresql://fuelshield:password@localhost:5432/fuelshield
PORT=3004
```

3. **Install dependencies (from root):**
```bash
cd ../..
npm install
```

4. **Build shared package:**
```bash
npm run build -w @fuelshield/shared
```

5. **Build analytics service:**
```bash
npm run build -w @fuelshield/analytics-service
```

6. **Start the service:**
```bash
npm run dev -w @fuelshield/analytics-service
```

The service should now be running on `http://localhost:3004`

## Testing the API

### 1. Health Check
```bash
curl http://localhost:3004/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "analytics-service"
}
```

### 2. Generate a Report

```bash
curl -X POST http://localhost:3004/api/v1/analytics/reports \
  -H "Content-Type: application/json" \
  -d '{
    "startDate": "2024-01-01T00:00:00Z",
    "endDate": "2024-12-31T23:59:59Z",
    "reportType": "MONTHLY",
    "format": "JSON"
  }'
```

Expected response:
```json
{
  "period": {
    "startDate": "2024-01-01T00:00:00Z",
    "endDate": "2024-12-31T23:59:59Z"
  },
  "statistics": {
    "totalDetections": 1500,
    "blacklistMatches": 45,
    "pumpBlocks": 38,
    "manualIncidents": 12,
    "falsePositives": 23
  },
  "topFlaggedPlates": [...],
  "stationBreakdown": [...],
  "aggregation": [...]
}
```

### 3. Get Timeline

```bash
curl "http://localhost:3004/api/v1/analytics/timeline?page=1&limit=10"
```

### 4. Export Report as CSV

```bash
curl -X POST http://localhost:3004/api/v1/analytics/reports/export \
  -H "Content-Type: application/json" \
  -d '{
    "startDate": "2024-01-01T00:00:00Z",
    "endDate": "2024-12-31T23:59:59Z",
    "reportType": "DAILY",
    "format": "CSV"
  }' \
  --output report.csv
```

### 5. Get Map View

```bash
curl "http://localhost:3004/api/v1/analytics/map?startDate=2024-01-01T00:00:00Z&endDate=2024-12-31T23:59:59Z"
```

### 6. Get Camera Statistics

```bash
curl "http://localhost:3004/api/v1/analytics/camera-stats/YOUR_CAMERA_ID?days=30"
```

## Common Issues

### Database Connection Error
- Verify PostgreSQL is running
- Check DATABASE_URL in .env
- Ensure database schema is initialized

### No Data in Reports
- Verify incidents exist in the database
- Check date range in request
- Ensure stationIds filter (if used) matches existing stations

### Port Already in Use
- Change PORT in .env to a different value
- Kill the process using port 3004: `lsof -ti:3004 | xargs kill`

## Integration with API Gateway

To integrate with the API Gateway, add the analytics service route:

```typescript
// In api-gateway/src/index.ts
app.use('/api/v1/analytics', createProxyMiddleware({
  target: 'http://localhost:3004',
  changeOrigin: true,
}));
```

## Next Steps

- Review the full API documentation in README.md
- Set up authentication middleware
- Configure CORS for web dashboard
- Add rate limiting
- Set up monitoring and logging

## Sample Data

To test with sample data, you can insert test incidents:

```sql
-- Insert a test station
INSERT INTO station_configs (station_id, name, location)
VALUES (
  '123e4567-e89b-12d3-a456-426614174000',
  'Test Station',
  '{"latitude": 35.6892, "longitude": 51.3890}'::jsonb
);

-- Insert test incidents
INSERT INTO incidents (
  type, plate_number, normalized_plate, confidence,
  timestamp, camera_id, station_id, vehicle_image, plate_image,
  blacklist_match, suspicion_score, priority, status
)
VALUES (
  'AUTOMATIC', 'ABC123', 'ABC123', 0.95,
  NOW(), '123e4567-e89b-12d3-a456-426614174001',
  '123e4567-e89b-12d3-a456-426614174000',
  'http://example.com/vehicle.jpg', 'http://example.com/plate.jpg',
  true, 0.8, 'HIGH', 'VERIFIED'
);
```

## Troubleshooting

Enable debug logging:
```bash
NODE_ENV=development npm run dev -w @fuelshield/analytics-service
```

Check database connectivity:
```bash
psql $DATABASE_URL -c "SELECT COUNT(*) FROM incidents;"
```

View service logs:
```bash
# Logs are printed to stdout
# Use pm2 or similar for production log management
```
