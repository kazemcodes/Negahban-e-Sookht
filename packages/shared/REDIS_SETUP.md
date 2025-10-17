# Redis Setup and Configuration

This document describes the Redis infrastructure for FuelShield, including caching strategies, pub/sub channels, and high availability configuration.

## Overview

Redis is used in FuelShield for:
1. **Caching**: Blacklist entries, station configurations, and frequently accessed data
2. **Pub/Sub**: Real-time messaging for blacklist updates, alerts, and system events
3. **Rate Limiting**: API request throttling per user and IP
4. **Session Management**: User session storage

## Architecture

### Standalone Mode (Development)
- Single Redis instance
- Suitable for development and testing
- Configured in `docker-compose.yml`

### Cluster Mode (Production)
- Redis Cluster with multiple nodes
- High availability with automatic failover
- Horizontal scalability
- Configured via environment variables

## Configuration

### Environment Variables

```bash
# Standalone mode (default)
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=your_password_here

# Cluster mode
REDIS_CLUSTER_MODE=true
REDIS_CLUSTER_NODES=node1:6379,node2:6379,node3:6379
REDIS_PASSWORD=your_password_here
```

### Docker Compose Configuration

The development environment uses a single Redis instance with:
- **Persistence**: AOF (Append-Only File) enabled
- **Memory Policy**: `allkeys-lru` with 256MB max memory
- **Health Checks**: Automatic health monitoring

```yaml
redis:
  image: redis:7-alpine
  command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
  ports:
    - "6379:6379"
  volumes:
    - redis_data:/data
```

## Cache Strategies

### 1. Blacklist Cache

**Purpose**: Cache blacklist entries to reduce database queries during ANPR detection

**TTL**: 5 minutes (300 seconds)

**Key Pattern**: `blacklist:{plateNumber}`

**Invalidation Strategy**:
- Invalidate on blacklist add/update/delete
- Pub/sub notification triggers cache invalidation on all services
- Full cache refresh every 5 minutes

**Usage**:
```typescript
import { BlacklistCache, CacheManager, getRedis } from '@fuelshield/shared';

const redis = getRedis();
const cacheManager = new CacheManager(redis);
const blacklistCache = new BlacklistCache(cacheManager);

// Get cached entry
const entry = await blacklistCache.get('ABC123');

// Set entry
await blacklistCache.set('ABC123', { id: '1', plateNumber: 'ABC123', reason: 'Smuggling' });

// Invalidate single entry
await blacklistCache.del('ABC123');

// Invalidate all blacklist cache
await blacklistCache.invalidateAll();
```

### 2. Station Configuration Cache

**Purpose**: Cache station and camera configurations to reduce database load

**TTL**: 10 minutes (600 seconds)

**Key Pattern**: `station_config:{stationId}`

**Invalidation Strategy**:
- Invalidate on configuration update
- Pub/sub notification triggers cache refresh
- Edge devices subscribe to config updates

**Usage**:
```typescript
import { StationConfigCache, CacheManager, getRedis } from '@fuelshield/shared';

const redis = getRedis();
const cacheManager = new CacheManager(redis);
const configCache = new StationConfigCache(cacheManager);

// Get cached config
const config = await configCache.get('station-001');

// Set config
await configCache.set('station-001', { stationId: 'station-001', cameras: [...] });

// Invalidate
await configCache.del('station-001');
```

### 3. Rate Limiting

**Purpose**: Prevent API abuse and ensure fair resource usage

**Window**: Configurable (default: 60 seconds)

**Key Pattern**: `ratelimit:{identifier}:{windowTimestamp}`

**Usage**:
```typescript
import { RateLimiter, getRedis } from '@fuelshield/shared';

const redis = getRedis();
const rateLimiter = new RateLimiter(redis);

// Check rate limit (100 requests per 60 seconds)
const result = await rateLimiter.checkLimit('user:123', 100, 60);

if (!result.allowed) {
  throw new Error(`Rate limit exceeded. Reset at ${result.resetAt}`);
}

console.log(`Remaining requests: ${result.remaining}`);
```

