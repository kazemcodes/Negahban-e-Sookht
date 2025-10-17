# FuelShield Infrastructure Setup

This document describes the cloud infrastructure setup for FuelShield, including PostgreSQL with TimescaleDB, Redis, and S3-compatible object storage.

## Components

### 1. PostgreSQL with TimescaleDB

**Purpose**: Primary database for storing users, blacklist entries, incidents, audit logs, and station configurations.

**Features**:
- TimescaleDB hypertables for time-series incident data
- Automated data retention policies
- Immutable audit logs
- Comprehensive indexing for performance

**Schema**:
- `users` - User accounts and authentication
- `user_stations` - User-station access mapping
- `station_configs` - Station configuration
- `camera_configs` - Camera configuration
- `blacklist` - Blacklisted license plates
- `incidents` - Detection events (TimescaleDB hypertable)
- `incident_actions` - Actions taken on incidents
- `audit_logs` - Immutable audit trail

### 2. Redis

**Purpose**: Caching and pub/sub messaging for real-time updates.

**Features**:
- Blacklist caching (5-minute TTL)
- Station configuration caching (10-minute TTL)
- Pub/sub channels for real-time alerts
- Rate limiting
- Session storage

**Pub/Sub Channels**:
- `blacklist:*` - Blacklist updates
- `alert:*` - Real-time alerts (HIGH/MEDIUM/LOW)
- `station:config:*` - Configuration updates
- `pump:*` - Pump control commands
- `edge:*` - Edge device status

### 3. S3-Compatible Object Storage

**Purpose**: Store vehicle images, plate images, and evidence photos.

**Features**:
- AES-256 encryption at rest
- Automated lifecycle policies for data retention
- Organized folder structure by date and station
- Presigned URLs for temporary access

**Folder Structure**:
```
fuelshield/
├── vehicle-images/
│   └── {station_id}/
│       └── {date}/
│           └── {incident_id}.jpg
├── plate-images/
│   └── {station_id}/
│       └── {date}/
│           └── {incident_id}.jpg
└── evidence-images/
    └── {date}/
        └── {blacklist_id}-{index}.jpg
```

## Setup Instructions

### Prerequisites

1. Docker and Docker Compose installed
2. Node.js >= 18.0.0
3. Environment variables configured (copy `.env.example` to `.env`)

### Quick Start

1. **Start infrastructure services**:
   ```bash
   docker-compose up -d postgres redis minio
   ```

2. **Build shared package**:
   ```bash
   cd packages/shared
   npm install
   npm run build
   ```

3. **Run infrastructure setup**:
   ```bash
   npm run infra:setup
   ```

   This will:
   - Initialize PostgreSQL database and run migrations
   - Verify Redis connectivity and pub/sub
   - Create S3 buckets and configure encryption/lifecycle

### Manual Setup

#### Database Setup

```bash
# Run migrations
npm run db:migrate

# Check migration status
npm run db:status

# Check database health
npm run db:health

# Run data retention cleanup (manual)
npm run db:cleanup
```

#### Storage Setup

```bash
# Initialize storage buckets
npm run storage:init
```

#### Individual Component Setup

```bash
# Setup only database
npm run infra:setup -- --skip-redis --skip-storage

# Setup only Redis
npm run infra:setup -- --skip-database --skip-storage

# Setup only storage
npm run infra:setup -- --skip-database --skip-redis
```

## Configuration

### Environment Variables

```bash
# Database
DATABASE_URL=postgresql://user:password@host:5432/database
DB_POOL_MAX=20
DB_IDLE_TIMEOUT=30000
DB_CONNECTION_TIMEOUT=10000

# Redis
REDIS_URL=redis://host:6379
REDIS_CLUSTER_MODE=false
REDIS_PASSWORD=

# S3 Storage
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=access_key
S3_SECRET_ACCESS_KEY=secret_key
S3_BUCKET_NAME=fuelshield
S3_FORCE_PATH_STYLE=true

# Data Retention
VEHICLE_IMAGE_RETENTION_DAYS=30
PLATE_IMAGE_RETENTION_DAYS=30
INCIDENT_METADATA_RETENTION_DAYS=365
```

### Data Retention Policies

Default retention periods:
- **Vehicle images**: 30 days
- **Plate images**: 30 days
- **Incident metadata**: 365 days

These can be configured per station in the `station_configs` table or via environment variables.

### Automated Cleanup

The database includes functions for automated cleanup:

```sql
-- Clean up expired incidents
SELECT cleanup_expired_incidents();

-- Expire blacklist entries
SELECT expire_blacklist_entries();
```

For production, schedule these using:
- **pg_cron** (PostgreSQL extension)
- **Kubernetes CronJob**
- **AWS EventBridge** (for RDS)
- **External cron job**

## Usage Examples

### Database Client

```typescript
import { getDatabase } from '@fuelshield/shared';

const db = getDatabase();

// Query
const result = await db.query('SELECT * FROM blacklist WHERE status = $1', ['ACTIVE']);

// Transaction
await db.transaction(async (client) => {
  await client.query('INSERT INTO blacklist ...');
  await client.query('INSERT INTO audit_logs ...');
});
```

### Redis Cache

