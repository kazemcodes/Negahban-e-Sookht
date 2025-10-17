# Notification Templates

This document describes the notification template system implemented for FuelShield (Task 8.3, Requirement 14.4).

## Overview

The template engine provides multilingual notification templates for alert notifications with support for Farsi (Persian) and English languages. All templates include plate number, station information, and incident links as required.

## Supported Languages

- **English** (`en`)
- **Farsi/Persian** (`fa`)

## Available Templates

### 1. Alert Notification (`alert_notification`)

General-purpose alert for vehicle detections.

**English:**
- Title: `FuelShield Alert - Vehicle {{plateNumber}}`
- Body: `Vehicle with plate {{plateNumber}} detected at {{stationName}}. Priority: {{priority}}. View details: {{incidentLink}}`

**Farsi:**
- Title: `هشدار فیول‌شیلد - خودرو {{plateNumber}}`
- Body: `خودرو با پلاک {{plateNumber}} در {{stationName}} شناسایی شد. اولویت: {{priority}}. مشاهده جزئیات: {{incidentLink}}`

### 2. Blacklist Match (`blacklist_match`)

Alert for vehicles matching the blacklist database.

**English:**
- Title: `Blacklist Match - {{plateNumber}}`
- Body: `ALERT: Blacklisted vehicle {{plateNumber}} detected at {{stationName}}. Reason: {{reason}}. Incident: {{incidentId}}`

**Farsi:**
- Title: `تطابق لیست سیاه - {{plateNumber}}`
- Body: `هشدار: خودرو در لیست سیاه {{plateNumber}} در {{stationName}} شناسایی شد. دلیل: {{reason}}. شناسه رویداد: {{incidentId}}`

### 3. Suspicious Behavior (`suspicious_behavior`)

Alert for suspicious activity patterns.

**English:**
- Title: `Suspicious Activity - {{plateNumber}}`
- Body: `Suspicious behavior detected for vehicle {{plateNumber}} at {{stationName}}. Review required. Incident: {{incidentId}}`

**Farsi:**
- Title: `فعالیت مشکوک - {{plateNumber}}`
- Body: `رفتار مشکوک برای خودرو {{plateNumber}} در {{stationName}} شناسایی شد. نیاز به بررسی. شناسه رویداد: {{incidentId}}`

### 4. Pump Blocked (`pump_blocked`)

Notification when a fuel pump is automatically blocked.

**English:**
- Title: `Pump Blocked - {{plateNumber}}`
- Body: `Fuel pump automatically blocked for vehicle {{plateNumber}} at {{stationName}}. Incident: {{incidentId}}`

**Farsi:**
- Title: `پمپ مسدود شد - {{plateNumber}}`
- Body: `پمپ سوخت به طور خودکار برای خودرو {{plateNumber}} در {{stationName}} مسدود شد. شناسه رویداد: {{incidentId}}`

### 5. Verification Required (`verification_required`)

Alert for low-confidence detections requiring manual verification.

**English:**
- Title: `Verification Required - {{plateNumber}}`
- Body: `Low confidence detection for plate {{plateNumber}} at {{stationName}}. Please verify. Confidence: {{confidence}}%`

**Farsi:**
- Title: `نیاز به تایید - {{plateNumber}}`
- Body: `شناسایی با اطمینان پایین برای پلاک {{plateNumber}} در {{stationName}}. لطفا تایید کنید. اطمینان: {{confidence}}%`

### 6. Manual Incident (`manual_incident`)

Notification for manually reported incidents.

**English:**
- Title: `Manual Incident Reported - {{plateNumber}}`
- Body: `Manual incident reported for vehicle {{plateNumber}} at {{stationName}}. Incident: {{incidentId}}`

**Farsi:**
- Title: `رویداد دستی گزارش شد - {{plateNumber}}`
- Body: `رویداد دستی برای خودرو {{plateNumber}} در {{stationName}} گزارش شد. شناسه رویداد: {{incidentId}}`

## Template Variables

All templates support the following variables:

### Required Variables
- `plateNumber` - License plate number
- `stationName` - Name of the fuel station
- `stationId` - Unique station identifier
- `incidentId` - Unique incident identifier
- `incidentLink` - URL to view incident details
- `priority` - Alert priority (HIGH, MEDIUM, LOW)
- `timestamp` - ISO 8601 timestamp

