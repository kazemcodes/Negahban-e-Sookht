# FuelShield Notification Service

Multi-channel notification delivery service with priority-based routing, template support, and automatic retry logic.

## Features

### Notification Channels (Task 8.1)
- **Push Notifications**: Firebase Cloud Messaging (FCM) for Android and Apple Push Notification Service (APNS) for iOS
- **SMS**: Twilio or AWS SNS integration
- **Email**: SendGrid or AWS SES integration

### Priority-Based Routing (Task 8.2)
- **HIGH Priority**: Push + SMS + Email (for blacklist matches)
- **MEDIUM Priority**: Push + Email (for suspicious behavior)
- **LOW Priority**: Push only (for verification queue items)
- SMS delivery within 10 seconds (Requirement 14.3)

### Notification Templates (Task 8.3)
- Multi-language support (English and Farsi)
- Pre-built templates for common alerts:
  - Alert notification
  - Blacklist match
  - Suspicious behavior
  - Pump blocked
  - Verification required
  - Manual incident
- Variable interpolation with `{{variable}}` syntax

### Delivery Tracking & Retry Logic (Task 8.4)
- Track delivery status for all notifications
- Automatic retry with exponential backoff for failed deliveries
- Maximum 3 retry attempts (configurable)
- Redis-based retry queue
- Delivery statistics and reporting

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│              Notification Service                        │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │         NotificationService (Core)                │  │
│  └──────────────────────────────────────────────────┘  │
│                        │                                 │
│         ┌──────────────┼──────────────┐                │
│         │              │               │                │
│  ┌──────▼─────┐ ┌─────▼──────┐ ┌─────▼──────┐        │
│  │  Template  │ │ Notification│ │  Delivery  │        │
│  │   Engine   │ │   Router    │ │  Tracker   │        │
│  └────────────┘ └─────┬──────┘ └─────┬──────┘        │
│                        │               │                │
│         ┌──────────────┼───────┐      │                │
│         │              │       │      │                │
│  ┌──────▼─────┐ ┌─────▼──┐ ┌─▼──────▼─┐              │
│  │   Push     │ │  SMS   │ │  Email   │              │
│  │  Channel   │ │Channel │ │ Channel  │              │
│  └────┬───────┘ └───┬────┘ └────┬─────┘              │
│       │             │            │                     │
└───────┼─────────────┼────────────┼─────────────────────┘
        │             │            │
   ┌────▼────┐   ┌───▼────┐  ┌───▼────┐
   │   FCM   │   │ Twilio │  │SendGrid│
   │  APNS   │   │AWS SNS │  │AWS SES │
   └─────────┘   └────────┘  └────────┘
```

## API Endpoints

### Send Notification
```http
POST /api/v1/notifications/send
Content-Type: application/json

{
  "recipientId": "user-uuid",
  "templateId": "alert_notification",
  "templateData": {
    "plateNumber": "ABC123",
    "stationName": "Station 1",
    "stationId": "station-uuid",
    "incidentId": "incident-uuid",
    "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-uuid"
  },
  "priority": "HIGH",
  "language": "en"
}
```

### Send Alert (Convenience)
```http
POST /api/v1/notifications/alert
Content-Type: application/json

{
  "recipientId": "user-uuid",
  "plateNumber": "ABC123",
  "stationName": "Station 1",
  "stationId": "station-uuid",
  "incidentId": "incident-uuid",
  "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-uuid",
  "priority": "HIGH",
  "language": "en"
}
```

### Send Blacklist Match Alert
```http
POST /api/v1/notifications/blacklist-match
Content-Type: application/json

{
  "recipientId": "user-uuid",
  "plateNumber": "ABC123",
  "stationName": "Station 1",
  "stationId": "station-uuid",
  "incidentId": "incident-uuid",
  "incidentLink": "https://dashboard.fuelshield.com/incidents/incident-uuid",
  "reason": "Suspected smuggling",
  "language": "en"
}
```

### Get Delivery Record
```http
GET /api/v1/notifications/delivery/:id
```

### Get Recipient Deliveries
```http
GET /api/v1/notifications/recipient/:recipientId?limit=50
```

### Get Statistics
```http
GET /api/v1/notifications/statistics
```

### Get Available Templates
```http
GET /api/v1/notifications/templates
```

## Configuration

Copy `.env.example` to `.env` and configure:

### Required
- `REDIS_URL`: Redis connection for delivery tracking

### Push Notifications (at least one required)
- Firebase: `FIREBASE_SERVICE_ACCOUNT_PATH` or `FIREBASE_PROJECT_ID`

### SMS (at least one required)
- Twilio: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`
- AWS SNS: `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`

### Email (at least one required)
- SendGrid: `SENDGRID_API_KEY`
- AWS SES: `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`

### Optional
- `MAX_NOTIFICATION_RETRIES`: Maximum retry attempts (default: 3)
- `RETRY_BASE_DELAY_MS`: Base delay for exponential backoff (default: 1000ms)
- `EMAIL_FROM`: Sender email address

## Development

### Install Dependencies
```bash
npm install
```

### Run in Development Mode
```bash
npm run dev
```

### Build
```bash
npm run build
```

### Run Production
```bash
npm start
```

## Testing

The service supports simulation mode when credentials are not configured. This is useful for development and testing:

- If no Firebase credentials are provided, push notifications are logged to console
- If no SMS provider is configured, SMS messages are logged to console
- If no email provider is configured, emails are logged to console

## Integration with Other Services

### From Incident Service
```typescript
import { NotificationService } from '@fuelshield/notification-service';

const notificationService = new NotificationService();

// Send alert when incident is created
await notificationService.sendAlert(
  recipientId,
  plateNumber,
  stationName,
  stationId,
  incidentId,
  incidentLink,
  'HIGH',
  'en'
);
```

### From Blacklist Service
```typescript
// Send notification when blacklist match occurs
await notificationService.sendBlacklistMatchAlert(
  recipientId,
  plateNumber,
  stationName,
  stationId,
  incidentId,
  incidentLink,
  reason,
  'en'
);
```

## Requirements Mapping

- **Req 1.2**: Push notification delivery to mobile devices
- **Req 1.4**: Delivery tracking and retry logic with 99% success rate
- **Req 14.1**: HIGH priority alerts sent via Push + SMS + Email
- **Req 14.2**: MEDIUM priority alerts sent via Push + Email, LOW via Push only
- **Req 14.3**: SMS delivery within 10 seconds
- **Req 14.4**: Multi-language templates (Farsi and English)

## Performance

- Parallel notification sending for speed
- 10-second timeout for SMS delivery compliance
- Exponential backoff retry: 1s, 2s, 4s
- Redis-based retry queue for reliability
- Automatic cleanup of old delivery records (30-day TTL)

## Monitoring

Track delivery statistics:
- Total notifications sent
- Delivery success rate
- Failed deliveries
- Partial deliveries (some channels failed)
- Retry queue depth

## Security

- Secure credential management via environment variables
- TLS for all external API calls
- No sensitive data in logs
- Redis authentication support
