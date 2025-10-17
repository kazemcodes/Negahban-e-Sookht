# Verification Queue - Quick Start Guide

## Overview
The verification queue allows station managers to review and correct low-confidence ANPR detections, improving system accuracy over time.

## Setup

### 1. Apply Database Migration
```bash
psql -U postgres -d fuelshield -f packages/shared/src/db/migrations/002_add_corrections_table.sql
```

### 2. Start the Service
```bash
cd packages/incident-service
npm install
npm run build
npm start
```

## API Usage

### Get Verification Queue
Retrieve low-confidence incidents that need review:

```bash
curl http://localhost:3003/api/v1/incidents/verification-queue?page=1&limit=20
```

**Filter by station**:
```bash
curl "http://localhost:3003/api/v1/incidents/verification-queue?stationId=550e8400-e29b-41d4-a716-446655440000"
```

**Response**:
```json
{
  "data": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "plateNumber": "ABC123",
      "normalizedPlate": "ABC123",
      "confidence": 0.65,
      "timestamp": "2024-01-15T10:30:00Z",
      "cameraId": "camera-1",
      "stationId": "550e8400-e29b-41d4-a716-446655440000",
      "vehicleImage": "https://s3.example.com/vehicles/img1.jpg",
      "plateImage": "https://s3.example.com/plates/img1.jpg",
      "status": "PENDING",
      "priority": "LOW"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "totalPages": 3
  }
}
```

### Verify an Incident

#### Correct the plate number:
```bash
curl -X PUT "http://localhost:3003/api/v1/incidents/123e4567-e89b-12d3-a456-426614174000/verify?timestamp=2024-01-15T10:30:00Z" \
  -H "Content-Type: application/json" \
  -d '{
    "correctedPlateNumber": "ABC124",
    "status": "VERIFIED",
    "notes": "OCR misread the last digit"
  }'
```

#### Mark as false positive:
```bash
curl -X PUT "http://localhost:3003/api/v1/incidents/123e4567-e89b-12d3-a456-426614174000/verify?timestamp=2024-01-15T10:30:00Z" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "FALSE_POSITIVE",
    "notes": "Not a valid plate detection"
  }'
```

#### Confirm as correct:
```bash
curl -X PUT "http://localhost:3003/api/v1/incidents/123e4567-e89b-12d3-a456-426614174000/verify?timestamp=2024-01-15T10:30:00Z" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "VERIFIED"
  }'
```

### Get False Positive Rate
Check camera accuracy:

```bash
curl http://localhost:3003/api/v1/incidents/camera/camera-1/false-positive-rate
```

**Custom time window (7 days)**:
```bash
curl "http://localhost:3003/api/v1/incidents/camera/camera-1/false-positive-rate?days=7"
```

**Response**:
```json
{
  "cameraId": "camera-1",
  "days": 30,
  "falsePositiveRate": 5.23
}
```

### Get Training Data
Export corrections for model retraining:

```bash
curl http://localhost:3003/api/v1/incidents/training-data
```

**Filter by camera**:
```bash
curl "http://localhost:3003/api/v1/incidents/training-data?cameraId=camera-1"
```

**Filter by date range**:
```bash
curl "http://localhost:3003/api/v1/incidents/training-data?startDate=2024-01-01T00:00:00Z&endDate=2024-01-31T23:59:59Z"
```

**Response**:
```json
{
  "count": 42,
  "data": [
    {
      "id": "uuid",
      "incidentId": "uuid",
      "originalPlateNumber": "ABC123",
      "correctedPlateNumber": "ABC124",
      "originalConfidence": 0.65,
      "cameraId": "camera-1",
      "stationId": "station-1",
      "correctedBy": "user-id",
      "correctedAt": "2024-01-15T10:35:00Z",
      "verificationStatus": "VERIFIED",
      "notes": "OCR misread last digit"
    }
  ]
}
```

## Workflow

### 1. Detection Phase
- ANPR engine processes camera feed
- Low-confidence detections (< threshold) marked as PENDING
- Automatically added to verification queue

### 2. Review Phase
- Station manager opens verification queue
- Reviews incidents ordered by confidence (lowest first)
- Examines vehicle image, plate image, and OCR text

### 3. Verification Phase
- Manager corrects plate number if needed
- Sets status:
  - **VERIFIED**: Correct detection (with or without correction)
  - **FALSE_POSITIVE**: Not a valid plate
  - **RESOLVED**: Reviewed and handled
- Adds notes for context

### 4. Learning Phase
- Correction stored in training data table
- False positive rate updated
- Data available for model retraining

## Integration with Web Dashboard

### Display Verification Queue
```typescript
// Fetch verification queue
const response = await fetch('/api/v1/incidents/verification-queue?page=1&limit=20');
const { data, pagination } = await response.json();

// Display incidents with images and OCR text
data.forEach(incident => {
  console.log(`Plate: ${incident.plateNumber}`);
  console.log(`Confidence: ${incident.confidence}`);
  console.log(`Vehicle: ${incident.vehicleImage}`);
  console.log(`Plate: ${incident.plateImage}`);
});
```

### Verify Incident
```typescript
async function verifyIncident(incidentId, timestamp, correctedPlate, status, notes) {
  const response = await fetch(
    `/api/v1/incidents/${incidentId}/verify?timestamp=${timestamp}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        correctedPlateNumber: correctedPlate,
        status: status,
        notes: notes
      })
    }
  );
  
  return await response.json();
}

// Example usage
await verifyIncident(
  '123e4567-e89b-12d3-a456-426614174000',
  '2024-01-15T10:30:00Z',
  'ABC124',
  'VERIFIED',
  'OCR misread last digit'
);
```

### Display Camera Accuracy
```typescript
async function getCameraAccuracy(cameraId) {
  const response = await fetch(
    `/api/v1/incidents/camera/${cameraId}/false-positive-rate`
  );
  const { falsePositiveRate } = await response.json();
  
  const accuracy = 100 - falsePositiveRate;
  console.log(`Camera ${cameraId} accuracy: ${accuracy.toFixed(2)}%`);
}
```

## Best Practices

### 1. Regular Review
- Review verification queue daily
- Prioritize low-confidence detections
- Focus on cameras with high false positive rates

### 2. Consistent Corrections
- Use standardized plate formats
- Add detailed notes for unusual cases
- Document correction patterns

### 3. Monitor Accuracy
- Track false positive rates per camera
- Identify cameras needing recalibration
- Export training data regularly for model improvement

### 4. Performance
- Use pagination for large queues
- Filter by station for distributed teams
- Batch verify similar incidents

## Troubleshooting

### Queue is empty
- Check ANPR threshold configuration
- Verify incidents are being created
- Ensure incidents have PENDING status

### Verification fails
- Verify timestamp format (ISO 8601)
- Check incident exists with given id and timestamp
- Ensure valid status value (VERIFIED, FALSE_POSITIVE, RESOLVED)

### False positive rate is 0
- Ensure incidents exist for the camera
- Check time window (default 30 days)
- Verify incidents have been verified

## Next Steps

1. **Integrate with Web Dashboard**: Display verification queue in UI
2. **Add Notifications**: Alert when queue exceeds threshold
3. **Automate Training**: Export corrections for model retraining
4. **Monitor Trends**: Track accuracy improvements over time

## Support

For issues or questions:
- Check logs: `docker logs incident-service`
- Review documentation: `TASK_6.3_COMPLETION.md`
- Test endpoints: `npm test`