### Optional Variables
- `reason` - Reason for blacklist entry
- `confidence` - Detection confidence percentage (0-100)
- `cameraId` - Camera identifier
- Custom variables can be added as needed

## Usage Examples

### Basic Usage

```typescript
import { TemplateEngine } from './templates/template-engine';

const engine = new TemplateEngine();

const data = {
  plateNumber: 'ABC-123',
  stationName: 'Main Station',
  stationId: 'station-001',
  incidentId: 'incident-123',
  incidentLink: 'https://fuelshield.com/incidents/incident-123',
  priority: 'HIGH',
  timestamp: new Date().toISOString(),
};

// Render in English
const enResult = engine.render('alert_notification', data, 'en');
console.log(enResult.title); // "FuelShield Alert - Vehicle ABC-123"
console.log(enResult.body);  // Full alert message

// Render in Farsi
const faResult = engine.render('alert_notification', data, 'fa');
console.log(faResult.title); // "هشدار فیول‌شیلد - خودرو ABC-123"
console.log(faResult.body);  // Full alert message in Farsi
```

### Using with Notification Service

```typescript
import { NotificationService } from './notification-service';

const service = new NotificationService();

// Send alert notification
await service.sendAlert(
  'user-123',
  'ABC-123',           // plateNumber
  'Main Station',      // stationName
  'station-001',       // stationId
  'incident-123',      // incidentId
  'https://fuelshield.com/incidents/incident-123', // incidentLink
  'HIGH',              // priority
  'fa'                 // language (Farsi)
);

// Send blacklist match alert
await service.sendBlacklistMatchAlert(
  'user-123',
  'XYZ-789',
  'Central Station',
  'station-002',
  'incident-456',
  'https://fuelshield.com/incidents/incident-456',
  'Known smuggler',
  'en'                 // language (English)
);
```

### Adding Custom Templates

```typescript
engine.setTemplate({
  id: 'custom_alert',
  title: {
    en: 'Custom Alert - {{plateNumber}}',
    fa: 'هشدار سفارشی - {{plateNumber}}',
  },
  body: {
    en: 'Custom message for {{plateNumber}} at {{stationName}}',
    fa: 'پیام سفارشی برای {{plateNumber}} در {{stationName}}',
  },
});

const result = engine.render('custom_alert', data, 'en');
```

## Template Management

### Check Available Templates

```typescript
const templateIds = engine.getTemplateIds();
console.log(templateIds);
// ['alert_notification', 'blacklist_match', 'suspicious_behavior', ...]
```

### Check if Template Exists

```typescript
if (engine.hasTemplate('alert_notification')) {
  // Template exists
}
```

## Error Handling

### Missing Template

If a template ID doesn't exist, the engine returns a fallback message:

```typescript
const result = engine.render('nonexistent_template', data, 'en');
// Returns: { title: 'FuelShield Alert', body: 'Incident ... at ...' }
```

### Missing Variables

If a template variable is missing from the data, the placeholder is kept in the output:

```typescript
const data = { plateNumber: 'ABC-123' }; // Missing other required fields
const result = engine.render('alert_notification', data, 'en');
// Body will contain: "Vehicle with plate ABC-123 detected at {{stationName}}..."
```

## Requirements Compliance

This implementation satisfies **Requirement 14.4**:

✅ Templates include plate number  
✅ Templates include station information  
✅ Templates include incident link  
✅ Support for Farsi language  
✅ Support for English language  
✅ All notification types covered (alerts, blacklist matches, suspicious behavior, etc.)

## Testing

Comprehensive tests are available in `src/__tests__/template-engine.test.ts`:

```bash
npm test -- template-engine.test.ts --run
```

Test coverage includes:
- Template rendering in both languages
- Variable interpolation
- Error handling
- Template management
- Language support verification
- Required field validation

## Integration

The template engine is integrated with:
- **NotificationService** - Main service for sending notifications
- **NotificationRouter** - Routes notifications to appropriate channels
- **DeliveryTracker** - Tracks notification delivery status

All notification channels (Push, SMS, Email) use the template engine to generate consistent, localized messages.
