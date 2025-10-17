# Notification Service - Testing Guide

## Overview

This guide covers testing the Notification Service in both simulation mode (without external providers) and with real providers configured.

## Prerequisites

### Required
- Node.js 18+
- Redis running on localhost:6379 or configured via REDIS_URL

### Optional (for real provider testing)
- Firebase service account (for push notifications)
- Twilio account (for SMS)
- SendGrid account (for email)

## Setup for Testing

### 1. Install Dependencies

```bash
cd packages/notification-service
npm install
```

### 2. Start Redis

```bash
# Using Docker
docker run -d -p 6379:6379 redis:alpine

# Or if using docker-compose from project root
docker-compose up -d redis
```

### 3. Configure Environment

For simulation mode (no external providers needed):
```bash
cp .env.example .env
# Edit .env and set:
PORT=3004
REDIS_URL=redis://localhost:6379
```

### 4. Start the Service

```bash
npm run dev
```

You should see:
```
FuelShield Notification Service running on port 3004
Supported channels: Push (FCM/APNS), SMS (Twilio/SNS), Email (SendGrid/SES)
Priority routing: HIGH (Push+SMS+Email), MEDIUM (Push+Email), LOW (Push)
Push notification channel initialized
SMS channel initialized with Twilio
Email channel initialized with SendGrid
Notification router initialized with priority-based routing
Delivery tracker connected to Redis
```

## Test Cases

### Test 1: Health Check

```bash
curl http://localhost:3004/health
```

**Expected Response:**
```json
{
  "status": "healthy",
  "service": "notification-service"
}
```

### Test 2: Get Available Templates

```bash
curl http://localhost:3004/api/v1/notifications/templates
```

**Expected Response:**
```json
{
  "templates": [
    "alert_notification",
    "blacklist_match",
    "suspicious_behavior",
    "pump_blocked",
    "verification_required",
    "manual_incident"
  ]
}
```

### Test 3: Send HIGH Priority Alert (Push + SMS + Email)

```bash
curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-001",
    "plateNumber": "ABC123",
    "stationName": "Main Station",
    "stationId": "station-001",
    "incidentId": "incident-001",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-001",
    "priority": "HIGH",
    "language": "en"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "deliveryId": "uuid-here",
  "status": "DELIVERED",
  "results": [
    {
      "success": true,
      "channel": "PUSH",
      "recipientId": "test-user-001",
      "messageId": "sim-push-1234567890",
      "timestamp": "2024-01-01T00:00:00.000Z"
    },
    {
      "success": true,
      "channel": "SMS",
      "recipientId": "test-user-001",
      "messageId": "sim-sms-1234567890",
      "timestamp": "2024-01-01T00:00:00.000Z"
    },
    {
      "success": true,
      "channel": "EMAIL",
      "recipientId": "test-user-001",
      "messageId": "sim-email-1234567890",
      "timestamp": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

**Console Output (Simulation Mode):**
```
[SIMULATED] Push notification to test-user-001: { title: 'FuelShield Alert - Vehicle ABC123', body: '...' }
[SIMULATED] SMS to +1234567890: FuelShield Alert: Vehicle ABC123 detected at Main Station. ID: incident-001
[SIMULATED] Email to user-test-user-001@example.com: { subject: 'FuelShield HIGH Priority Alert - Vehicle ABC123', body: '...' }
```

### Test 4: Send MEDIUM Priority Alert (Push + Email)

```bash
curl -X POST http://localhost:3004/api/v1/notifications/suspicious-behavior \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-002",
    "plateNumber": "XYZ789",
    "stationName": "North Station",
    "stationId": "station-002",
    "incidentId": "incident-002",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-002",
    "language": "en"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "deliveryId": "uuid-here",
  "status": "DELIVERED",
  "results": [
    {
      "success": true,
      "channel": "PUSH",
      "recipientId": "test-user-002",
      "messageId": "sim-push-1234567891",
      "timestamp": "2024-01-01T00:00:01.000Z"
    },
    {
      "success": true,
      "channel": "EMAIL",
      "recipientId": "test-user-002",
      "messageId": "sim-email-1234567891",
      "timestamp": "2024-01-01T00:00:01.000Z"
    }
  ]
}
```

Note: Only 2 channels (no SMS for MEDIUM priority).

### Test 5: Send LOW Priority Alert (Push Only)

```bash
curl -X POST http://localhost:3004/api/v1/notifications/send \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-003",
    "templateId": "verification_required",
    "templateData": {
      "plateNumber": "DEF456",
      "stationName": "South Station",
      "stationId": "station-003",
      "incidentId": "incident-003",
      "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-003",
      "confidence": 72
    },
    "priority": "LOW",
    "language": "en"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "deliveryId": "uuid-here",
  "status": "DELIVERED",
  "results": [
    {
      "success": true,
      "channel": "PUSH",
      "recipientId": "test-user-003",
      "messageId": "sim-push-1234567892",
      "timestamp": "2024-01-01T00:00:02.000Z"
    }
  ]
}
```

Note: Only 1 channel (Push only for LOW priority).

### Test 6: Farsi Language Support

```bash
curl -X POST http://localhost:3004/api/v1/notifications/blacklist-match \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-004",
    "plateNumber": "۱۲۳ الف",
    "stationName": "ایستگاه مرکزی",
    "stationId": "station-004",
    "incidentId": "incident-004",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-004",
    "reason": "مظنون به قاچاق",
    "language": "fa"
  }'
