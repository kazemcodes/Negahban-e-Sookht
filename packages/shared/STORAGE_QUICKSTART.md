# Storage Quick Start Guide

## Task 3.3: S3-Compatible Object Storage ✅ COMPLETE

Quick reference for using FuelShield storage.

## Setup (One-Time)

```bash
# 1. Start MinIO
docker-compose up -d minio

# 2. Build shared package
cd packages/shared
npm run build

# 3. Initialize storage
npm run storage:init
```

## Verify Setup

Access MinIO Console: http://localhost:9001
- Username: `fuelshield`
- Password: `fuelshield_dev`

Check:
- ✅ Bucket `fuelshield` exists
- ✅ Encryption enabled (AES-256)
- ✅ Lifecycle rules configured

## Basic Usage

```typescript
import { getStorage, S3StorageClient } from '@fuelshield/shared';

const storage = getStorage();

// Upload vehicle image
const vehicleKey = S3StorageClient.generateVehicleImageKey(
  'station-001',
  'incident-123',
  new Date()
);

const url = await storage.uploadImage(vehicleKey, imageBuffer, {
  quality: 85,
  metadata: { stationId: 'station-001', incidentId: 'incident-123' },
});

// Upload plate image
const plateKey = S3StorageClient.generatePlateImageKey(
  'station-001',
  'incident-123',
  new Date()
);

await storage.uploadImage(plateKey, plateBuffer, { quality: 85 });

// Download image
const buffer = await storage.download(vehicleKey);

// Generate temporary URL
const presignedUrl = await storage.getPresignedUrl(vehicleKey, {
  expiresIn: 3600, // 1 hour
});

// Delete image
await storage.delete(vehicleKey);
```

## Key Features

✅ **Organized Structure**: Images organized by type, station, and date
✅ **AES-256 Encryption**: All objects encrypted at rest
✅ **Lifecycle Policies**: Automated deletion after 30 days (configurable)
✅ **Compression**: JPEG quality 85% for optimal size/quality
✅ **Presigned URLs**: Temporary access for secure sharing

## Configuration

Environment variables in `.env`:

```bash
S3_ENDPOINT=http://localhost:9000
S3_BUCKET_NAME=fuelshield
VEHICLE_IMAGE_RETENTION_DAYS=30
PLATE_IMAGE_RETENTION_DAYS=30
```

## Storage Structure

```
fuelshield/
├── vehicle-images/
│   └── {stationId}/{date}/{incidentId}.jpg
├── plate-images/
│   └── {stationId}/{date}/{incidentId}.jpg
└── evidence-images/
    └── {date}/{blacklistId}-{index}.jpg
```

## Testing

```bash
npm test storage.test.ts
```

## Full Documentation

See `STORAGE_SETUP.md` for complete documentation including:
- Detailed API reference
- Production deployment
- Troubleshooting
- Security best practices
- Advanced usage examples

## Requirements Met

✅ Requirement 8.3: Associate incidents with images and metadata
✅ Requirement 8.5: Encrypt stored images at rest (AES-256)
✅ Requirement 13.3: Automatically delete raw images after retention period

## Next Steps

Storage is ready for use by:
- Blacklist Service (evidence images)
- Incident Service (vehicle and plate images)
- Mobile App (image capture and upload)
- Web Dashboard (image display)
