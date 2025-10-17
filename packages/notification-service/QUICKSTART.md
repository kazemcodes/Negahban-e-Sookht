# Notification Service - Quick Start Guide

## Overview

The Notification Service handles multi-channel alert delivery with priority-based routing, supporting Push, SMS, and Email notifications in English and Farsi.

## Quick Setup

### 1. Install Dependencies

```bash
cd packages/notification-service
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your credentials. For development, you can leave providers unconfigured - the service will run in simulation mode.

**Minimum Configuration:**
```env
PORT=3004
REDIS_URL=redis://localhost:6379
```

### 3. Start Redis (Required)

```bash
# Using Docker
docker run -d -p 6379:6379 redis:alpine

# Or use existing Redis from docker-compose
```

### 4. Run the Service

```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

The service will start on port 3004 (or your configured PORT).

## Testing the Service

### 1. Health Check

```bash
curl http://localhost:3004/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "notification-service"
}
```

### 2. Get Available Templates

```bash
curl http://localhost:3004/api/v1/notifications/templates
```

### 3. Send a Test Alert

```bash
curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-123",
    "plateNumber": "ABC123",
    "stationName": "Test Station",
    "stationId": "station-123",
    "incidentId": "incident-123",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-123",
    "priority": "HIGH",
    "language": "en"
  }'
```

Expected response:
```json
{
  "success": true,
  "deliveryId": "uuid",
  "status": "DELIVERED",
  "results": [
    {
      "success": true,
      "channel": "PUSH",
      "recipientId": "test-user-123",
      "messageId": "sim-push-...",
      "timestamp": "2024-01-01T00:00:00.000Z"
    },
    {
      "success": true,
      "channel": "SMS",
      "recipientId": "test-user-123",
      "messageId": "sim-sms-...",
      "timestamp": "2024-01-01T00:00:00.000Z"
    },
    {
      "success": true,
      "channel": "EMAIL",
      "recipientId": "test-user-123",
      "messageId": "sim-email-...",
      "timestamp": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

### 4. Check Delivery Record

```bash
curl http://localhost:3004/api/v1/notifications/delivery/{deliveryId}
```

### 5. Get Statistics

```bash
curl http://localhost:3004/api/v1/notifications/statistics
```

## Priority Routing Examples

### HIGH Priority (Push + SMS + Email)
Used for blacklist matches and critical alerts.

```bash
curl -X POST http://localhost:3004/api/v1/notifications/blacklist-match \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "user-123",
    "plateNumber": "XYZ789",
    "stationName": "Station Alpha",
    "stationId": "station-456",
    "incidentId": "incident-789",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-789",
    "reason": "Suspected smuggling",
    "language": "en"
  }'
```

### MEDIUM Priority (Push + Email)
Used for suspicious behavior alerts.

```bash
curl -X POST http://localhost:3004/api/v1/notifications/suspicious-behavior \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "user-123",
    "plateNumber": "DEF456",
    "stationName": "Station Beta",
    "stationId": "station-789",
    "incidentId": "incident-456",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-456",
    "language": "en"
  }'
```

### LOW Priority (Push Only)
Used for verification queue items.

```bash
curl -X POST http://localhost:3004/api/v1/notifications/send \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "user-123",
    "templateId": "verification_required",
    "templateData": {
      "plateNumber": "GHI789",
      "stationName": "Station Gamma",
      "stationId": "station-999",
      "incidentId": "incident-999",
      "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-999",
      "confidence": 75
    },
    "priority": "LOW",
    "language": "en"
  }'
```

## Multi-Language Support

### English Notification
```bash
curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "user-123",
    "plateNumber": "ABC123",
    "stationName": "Main Station",
    "stationId": "station-123",
    "incidentId": "incident-123",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-123",
    "priority": "HIGH",
    "language": "en"
  }'
```

### Farsi Notification
```bash
curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "user-123",
    "plateNumber": "۱۲۳ الف",
    "stationName": "ایستگاه اصلی",
    "stationId": "station-123",
    "incidentId": "incident-123",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-123",
    "priority": "HIGH",
    "language": "fa"
  }'
```

## Configuring Real Providers

### Firebase (Push Notifications)

1. Download service account JSON from Firebase Console
2. Set environment variable:
```env
FIREBASE_SERVICE_ACCOUNT_PATH=/path/to/firebase-service-account.json
```

### Twilio (SMS)

1. Get credentials from Twilio Console
2. Set environment variables:
```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

### SendGrid (Email)

1. Create API key in SendGrid
2. Set environment variables:
```env
SENDGRID_API_KEY=SG.xxxxxxxxxxxxx
EMAIL_FROM=alerts@fuelshield.com
```

## Monitoring Delivery

### Check Recipient's Notification History
```bash
curl http://localhost:3004/api/v1/notifications/recipient/user-123?limit=10
```

### View Delivery Statistics
```bash
curl http://localhost:3004/api/v1/notifications/statistics
```

Response:
```json
{
  "total": 150,
  "delivered": 145,
  "failed": 2,
  "partial": 3,
  "pending": 0
}
```

## Retry Logic

Failed notifications are automatically retried with exponential backoff:
- 1st retry: after 1 second
- 2nd retry: after 2 seconds
- 3rd retry: after 4 seconds

Check retry queue in Redis:
```bash
redis-cli ZRANGE notification:retries 0 -1 WITHSCORES
```

## Integration with Other Services

### From Incident Service

When an incident is created:

```typescript
const response = await fetch('http://notification-service:3004/api/v1/notifications/alert', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    recipientId: stationManager.id,
    plateNumber: incident.plateNumber,
    stationName: station.name,
    stationId: station.id,
    incidentId: incident.id,
    incidentLink: `https://dashboard.fuelshield.com/incidents/${incident.id}`,
    priority: incident.priority,
    language: stationManager.preferences.language,
  }),
});
```

## Troubleshooting

### Service won't start
- Check Redis is running: `redis-cli ping`
- Verify port 3004 is available
- Check logs for credential errors

### Notifications not sending
- In development, check console logs for simulated notifications
- Verify provider credentials are correct
- Check delivery record for error details

### SMS not delivered within 10 seconds
- Check Twilio/SNS credentials
- Verify phone number format
- Check network connectivity

### Push notifications failing
- Verify Firebase credentials
- Check recipient has valid push token
- Ensure FCM/APNS are properly configured

## Next Steps

1. Configure real notification providers for production
2. Integrate with User Service to fetch recipient info
3. Set up monitoring and alerting for failed deliveries
4. Configure notification preferences per user
5. Add custom templates as needed

## Support

For issues or questions, check:
- Service logs: `docker logs notification-service`
- Redis queue: `redis-cli KEYS notification:*`
- Delivery records: GET `/api/v1/notifications/delivery/:id`