```

**Expected Response:**
Should include Farsi text in notification body.

### Test 7: Get Delivery Record

```bash
# Use deliveryId from previous test
curl http://localhost:3004/api/v1/notifications/delivery/{deliveryId}
```

**Expected Response:**
```json
{
  "id": "uuid-here",
  "recipientId": "test-user-001",
  "priority": "HIGH",
  "channels": ["PUSH", "SMS", "EMAIL"],
  "templateId": "alert_notification",
  "data": { ... },
  "language": "en",
  "results": [ ... ],
  "createdAt": "2024-01-01T00:00:00.000Z",
  "completedAt": "2024-01-01T00:00:01.000Z",
  "retryCount": 0,
  "status": "DELIVERED"
}
```

### Test 8: Get Recipient Deliveries

```bash
curl http://localhost:3004/api/v1/notifications/recipient/test-user-001?limit=10
```

**Expected Response:**
```json
{
  "recipientId": "test-user-001",
  "count": 1,
  "records": [
    {
      "id": "uuid-here",
      "recipientId": "test-user-001",
      "priority": "HIGH",
      "status": "DELIVERED",
      ...
    }
  ]
}
```

### Test 9: Get Statistics

```bash
curl http://localhost:3004/api/v1/notifications/statistics
```

**Expected Response:**
```json
{
  "total": 4,
  "delivered": 4,
  "failed": 0,
  "partial": 0,
  "pending": 0
}
```

## Testing Retry Logic

### Test 10: Simulate Failed Delivery

To test retry logic, you need to simulate a failure. This is easier with real providers configured, but you can also test by:

1. Stop Redis temporarily
2. Send a notification (will fail to save)
3. Restart Redis
4. Check retry queue

```bash
# Check retry queue in Redis
redis-cli ZRANGE notification:retries 0 -1 WITHSCORES
```

### Test 11: Monitor Retry Processing

```bash
# Watch Redis retry queue
watch -n 1 'redis-cli ZRANGE notification:retries 0 -1 WITHSCORES'

# In another terminal, check logs
tail -f logs/notification-service.log
```

## Testing with Real Providers

### Firebase (Push Notifications)

1. Configure Firebase:
```env
FIREBASE_SERVICE_ACCOUNT_PATH=/path/to/firebase-service-account.json
```

2. Get a real device token from your mobile app

3. Send test notification:
```bash
curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "real-user-id",
    "plateNumber": "TEST123",
    "stationName": "Test Station",
    "stationId": "station-test",
    "incidentId": "incident-test",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-test",
    "priority": "HIGH",
    "language": "en"
  }'
```

4. Check your mobile device for the notification

### Twilio (SMS)

1. Configure Twilio:
```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

2. Send test SMS:
```bash
curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "real-user-id",
    "plateNumber": "TEST456",
    "stationName": "Test Station",
    "stationId": "station-test",
    "incidentId": "incident-test",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-test",
    "priority": "HIGH",
    "language": "en"
  }'
```

3. Check your phone for the SMS

### SendGrid (Email)

