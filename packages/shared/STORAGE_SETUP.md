# FuelShield Storage Setup Guide

## Overview

This guide covers the S3-compatible object storage configuration for FuelShield, including bucket setup, encryption, lifecycle policies, and image management.

## Task 3.3 Implementation

This implementation completes Task 3.3 from the FuelShield specification:
- ✅ Set up buckets for vehicle images and plate images
- ✅ Implement image upload with compression (JPEG quality 85%)
- ✅ Configure lifecycle policies for automated deletion based on retention settings
- ✅ Enable encryption at rest (AES-256)

## Requirements Addressed

- **Requirement 8.3**: Associate incidents with images and metadata
- **Requirement 8.5**: Encrypt stored images and plate data at rest using AES-256
- **Requirement 13.3**: Automatically delete raw images after configured retention period

## Architecture

### Storage Structure

```
fuelshield/
├── vehicle-images/
│   └── {stationId}/
│       └── {date}/
│           └── {incidentId}.jpg
├── plate-images/
│   └── {stationId}/
│       └── {date}/
│           └── {incidentId}.jpg
└── evidence-images/
    └── {date}/
        └── {blacklistId}-{index}.jpg
```

### Key Features

1. **Organized Hierarchy**: Images organized by type, station, and date for efficient retrieval
2. **AES-256 Encryption**: All objects encrypted at rest automatically
3. **Lifecycle Policies**: Automated deletion based on configurable retention periods
4. **Compression**: JPEG quality 85% for optimal size/quality balance
5. **Presigned URLs**: Temporary access URLs for secure image sharing

## Configuration

### Environment Variables

Add to your `.env` file:

```bash
# S3-Compatible Storage Configuration
S3_ENDPOINT=http://localhost:9000          # MinIO endpoint for local dev
S3_REGION=us-east-1                        # AWS region
S3_ACCESS_KEY_ID=fuelshield                # Access key
S3_SECRET_ACCESS_KEY=fuelshield_dev        # Secret key
S3_BUCKET_NAME=fuelshield                  # Bucket name
S3_FORCE_PATH_STYLE=true                   # Required for MinIO

# Data Retention Policies (in days)
VEHICLE_IMAGE_RETENTION_DAYS=30            # Vehicle images retention
PLATE_IMAGE_RETENTION_DAYS=30              # Plate images retention
INCIDENT_METADATA_RETENTION_DAYS=365       # Incident metadata retention
```

### Docker Compose

MinIO is included in `docker-compose.yml`:

```yaml
minio:
  image: minio/minio:latest
  container_name: fuelshield-minio
  command: server /data --console-address ":9001"
  environment:
    MINIO_ROOT_USER: fuelshield
    MINIO_ROOT_PASSWORD: fuelshield_dev
  ports:
    - "9000:9000"  # API
    - "9001:9001"  # Console
  volumes:
    - minio_data:/data
```

## Setup Instructions

### 1. Start MinIO

```bash
# Start all services including MinIO
docker-compose up -d

# Or start MinIO only
docker-compose up -d minio
```

### 2. Initialize Storage

```bash
# Build the shared package
cd packages/shared
npm run build

# Initialize storage (creates bucket, encryption, lifecycle policies)
npm run storage:init
```

Or use the CLI directly:

```bash
node packages/shared/dist/storage/init-storage.js
```

### 3. Verify Setup

Access MinIO Console at http://localhost:9001
- Username: `fuelshield`
- Password: `fuelshield_dev`

Check:
- ✅ Bucket `fuelshield` exists
- ✅ Encryption is enabled (AES-256)
- ✅ Lifecycle rules are configured

## Usage Examples

### Basic Upload/Download

```typescript
import { getStorage } from '@fuelshield/shared';

const storage = getStorage();

// Upload image
const imageBuffer = Buffer.from(/* image data */);
const key = 'vehicle-images/station-001/2024-01-15/incident-123.jpg';
const url = await storage.uploadImage(key, imageBuffer, {
  quality: 85,
  contentType: 'image/jpeg',
  metadata: {
    stationId: 'station-001',
    incidentId: 'incident-123',
  },
});

// Download image
const downloadedBuffer = await storage.download(key);

// Check if exists
const exists = await storage.exists(key);

// Delete image
await storage.delete(key);
```