### 4. Stale-While-Revalidate Pattern

**Purpose**: Serve stale data while refreshing in background for better performance

**Usage**:
```typescript
import { CacheManager, getRedis } from '@fuelshield/shared';

const redis = getRedis();
const cacheManager = new CacheManager(redis);

// Fetch with stale-while-revalidate
const data = await cacheManager.getStaleWhileRevalidate(
  'expensive-query',
  async () => {
    // Expensive database query
    return await db.query('SELECT * FROM incidents WHERE ...');
  },
  {
    ttl: 300,        // Fresh for 5 minutes
    staleTime: 600,  // Serve stale for up to 10 minutes
  }
);
```

## Pub/Sub Channels

### Channel Naming Convention

All channels follow the pattern: `{domain}:{action}` or `{domain}:{subdomain}:{action}`

### Available Channels

#### Blacklist Updates
- `blacklist:added` - New blacklist entry added
- `blacklist:updated` - Blacklist entry updated
- `blacklist:removed` - Blacklist entry removed
- `blacklist:sync` - Consolidated channel for all blacklist changes (used by edge devices)

#### Real-time Alerts
- `alert:high` - High priority alerts (blacklist matches)
- `alert:medium` - Medium priority alerts (suspicious behavior)
- `alert:low` - Low priority alerts (verification queue)

#### Station Configuration
- `station:config:updated` - Station configuration changed
- `camera:config:updated` - Camera configuration changed

#### Incidents
- `incident:created` - New incident created
- `incident:verified` - Incident verified by operator

#### Pump Control
- `pump:block` - Pump block command
- `pump:unblock` - Pump unblock command

#### System Events
- `edge:online` - Edge device came online
- `edge:offline` - Edge device went offline

### Message Formats

#### Blacklist Message
```typescript
interface BlacklistMessage {
  id: string;
  plateNumber: string;
  action: 'added' | 'updated' | 'removed';
  timestamp: string;
  data?: any;
}
```

#### Alert Message
```typescript
interface PubSubAlertMessage {
  incidentId: string;
  stationId: string;
  plateNumber: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  timestamp: string;
  vehicleImage: string;
  plateImage: string;
  confidence: number;
  blacklistMatch: boolean;
  suspicionScore: number;
}
```

#### Pump Control Message
```typescript
interface PumpControlMessage {
  stationId: string;
  pumpId: string;
  action: 'BLOCK' | 'UNBLOCK';
  plateNumber: string;
  reason: string;
  timestamp: string;
}
```

### Publishing Messages

```typescript
import { PubSubManager, getRedis } from '@fuelshield/shared';

const redis = getRedis();
const pubsub = new PubSubManager(redis);

// Publish blacklist update
await pubsub.publishBlacklistUpdate({
  id: '123',
  plateNumber: 'ABC123',
  action: 'added',
  timestamp: new Date().toISOString(),
  data: { reason: 'Smuggling suspect' }
});

// Publish alert
await pubsub.publishAlert({
  incidentId: 'inc-456',
  stationId: 'station-001',
  plateNumber: 'ABC123',
  priority: 'HIGH',
  timestamp: new Date().toISOString(),
  vehicleImage: 's3://bucket/vehicle.jpg',
  plateImage: 's3://bucket/plate.jpg',
  confidence: 0.95,
  blacklistMatch: true,
  suspicionScore: 0.85
});

// Publish pump control
await pubsub.publishPumpControl({
  stationId: 'station-001',
  pumpId: 'pump-3',
  action: 'BLOCK',
  plateNumber: 'ABC123',
  reason: 'Blacklist match',
  timestamp: new Date().toISOString()
});
```

### Subscribing to Messages