1. Configure SendGrid:
```env
SENDGRID_API_KEY=SG.xxxxxxxxxxxxx
EMAIL_FROM=alerts@fuelshield.com
```

2. Send test email:
```bash
curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "real-user-id",
    "plateNumber": "TEST789",
    "stationName": "Test Station",
    "stationId": "station-test",
    "incidentId": "incident-test",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-test",
    "priority": "HIGH",
    "language": "en"
  }'
```

3. Check your email inbox

## Performance Testing

### Test 12: Concurrent Notifications

```bash
# Send 100 notifications concurrently
for i in {1..100}; do
  curl -X POST http://localhost:3004/api/v1/notifications/alert \
    -H "Content-Type: application/json" \
    -d "{
      \"recipientId\": \"user-$i\",
      \"plateNumber\": \"TEST$i\",
      \"stationName\": \"Station $i\",
      \"stationId\": \"station-$i\",
      \"incidentId\": \"incident-$i\",
      \"incidentLink\": \"https://dashboard.fuelshield.com/incidents/incident-$i\",
      \"priority\": \"HIGH\",
      \"language\": \"en\"
    }" &
done
wait

# Check statistics
curl http://localhost:3004/api/v1/notifications/statistics
```

### Test 13: SMS Delivery Time (10 Second Requirement)

```bash
# Send HIGH priority alert and measure time
time curl -X POST http://localhost:3004/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user",
    "plateNumber": "SPEED123",
    "stationName": "Test Station",
    "stationId": "station-test",
    "incidentId": "incident-test",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-test",
    "priority": "HIGH",
    "language": "en"
  }'
```

Should complete in < 10 seconds (Requirement 14.3).

## Troubleshooting Tests

### Issue: Service won't start
```bash
# Check Redis
redis-cli ping
# Should return: PONG

# Check port availability
lsof -i :3004
```

### Issue: Notifications not sending
```bash
# Check logs
tail -f logs/notification-service.log

# Check Redis connection
redis-cli
> KEYS notification:*
```

### Issue: Delivery records not found
```bash
# Check Redis keys
redis-cli KEYS notification:delivery:*

# Check TTL
redis-cli TTL notification:delivery:{deliveryId}
```

## Cleanup After Testing

```bash
# Clear all notification records from Redis
redis-cli KEYS "notification:*" | xargs redis-cli DEL

# Or flush entire Redis database (careful in production!)
redis-cli FLUSHDB
```

## Automated Testing Script

Create `test-notifications.sh`:

```bash
#!/bin/bash

BASE_URL="http://localhost:3004"

echo "Testing Notification Service..."

# Test 1: Health check
echo "1. Health check..."
curl -s $BASE_URL/health | jq

# Test 2: HIGH priority
echo "2. HIGH priority alert..."
curl -s -X POST $BASE_URL/api/v1/notifications/alert \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-1",
    "plateNumber": "ABC123",
    "stationName": "Station 1",
    "stationId": "station-1",
    "incidentId": "incident-1",
    "incidentLink": "https://example.com/incidents/1",
    "priority": "HIGH",
    "language": "en"
  }' | jq

# Test 3: MEDIUM priority
echo "3. MEDIUM priority alert..."
curl -s -X POST $BASE_URL/api/v1/notifications/suspicious-behavior \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-2",
    "plateNumber": "XYZ789",
    "stationName": "Station 2",
    "stationId": "station-2",
    "incidentId": "incident-2",
    "incidentLink": "https://example.com/incidents/2",
    "language": "en"
  }' | jq

# Test 4: Statistics
echo "4. Statistics..."
curl -s $BASE_URL/api/v1/notifications/statistics | jq

echo "All tests completed!"
```

Run with:
```bash
chmod +x test-notifications.sh
./test-notifications.sh
```

## Success Criteria

All tests should pass with:
- ✅ Service starts without errors
- ✅ Health check returns healthy status
- ✅ HIGH priority sends to 3 channels (Push, SMS, Email)
- ✅ MEDIUM priority sends to 2 channels (Push, Email)
- ✅ LOW priority sends to 1 channel (Push)
- ✅ Farsi templates render correctly
- ✅ Delivery records are saved and retrievable
- ✅ Statistics are accurate
- ✅ Retry logic processes failed deliveries
- ✅ SMS delivery completes within 10 seconds
