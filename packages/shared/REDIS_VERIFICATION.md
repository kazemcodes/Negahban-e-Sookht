# Redis Setup Verification

This document provides instructions for verifying the Redis infrastructure setup for FuelShield.

## Prerequisites

Before running tests, ensure Redis is running:

```bash
# Start Redis using Docker Compose
docker-compose up -d redis

# Verify Redis is running
docker-compose ps redis

# Check Redis logs
docker-compose logs redis
```

## Verification Steps

### 1. Check Redis Connection

```bash
# Test Redis connection using redis-cli
docker exec -it fuelshield-redis redis-cli ping
# Expected output: PONG
```

### 2. Run Unit Tests

```bash
# Run all tests in the shared package
npm test --workspace=@fuelshield/shared

# Run only Redis tests
npm test --workspace=@fuelshield/shared -- redis.test.ts
```

### 3. Manual Testing

You can manually test Redis functionality using Node.js:

```typescript
import { getRedis, CacheManager, PubSubManager } from '@fuelshield/shared';

// Test basic connection
const redis = getRedis();
const pong = await redis.ping();
console.log('Redis status:', pong); // Should print "PONG"

// Test caching
const cacheManager = new CacheManager(redis);
await cacheManager.set('test-key', 'test-value', { ttl: 60 });
const value = await cacheManager.get('test-key');
console.log('Cached value:', value); // Should print "test-value"

// Test pub/sub
const pubsub = new PubSubManager(redis);

// Subscribe to alerts
await pubsub.subscribeToAlerts(['HIGH'], (message) => {
  console.log('Received alert:', message);
});

// Publish an alert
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
```

## Test Coverage

The Redis test suite covers:

### RedisClient
- ✅ Connection and ping
- ✅ String value storage and retrieval
- ✅ JSON value storage and retrieval
- ✅ TTL (Time To Live) management
- ✅ Key deletion
- ✅ Key existence checks
- ✅ Counter operations (incr, incrBy)
- ✅ Set operations (sadd, smembers, sismember, srem)
- ✅ Sorted set operations (zadd, zrange, zrangeWithScores)
- ✅ Pattern-based key deletion

### CacheManager
- ✅ Caching with prefixes
- ✅ Get-or-set pattern
- ✅ Prefix-based invalidation
- ✅ Stale-while-revalidate pattern

### BlacklistCache
- ✅ Blacklist entry caching
- ✅ Entry deletion
- ✅ Full blacklist caching
- ✅ Cache invalidation

### StationConfigCache
- ✅ Station configuration caching
- ✅ Configuration deletion

### RateLimiter
- ✅ Request limiting within threshold
- ✅ Request blocking when limit exceeded
- ✅ Rate limit reset

### PubSubManager
- ✅ Blacklist update publishing and subscription
- ✅ Alert publishing and subscription
- ✅ Priority-based alert filtering
- ✅ Pump control command messaging
- ✅ Station configuration update messaging
- ✅ Channel definition verification

## Expected Test Results

When Redis is running, all tests should pass:

```
✓ src/__tests__/redis.test.ts (28)
  ✓ Redis Infrastructure (28)
    ✓ RedisClient (10)
    ✓ CacheManager (3)
    ✓ BlacklistCache (4)
    ✓ StationConfigCache (2)
    ✓ RateLimiter (3)
    ✓ PubSubManager (6)

Test Files  1 passed (1)
     Tests  28 passed (28)
```

## Troubleshooting

### Connection Refused Error

If you see `ECONNREFUSED 127.0.0.1:6379`:

1. Check if Redis is running:
   ```bash
   docker-compose ps redis
   ```

2. Start Redis if it's not running:
   ```bash
   docker-compose up -d redis
   ```

3. Check Redis logs for errors:
   ```bash
   docker-compose logs redis
   ```

### Timeout Errors

If tests timeout:

1. Increase the test timeout in `vitest.config.ts`:
   ```typescript
   export default defineConfig({
     test: {
       testTimeout: 30000, // 30 seconds
     },
   });
   ```

2. Check Redis performance:
   ```bash
   docker exec -it fuelshield-redis redis-cli info stats
   ```

### Memory Issues

If Redis runs out of memory:

1. Check memory usage:
   ```bash
   docker exec -it fuelshield-redis redis-cli info memory
   ```

2. Increase maxmemory in `docker-compose.yml`:
   ```yaml
   redis:
     command: redis-server --appendonly yes --maxmemory 512mb --maxmemory-policy allkeys-lru
   ```

3. Restart Redis:
   ```bash
   docker-compose restart redis
   ```

## Performance Benchmarks

Expected performance metrics:

- **Ping latency**: < 1ms
- **GET operation**: < 1ms
- **SET operation**: < 1ms
- **Pub/Sub message delivery**: < 10ms
- **Pattern-based key deletion**: < 100ms for 1000 keys

You can benchmark Redis using:

```bash
docker exec -it fuelshield-redis redis-benchmark -q -n 10000
```

## Integration with Services

### Blacklist Service

The Blacklist Service uses Redis for:
- Caching blacklist entries (5-minute TTL)
- Publishing blacklist updates to edge devices
- Rate limiting API requests

### Incident Service

The Incident Service uses Redis for:
- Caching station configurations
- Publishing real-time alerts
- Tracking incident statistics

### Edge Devices

Edge devices use Redis for:
- Subscribing to blacklist updates
- Subscribing to configuration changes
- Publishing detection events

## Production Considerations

### High Availability

For production, configure Redis Cluster:

```bash
# Set environment variables
REDIS_CLUSTER_MODE=true
REDIS_CLUSTER_NODES=redis-node1:6379,redis-node2:6379,redis-node3:6379
REDIS_PASSWORD=strong_password_here
```

### Monitoring

Monitor these Redis metrics:

1. **Memory usage**: `used_memory` and `used_memory_peak`
2. **Hit rate**: `keyspace_hits / (keyspace_hits + keyspace_misses)`
3. **Connected clients**: `connected_clients`
4. **Commands per second**: `instantaneous_ops_per_sec`
5. **Evicted keys**: `evicted_keys`
6. **Pub/sub channels**: `pubsub_channels`

### Security

1. **Enable password authentication**:
   ```bash
   REDIS_PASSWORD=strong_random_password
   ```

2. **Use TLS for connections** (Redis 6+)

3. **Restrict network access** to Redis port (6379)

4. **Use ACLs** for fine-grained permissions (Redis 6+)

## Conclusion

The Redis infrastructure is fully implemented and ready for use. All caching strategies, pub/sub channels, and cache invalidation mechanisms are in place and tested.

Key features:
- ✅ Redis client with cluster support
- ✅ Cache manager with multiple strategies
- ✅ Blacklist and station config caching
- ✅ Rate limiting
- ✅ Pub/sub for real-time messaging
- ✅ Comprehensive test coverage
- ✅ Production-ready configuration

For more details, see:
- [REDIS_SETUP.md](./REDIS_SETUP.md) - Complete setup and usage guide
- [redis-client.ts](./src/cache/redis-client.ts) - Redis client implementation
- [cache-manager.ts](./src/cache/cache-manager.ts) - Cache management
- [pubsub.ts](./src/cache/pubsub.ts) - Pub/sub implementation