```typescript
import { PubSubManager, getRedis } from '@fuelshield/shared';

const redis = getRedis();
const pubsub = new PubSubManager(redis);

// Subscribe to blacklist updates
await pubsub.subscribeToBlacklistUpdates((message) => {
  console.log('Blacklist update:', message);
  // Invalidate cache, update local database, etc.
});

// Subscribe to high priority alerts
await pubsub.subscribeToAlerts(['HIGH'], (message) => {
  console.log('High priority alert:', message);
  // Send notifications, trigger pump block, etc.
});

// Subscribe to pump control commands (edge device)
await pubsub.subscribeToPumpControl('station-001', (message) => {
  console.log('Pump control command:', message);
  // Execute pump block/unblock
});

// Subscribe to station config updates (edge device)
await pubsub.subscribeToStationConfig('station-001', (message) => {
  console.log('Config update:', message);
  // Apply new configuration
});
```

## High Availability Configuration

### Redis Cluster Setup

For production deployments, use Redis Cluster for high availability:

1. **Minimum 3 master nodes** for quorum
2. **1 replica per master** for failover
3. **Automatic failover** when master fails
4. **Data sharding** across nodes

### Example Cluster Configuration

```bash
# Environment variables for cluster mode
REDIS_CLUSTER_MODE=true
REDIS_CLUSTER_NODES=redis-node1:6379,redis-node2:6379,redis-node3:6379
REDIS_PASSWORD=strong_password_here
```

### Cluster Deployment (Kubernetes)

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: redis-cluster-config
data:
  redis.conf: |
    cluster-enabled yes
    cluster-config-file nodes.conf
    cluster-node-timeout 5000
    appendonly yes
    maxmemory 2gb
    maxmemory-policy allkeys-lru
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: redis-cluster
spec:
  serviceName: redis-cluster
  replicas: 6
  selector:
    matchLabels:
      app: redis-cluster
  template:
    metadata:
      labels:
        app: redis-cluster
    spec:
      containers:
      - name: redis
        image: redis:7-alpine
        ports:
        - containerPort: 6379
          name: client
        - containerPort: 16379
          name: gossip
        command:
        - redis-server
        - /conf/redis.conf
        volumeMounts:
        - name: conf
          mountPath: /conf
        - name: data
          mountPath: /data
      volumes:
      - name: conf
        configMap:
          name: redis-cluster-config
  volumeClaimTemplates:
  - metadata:
      name: data
    spec:
      accessModes: [ "ReadWriteOnce" ]
      resources:
        requests:
          storage: 10Gi
```

## Performance Optimization

### Connection Pooling

The Redis client automatically manages connection pooling. For optimal performance:

- **Max connections**: Automatically managed by ioredis
- **Retry strategy**: Exponential backoff (50ms * attempts, max 2000ms)
- **Max retries per request**: 3

### Memory Management

Configure memory limits and eviction policies:

```bash
# In docker-compose.yml or redis.conf
maxmemory 256mb              # Development
maxmemory 2gb                # Production
maxmemory-policy allkeys-lru # Evict least recently used keys
```

### Persistence

Two persistence options:

1. **AOF (Append-Only File)**: Enabled by default, logs every write
2. **RDB (Snapshots)**: Periodic snapshots (optional)

For FuelShield, AOF is recommended for data durability.

## Monitoring

### Health Checks

```typescript
import { getRedis } from '@fuelshield/shared';

const redis = getRedis();

// Ping Redis
const pong = await redis.ping();
console.log('Redis status:', pong); // "PONG"

// Get Redis info
const info = await redis.info('stats');
console.log('Redis stats:', info);
```

### Key Metrics to Monitor

1. **Memory usage**: `used_memory` and `used_memory_peak`
2. **Hit rate**: `keyspace_hits / (keyspace_hits + keyspace_misses)`
3. **Connected clients**: `connected_clients`
4. **Commands per second**: `instantaneous_ops_per_sec`
5. **Evicted keys**: `evicted_keys`
6. **Pub/sub channels**: `pubsub_channels`

### Prometheus Metrics

Use Redis Exporter for Prometheus integration:

```yaml
# docker-compose.yml
redis-exporter:
  image: oliver006/redis_exporter:latest
  ports:
    - "9121:9121"
  environment:
    REDIS_ADDR: redis:6379
  depends_on:
    - redis