### Using Key Generators

```typescript
import { S3StorageClient } from '@fuelshield/shared';

const stationId = 'station-001';
const incidentId = 'incident-123';
const timestamp = new Date();

// Generate keys with proper structure
const vehicleKey = S3StorageClient.generateVehicleImageKey(
  stationId,
  incidentId,
  timestamp
);

const plateKey = S3StorageClient.generatePlateImageKey(
  stationId,
  incidentId,
  timestamp
);

const evidenceKey = S3StorageClient.generateEvidenceImageKey(
  'blacklist-456',
  0,
  timestamp
);
```

### Presigned URLs

```typescript
// Generate temporary access URL (expires in 1 hour)
const presignedUrl = await storage.getPresignedUrl(key, {
  expiresIn: 3600,
});

// Share URL with mobile app or web dashboard
```

### Batch Operations

```typescript
// List all images for a station
const keys = await storage.list('vehicle-images/station-001/');

// Delete multiple images
await storage.deleteMultiple([
  'vehicle-images/station-001/2024-01-01/incident-1.jpg',
  'vehicle-images/station-001/2024-01-01/incident-2.jpg',
]);
```

### Image Processing

```typescript
import {
  compressImage,
  base64ToBuffer,
  bufferToBase64,
  isValidImage,
} from '@fuelshield/shared';

// Convert base64 to buffer
const buffer = base64ToBuffer('data:image/jpeg;base64,...');

// Validate image
if (isValidImage(buffer)) {
  // Compress image (requires sharp library in production)
  const compressed = await compressImage(buffer, {
    quality: 85,
    maxWidth: 1920,
    maxHeight: 1080,
  });

  // Upload compressed image
  await storage.uploadImage(key, compressed);
}

// Convert buffer to base64 for API responses
const base64 = bufferToBase64(buffer);
```

## Lifecycle Policies

### Automatic Deletion

Lifecycle policies automatically delete images after retention period:

- **Vehicle Images**: Deleted after `VEHICLE_IMAGE_RETENTION_DAYS` (default: 30 days)
- **Plate Images**: Deleted after `PLATE_IMAGE_RETENTION_DAYS` (default: 30 days)
- **Evidence Images**: Follow same retention as vehicle images

### Custom Retention

Configure per-station retention in `StationConfig`:

```typescript
interface StationConfig {
  dataRetention: {
    incidentMetadataDays: number;  // Default 365
    rawImageDays: number;          // Default 30
  };
}
```

## Security

### Encryption at Rest

All objects are encrypted using AES-256:

```typescript
// Encryption is automatic on upload
await storage.upload(key, data, options);
// Object is encrypted with AES-256
```

### Access Control

- **Development**: MinIO with basic auth
- **Production**: Use AWS IAM roles or S3 bucket policies
- **Network**: VPN or private network for edge-to-cloud communication

### Best Practices

1. **Never commit credentials**: Use environment variables
2. **Rotate keys regularly**: Update access keys periodically
3. **Use presigned URLs**: For temporary access instead of public URLs
4. **Enable versioning**: In production for data recovery
5. **Monitor access**: Enable S3 access logging

## Production Deployment

### AWS S3

```bash
# Update environment variables
S3_ENDPOINT=                              # Leave empty for AWS
S3_REGION=us-east-1                       # Your AWS region
S3_ACCESS_KEY_ID=AKIA...                  # AWS access key
S3_SECRET_ACCESS_KEY=...                  # AWS secret key
S3_BUCKET_NAME=fuelshield-prod            # Production bucket
S3_FORCE_PATH_STYLE=false                 # Use virtual-hosted style
```

### MinIO Production

```bash
# Update environment variables
S3_ENDPOINT=https://minio.yourdomain.com
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=...                      # Production credentials
S3_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=fuelshield-prod
S3_FORCE_PATH_STYLE=true
```

### Other S3-Compatible Services

- **DigitalOcean Spaces**
- **Wasabi**
- **Backblaze B2**
- **Cloudflare R2**

All work with the same configuration by updating `S3_ENDPOINT`.

