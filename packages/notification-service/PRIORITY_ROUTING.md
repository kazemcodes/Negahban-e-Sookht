# Priority-Based Routing Implementation

## Overview

This document describes the implementation of priority-based notification routing for the FuelShield notification service, fulfilling requirements 14.1, 14.2, and 14.3.

## Requirements

### Requirement 14.1: HIGH Priority Routing
**User Story:** As a station manager, I want to receive alerts through multiple channels, so that critical notifications reach me regardless of my current activity.

**Implementation:** HIGH priority alerts are routed to all three notification channels:
- Push Notification (FCM/APNS)
- SMS (Twilio/AWS SNS)
- Email (SendGrid/AWS SES)

### Requirement 14.2: MEDIUM and LOW Priority Routing
**User Story:** As a station manager, I want different alert priorities to use appropriate notification channels, so that I'm not overwhelmed by non-critical alerts.

**Implementation:**
- **MEDIUM priority:** Push Notification + Email (no SMS)
- **LOW priority:** Push Notification only

### Requirement 14.3: SMS Delivery Time
**User Story:** As a station manager, I want SMS alerts delivered quickly, so that I can respond to critical situations immediately.

**Implementation:** SMS notifications must be delivered within 10 seconds. The system includes:
- Timeout mechanism (10-second limit)
- Delivery time tracking and logging
- Validation method to verify compliance

## Architecture

### NotificationRouter

The `NotificationRouter` class implements the priority-based routing logic:

```typescript
class NotificationRouter {
  private priorityRoutes: Map<AlertPriority, NotificationChannel[]>;
  
  constructor() {
    this.priorityRoutes = new Map();
    this.priorityRoutes.set('HIGH', ['PUSH', 'SMS', 'EMAIL']);
    this.priorityRoutes.set('MEDIUM', ['PUSH', 'EMAIL']);
    this.priorityRoutes.set('LOW', ['PUSH']);
  }
}
```

### Channel Implementations

Each notification channel implements the `INotificationChannel` interface:

1. **PushNotificationChannel** - Firebase Cloud Messaging (FCM) and Apple Push Notification Service (APNS)
2. **SMSChannel** - Twilio or AWS SNS with 10-second timeout
3. **EmailChannel** - SendGrid or AWS SES

## Key Features

### 1. Parallel Delivery

Notifications are sent to all channels in parallel for maximum speed:

```typescript
const promises = channels.map(async (channelName) => {
  const channel = this.channels.get(channelName);
  return await channel.send(payload, recipient);
});

const results = await Promise.allSettled(promises);
```

### 2. SMS Timeout Protection

SMS delivery includes a 10-second timeout to meet requirement 14.3:

```typescript
const sendPromise = this.sendViaTwilio(/* ... */);
const timeoutPromise = new Promise((_, reject) => {
  setTimeout(() => reject(new Error('SMS delivery timeout')), 10000);
});

return await Promise.race([sendPromise, timeoutPromise]);
```

### 3. Delivery Time Tracking

The router logs delivery times for all channels, with special attention to SMS:

```typescript
if (channelName === 'SMS') {
  const durationSeconds = channelDuration / 1000;
  if (durationSeconds > 10) {
    console.warn(`SMS delivery took ${durationSeconds}s, exceeding 10s requirement`);
  }
}
```

### 4. Validation Methods

The router provides validation methods to verify correct routing:

```typescript
// Validate SMS delivery time
router.validateSMSDeliveryTime(results): boolean

// Validate priority routing
router.validatePriorityRouting(priority, results): {
  valid: boolean;
  expectedChannels: NotificationChannel[];
  actualChannels: NotificationChannel[];
  missingChannels: NotificationChannel[];
}
```

## Usage Examples

### Sending a HIGH Priority Alert

```typescript
const service = new NotificationService();

const result = await service.sendBlacklistMatchAlert(
  'user-123',
  'ABC-123',
  'Downtown Station',
  'station-001',
  'incident-001',
  'https://fuelshield.com/incidents/incident-001',
  'Known smuggling vehicle',
  'en'
);

// Result includes deliveries to PUSH, SMS, and EMAIL
console.log(result.channels); // ['PUSH', 'SMS', 'EMAIL']
```

### Sending a MEDIUM Priority Alert

