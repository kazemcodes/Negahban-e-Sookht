# Suspicion Score Calculation

## Overview

The suspicion score calculation is a core feature of FuelShield that identifies suspicious vehicle behavior patterns beyond simple blacklist matching. It combines multiple behavioral indicators to generate a risk score that helps detect potential smuggling operations proactively.

## Algorithm

The suspicion score is calculated using four weighted factors:

```
suspicionScore = (
  blacklistMatch * w1 +
  visitFrequency * w2 +
  timeOfDayAnomaly * w3 +
  pumpHoppingPattern * w4
)
```

### Factors

#### 1. Blacklist Match (0.0 or 1.0)
- **1.0**: Plate is on the blacklist
- **0.0**: Plate is not on the blacklist

#### 2. Visit Frequency (0.0 to 1.0)
Measures how often a vehicle visits the station within a time window (default: 24 hours).

- **Calculation**: `visitCount / threshold`
- **Threshold**: 5 visits
- **Normalization**: Capped at 1.0 (5+ visits = 1.0)

Example:
- 0 visits = 0.0
- 2 visits = 0.4
- 5+ visits = 1.0

#### 3. Time of Day Anomaly (0.0 to 1.0)
Detects visits during unusual hours when smuggling is more likely.

- **Normal hours (6 AM - 10 PM)**: 0.0
- **Late night (10 PM - 2 AM)**: 0.7
- **Early morning (2 AM - 6 AM)**: 1.0

#### 4. Pump Hopping Pattern (0.0 to 1.0)
Detects vehicles that visit multiple pumps in a short time window (default: 2 hours), which is a common smuggling pattern.

- **1 pump**: 0.0
- **2 pumps**: 0.5
- **3+ pumps**: 1.0

## Configuration

All weights and thresholds are configurable per station through the `StationConfig`:

```typescript
{
  suspicionWeights: {
    blacklistMatch: 1.0,      // Weight for blacklist matches
    visitFrequency: 0.3,      // Weight for visit frequency
    timeOfDayAnomaly: 0.2,    // Weight for time anomalies
    pumpHoppingPattern: 0.5   // Weight for pump hopping
  },
  suspicionThreshold: 0.6     // Threshold for MEDIUM priority alerts
}
```

## Priority Assignment

The system assigns alert priorities based on the suspicion score:

- **HIGH**: Blacklist match (regardless of score)
- **MEDIUM**: Score >= suspicionThreshold (and not blacklisted)
- **LOW**: Score < suspicionThreshold (and not blacklisted)

## API Endpoints

### Calculate Suspicion Score

```http
POST /api/v1/incidents/calculate-suspicion
Content-Type: application/json

{
  "normalizedPlate": "ABC123",
  "stationId": "uuid",
  "cameraId": "camera-1",
  "pumpId": "pump-1",
  "timestamp": "2024-01-15T14:30:00Z",
  "blacklistMatch": false,
  "config": {
    "suspicionWeights": {
      "blacklistMatch": 1.0,
      "visitFrequency": 0.3,
      "timeOfDayAnomaly": 0.2,
      "pumpHoppingPattern": 0.5
    },
    "suspicionThreshold": 0.6
  }
}
```

Response:
```json
{
  "score": 0.75,
  "priority": "MEDIUM",
  "factors": {
    "blacklistMatch": 0.0,
    "visitFrequency": 0.8,
    "timeOfDayAnomaly": 0.7,
    "pumpHoppingPattern": 1.0
  }
}
```

### Get Repeat Visits

Track repeat visits for a specific plate at a station:

```http
GET /api/v1/incidents/repeat-visits/:plateNumber?stationId=uuid&hoursWindow=24
```

Response:
```json
{
  "plateNumber": "ABC123",
  "stationId": "uuid",
  "hoursWindow": 24,
  "visitCount": 3,
  "visits": [
    {
      "timestamp": "2024-01-15T14:30:00Z",
      "cameraId": "camera-1",
      "pumpId": "pump-1"
    },
    {
      "timestamp": "2024-01-15T10:15:00Z",
      "cameraId": "camera-2",
      "pumpId": "pump-2"
    },
    {
      "timestamp": "2024-01-15T06:00:00Z",
      "cameraId": "camera-1",
      "pumpId": "pump-1"
    }
  ]
}
```

## Usage Example

The suspicion calculator is automatically used during incident creation. For manual calculation:

```typescript
import { SuspicionCalculator } from '@fuelshield/incident-service';

const calculator = new SuspicionCalculator(repository);

const result = await calculator.calculateScore(
  'ABC123',           // normalizedPlate
  'station-uuid',     // stationId
  'camera-1',         // cameraId
  'pump-1',           // pumpId
  '2024-01-15T14:30:00Z', // timestamp
  false,              // blacklistMatch
  stationConfig       // StationConfig object
);

console.log(`Score: ${result.score}`);
console.log(`Priority: ${result.priority}`);
console.log(`Factors:`, result.factors);
```

## Requirements Satisfied

- ✅ **Req 5.1**: Detects pump hopping (same plate at different pumps)
- ✅ **Req 5.2**: Calculates suspicion score using multiple factors
- ✅ **Req 5.3**: Generates MEDIUM priority alerts when threshold exceeded
- ✅ **Req 5.4**: Tracks repeat visits with timestamps and camera IDs
- ✅ **Req 9.3**: Configurable weights per station

## Performance Considerations

- Visit history queries are optimized with database indexes on `normalized_plate`, `station_id`, and `timestamp`
- Time window queries use PostgreSQL interval syntax for efficiency
- Results can be cached for frequently checked plates
- Calculation is fast enough for real-time processing (< 100ms typical)