```typescript
import { getRedis, CacheManager, BlacklistCache } from '@fuelshield/shared';

const redis = getRedis();
const cache = new CacheManager(redis);
const blacklistCache = new BlacklistCache(cache);

// Cache blacklist entry
await blacklistCache.set('ABC123', entry);

// Get cached entry
const entry = await blacklistCache.get('ABC123');

// Invalidate cache
await blacklistCache.invalidateAll();
```

### Pub/Sub

```typescript
import { getRedis, PubSubManager } from '@fuelshield/shared';

const redis = getRedis();
const pubsub = new PubSubManager(redis);

// Publish alert
await pubsub.publishAlert({
  incidentId: '...',
  stationId: '...',
  plateNumber: 'ABC123',
  priority: 'HIGH',
  // ...
});

// Subscribe to alerts
await pubsub.subscribeToAlerts(['HIGH', 'MEDIUM'], (message) => {
  console.log('Alert received:', message);
});
```

### S3 Storage

```typescript
import { getStorage, S3StorageClient } from '@fuelshield/shared';

const storage = getStorage();

// Upload image
const key = S3StorageClient.generateVehicleImageKey(stationId, incidentId, new Date());
const url = await storage.uploadImage(key, imageBuffer, { quality: 85 });

// Download image
const buffer = await storage.download(key);

// Generate presigned URL
const presignedUrl = await storage.getPresignedUrl(key, { expiresIn: 3600 });

// Delete image
await storage.delete(key);
```

## Production Deployment

### PostgreSQL

For production, use managed PostgreSQL with TimescaleDB:
- **AWS RDS** with TimescaleDB extension
- **Azure Database for PostgreSQL** with TimescaleDB
- **Timescale Cloud**
- Self-hosted with replication

Recommendations:
- Enable automated backups
- Configure read replicas for analytics queries
- Set up connection pooling (PgBouncer)
- Monitor query performance

### Redis

For production, use Redis cluster or managed service:
- **AWS ElastiCache** (cluster mode)
- **Azure Cache for Redis**
- **Redis Enterprise Cloud**
- Self-hosted Redis Cluster

Recommendations:
- Enable cluster mode for high availability
- Configure persistence (AOF + RDB)
- Set up monitoring and alerts
- Use separate instances for cache vs pub/sub if needed

### S3 Storage

For production, use managed object storage:
- **AWS S3**
- **Azure Blob Storage**
- **Google Cloud Storage**
- **MinIO** (self-hosted)

Recommendations:
- Enable versioning for critical data
- Configure cross-region replication
- Set up CloudFront/CDN for image delivery
- Monitor storage costs and usage
- Enable access logging

## Monitoring

### Health Checks

```bash
# Database health
npm run db:health

# Redis health
redis-cli ping

# Storage health (via API)
curl http://localhost:9000/minio/health/live
```

### Metrics to Monitor

**Database**:
- Connection pool utilization
- Query latency (p50, p95, p99)
- Active connections
- Disk usage
- Replication lag (if applicable)

**Redis**:
- Memory usage
- Hit/miss ratio
- Connected clients
- Pub/sub channels
- Evicted keys

**Storage**:
- Bucket size
- Request rate
- Error rate
- Data transfer costs

## Troubleshooting

### Database Connection Issues

```bash
# Check if PostgreSQL is running
docker ps | grep postgres

# Check logs
docker logs fuelshield-postgres

# Test connection
psql postgresql://fuelshield:fuelshield_dev@localhost:5432/fuelshield
```

### Redis Connection Issues

```bash
# Check if Redis is running
docker ps | grep redis

# Test connection
redis-cli -h localhost -p 6379 ping

# Check logs
docker logs fuelshield-redis
```

### Storage Issues

```bash
# Check if MinIO is running
docker ps | grep minio

# Access MinIO console
open http://localhost:9001

# Check logs
docker logs fuelshield-minio
```

## Security Considerations

1. **Database**:
   - Use strong passwords
   - Enable SSL/TLS connections
   - Restrict network access
   - Regular security updates

2. **Redis**:
   - Enable authentication
   - Use TLS for connections
   - Disable dangerous commands
   - Restrict network access

3. **Storage**:
   - Enable encryption at rest (AES-256)
   - Use IAM roles instead of access keys
   - Enable access logging
   - Configure bucket policies
   - Use presigned URLs for temporary access

## Backup and Recovery

### Database Backups

```bash
# Manual backup
pg_dump -h localhost -U fuelshield fuelshield > backup.sql

# Restore
psql -h localhost -U fuelshield fuelshield < backup.sql
```

### Redis Backups

Redis persistence is configured with AOF + RDB. Backup files are in `/data` volume.

### Storage Backups

S3 versioning and cross-region replication provide backup capabilities.

## Cost Optimization

1. **Database**: Use appropriate instance size, enable autoscaling
2. **Redis**: Configure eviction policies, monitor memory usage
3. **Storage**: Implement lifecycle policies, use intelligent tiering
4. **Images**: Compress images (JPEG quality 85%), use thumbnails

## Support

For issues or questions:
1. Check logs: `docker-compose logs [service]`
2. Review this documentation
3. Check the main README.md
4. Contact the development team