```typescript
const result = await service.sendSuspiciousBehaviorAlert(
  'user-123',
  'XYZ-789',
  'Highway Station',
  'station-002',
  'incident-002',
  'https://fuelshield.com/incidents/incident-002',
  'en'
);

// Result includes deliveries to PUSH and EMAIL only
console.log(result.channels); // ['PUSH', 'EMAIL']
```

### Sending a LOW Priority Alert

```typescript
const result = await service.sendNotification(
  'user-123',
  'verification_queue',
  { /* template data */ },
  'LOW',
  'en'
);

// Result includes delivery to PUSH only
console.log(result.channels); // ['PUSH']
```

## Configuration

### Environment Variables

Configure notification providers using environment variables:

```bash
# Push Notifications (Firebase)
FIREBASE_SERVICE_ACCOUNT_PATH=/path/to/service-account.json
# OR
FIREBASE_PROJECT_ID=your-project-id

# SMS (Twilio)
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890

# SMS (AWS SNS - alternative)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key

# Email (SendGrid)
SENDGRID_API_KEY=your-api-key
EMAIL_FROM=alerts@fuelshield.com

# Email (AWS SES - alternative)
# Uses same AWS credentials as SNS

# Redis (for delivery tracking)
REDIS_URL=redis://localhost:6379

# Retry Configuration
MAX_NOTIFICATION_RETRIES=3
RETRY_BASE_DELAY_MS=1000
```

### Simulation Mode

If no provider credentials are configured, the service runs in simulation mode:
- All notifications are logged to console
- All deliveries report success
- Useful for development and testing

## Testing

### Running Tests

```bash
cd packages/notification-service
npm test
```

### Test Coverage

The test suite covers:
- HIGH priority routing to PUSH + SMS + EMAIL
- MEDIUM priority routing to PUSH + EMAIL
- LOW priority routing to PUSH only
- SMS delivery time validation
- Error handling for missing recipient info
- Routing validation methods

### Demo Script

Run the demo to see priority-based routing in action:

```bash
npm run build
node dist/demo-priority-routing.js
```

## Monitoring

### Delivery Metrics

The service tracks delivery metrics for monitoring:

```typescript
const stats = await service.getStatistics();
console.log(stats);
// {
//   total: 100,
//   delivered: 85,
//   failed: 5,
//   partial: 8,
//   pending: 2
// }
```

### Logging

The router logs important events:
- Channel routing decisions
- SMS delivery times (with warnings if > 10s)
- Total routing duration
- Channel-specific errors

Example logs:

```
Routing HIGH priority notification to channels: PUSH, SMS, EMAIL
SMS delivered in 2.34s (within 10s requirement)
Notification routing completed in 3.12s for 3 channel(s)
```

## Error Handling

### Missing Recipient Information

If a recipient is missing contact information (email, phone, pushToken), the service:
1. Attempts delivery to all configured channels
2. Reports failures for channels without contact info
3. Continues with successful channels
4. Returns partial success status

### Channel Failures

If a channel fails to deliver:
1. Error is logged with details
2. Other channels continue delivery
3. Failed deliveries are scheduled for retry with exponential backoff
4. Maximum 3 retry attempts per channel

### SMS Timeout

If SMS delivery exceeds 10 seconds:
1. Timeout error is returned
2. Warning is logged
3. Retry is scheduled with exponential backoff
4. Other channels are unaffected

## Performance Considerations

### Parallel Delivery

All channels are invoked in parallel using `Promise.allSettled()`, ensuring:
- Minimum total delivery time
- No blocking between channels
- Independent failure handling

### SMS Optimization

To meet the 10-second requirement:
- Timeout protection prevents hanging
- Provider selection (Twilio vs SNS) based on performance
- Connection pooling for provider APIs
- Minimal message formatting overhead

## Compliance

This implementation fulfills the following requirements:

- ✅ **Req 14.1:** HIGH priority alerts route to push + SMS + email
- ✅ **Req 14.2:** MEDIUM priority alerts route to push + email; LOW priority alerts route to push only
- ✅ **Req 14.3:** SMS delivery within 10 seconds with timeout protection and validation

## Future Enhancements

Potential improvements for future iterations:

1. **Dynamic Routing:** Allow users to customize channel preferences per priority level
2. **Channel Fallback:** Automatically fallback to alternative channels if primary fails
3. **Delivery Analytics:** Track and report channel-specific delivery rates and times
4. **Smart Routing:** Use ML to predict best channel based on user behavior and time of day
5. **Multi-Region Support:** Route SMS/Email through regional providers for better latency