```

## Troubleshooting

### Connection Issues

```typescript
// Check connection
const redis = getRedis();
try {
  await redis.ping();
  console.log('Redis connected');
} catch (error) {
  console.error('Redis connection failed:', error);
}
```

### Memory Issues

If Redis runs out of memory:
1. Check `maxmemory` setting
2. Review eviction policy
3. Reduce TTL values
4. Increase memory limit or add more nodes

### Pub/Sub Issues

If messages aren't being received:
1. Verify subscriber is connected
2. Check channel names match exactly
3. Ensure subscriber connection is separate from publisher
4. Monitor `pubsub_channels` metric

## Security

### Authentication

Always use password authentication in production:

```bash
REDIS_PASSWORD=strong_random_password_here
```

### Network Security

1. **Firewall**: Restrict Redis port (6379) to application servers only
2. **TLS**: Enable TLS for encrypted connections (Redis 6+)
3. **VPN**: Use VPN for edge-to-cloud Redis connections

### ACL (Access Control Lists)

Redis 6+ supports ACLs for fine-grained permissions:

```bash
# Create read-only user
ACL SETUSER readonly on >password ~* -@all +@read

# Create pub/sub only user
ACL SETUSER pubsub on >password -@all +publish +subscribe
```

## Testing

### Unit Tests

Test Redis operations in isolation:

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { RedisClient } from '@fuelshield/shared';

describe('RedisClient', () => {
  let redis: RedisClient;

  beforeAll(() => {
    redis = new RedisClient({
      host: 'localhost',
      port: 6379,
    });
  });

  afterAll(async () => {
    await redis.close();
  });

  it('should set and get value', async () => {
    await redis.set('test-key', 'test-value');
    const value = await redis.get('test-key');
    expect(value).toBe('test-value');
  });

  it('should handle TTL', async () => {
    await redis.set('ttl-key', 'value', 1);
    const ttl = await redis.ttl('ttl-key');
    expect(ttl).toBeLessThanOrEqual(1);
  });
});
```

### Integration Tests

Test pub/sub functionality:

```typescript
import { describe, it, expect } from 'vitest';
import { PubSubManager, getRedis } from '@fuelshield/shared';

describe('PubSubManager', () => {
  it('should publish and receive messages', async () => {
    const redis = getRedis();
    const pubsub = new PubSubManager(redis);

    const received: any[] = [];
    
    await pubsub.subscribeToAlerts(['HIGH'], (message) => {
      received.push(message);
    });

    await pubsub.publishAlert({
      incidentId: 'test-123',
      stationId: 'station-001',
      plateNumber: 'TEST123',
      priority: 'HIGH',
      timestamp: new Date().toISOString(),
      vehicleImage: 'test.jpg',
      plateImage: 'test-plate.jpg',
      confidence: 0.95,
      blacklistMatch: true,
      suspicionScore: 0.85
    });

    // Wait for message
    await new Promise(resolve => setTimeout(resolve, 100));

    expect(received).toHaveLength(1);
    expect(received[0].plateNumber).toBe('TEST123');
  });
});
```

## Best Practices

1. **Use appropriate TTLs**: Balance between cache freshness and database load
2. **Invalidate proactively**: Clear cache when data changes
3. **Monitor memory usage**: Set alerts for high memory usage
4. **Use pub/sub for real-time updates**: Don't poll for changes
5. **Separate connections for pub/sub**: Use dedicated connections for subscribers
6. **Handle connection failures**: Implement retry logic and fallbacks
7. **Use key prefixes**: Organize keys with consistent naming patterns
8. **Avoid large values**: Keep cached values under 1MB
9. **Use pipelining**: Batch multiple commands for better performance
10. **Monitor slow commands**: Use `SLOWLOG` to identify performance issues

## References

- [Redis Documentation](https://redis.io/documentation)
- [ioredis Documentation](https://github.com/redis/ioredis)
- [Redis Cluster Tutorial](https://redis.io/docs/management/scaling/)
- [Redis Pub/Sub](https://redis.io/docs/manual/pubsub/)