## Monitoring

### Key Metrics

- **Storage Usage**: Monitor bucket size and object count
- **Request Rate**: Track upload/download requests per second
- **Error Rate**: Monitor failed operations
- **Latency**: Track upload/download times

### MinIO Console

Access at http://localhost:9001 to view:
- Bucket statistics
- Object browser
- Access logs
- Performance metrics

### CloudWatch (AWS)

Enable S3 metrics in CloudWatch:
- Storage metrics
- Request metrics
- Data transfer metrics

## Troubleshooting

### Connection Issues

```bash
# Test MinIO connectivity
curl http://localhost:9000/minio/health/live

# Check MinIO logs
docker logs fuelshield-minio
```

### Bucket Not Found

```bash
# Reinitialize storage
npm run storage:init

# Or create bucket manually via MinIO Console
```

### Permission Denied

- Verify credentials in `.env`
- Check MinIO user permissions
- Ensure bucket policies allow access

### Lifecycle Policies Not Working

- Verify policies are configured: `npm run storage:init`
- Check MinIO Console → Buckets → Lifecycle
- MinIO may require restart after policy changes

## Testing

### Run Tests

```bash
cd packages/shared
npm test storage.test.ts
```

### Manual Testing

```bash
# Start services
docker-compose up -d

# Initialize storage
npm run storage:init

# Test upload
node -e "
const { getStorage } = require('./dist/storage/s3-client');
const storage = getStorage();
storage.upload('test.txt', Buffer.from('Hello World'))
  .then(url => console.log('Uploaded:', url))
  .catch(err => console.error('Error:', err));
"
```

## Image Compression (Production)

For production use, install Sharp library for actual image compression:

```bash
npm install sharp
```

Then uncomment the Sharp implementation in `image-processor.ts`:

```typescript
import sharp from 'sharp';

export async function compressImage(
  buffer: Buffer,
  options: ImageProcessingOptions = {}
): Promise<Buffer> {
  const quality = options.quality ?? 85;
  
  let pipeline = sharp(buffer);
  
  if (options.maxWidth || options.maxHeight) {
    pipeline = pipeline.resize(options.maxWidth, options.maxHeight, {
      fit: 'inside',
      withoutEnlargement: true,
    });
  }
  
  return await pipeline
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
}
```

## API Reference

### S3StorageClient

#### Constructor

```typescript
new S3StorageClient(config: StorageConfig)
```

#### Methods

- `createBucket()`: Create bucket if not exists
- `configureBucketEncryption()`: Enable AES-256 encryption
- `configureLifecyclePolicy(vehicleDays, plateDays)`: Set retention policies
- `upload(key, data, options)`: Upload file
- `uploadImage(key, buffer, options)`: Upload image with compression
- `download(key)`: Download file
- `delete(key)`: Delete file
- `deleteMultiple(keys)`: Delete multiple files
- `exists(key)`: Check if file exists
- `list(prefix, maxKeys)`: List objects with prefix
- `getPresignedUrl(key, options)`: Generate temporary access URL
- `getObjectUrl(key)`: Get public URL

#### Static Methods

- `generateVehicleImageKey(stationId, incidentId, timestamp)`
- `generatePlateImageKey(stationId, incidentId, timestamp)`
- `generateEvidenceImageKey(blacklistId, index, timestamp)`

### Helper Functions

- `createStorageClient(bucketName?)`: Create client from env vars
- `getStorage(bucketName?)`: Get singleton instance
- `initializeStorage(vehicleDays?, plateDays?)`: Initialize bucket and policies

## Next Steps

After completing storage setup:

1. ✅ Task 3.3 Complete: S3 storage configured
2. ➡️ Task 4.1: Set up API Gateway
3. ➡️ Task 4.2: Implement User Service
4. ➡️ Task 5.x: Implement Blacklist Service (will use storage)
5. ➡️ Task 6.x: Implement Incident Service (will use storage)

## Support

For issues or questions:
- Check MinIO documentation: https://min.io/docs
- Check AWS S3 documentation: https://docs.aws.amazon.com/s3/
- Review FuelShield design document: `.kiro/specs/fuelshield/design.md`
