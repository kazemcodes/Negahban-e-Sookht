# Redis Quick Start Guide

Get up and running with FuelShield's Redis infrastructure in 5 minutes.

## 1. Start Redis

```bash
# Start Redis using Docker Compose
docker-compose up -d redis

# Verify it's running
docker-compose ps redis
```

## 2. Basic Usage

### Import the modules

```typescript
import {
  getRedis,
  CacheManager,
  BlacklistCache,
  StationConfigCache,
  RateLimiter,
  PubSubManager,
} from '@fuelshield/shared';
```

### Get Redis instance

```typescript
const redis = getRedis();

// Test connection
const pong = await redis.ping();
console.log(pong); // "PONG"
```

## 3. Common Use Cases

### Cache a blacklist entry

```typescript
const cache = new CacheManager(redis);
const blacklistCache = new BlacklistCache(cache);

// Add to cache
await blacklistCache.set('ABC123', {
  id: '1',
  plateNumber: 'ABC123',
  reason: 'Smuggling suspect',
});

// Retrieve from cache
const entry = await blacklistCache.get('ABC123');
console.log(entry); // { id: '1', plateNumber: 'ABC123', ... }
```

### Publish a blacklist update

```typescript
const pubsub = new PubSubManager(redis);

await pubsub.publishBlacklistUpdate({
  id: '123',
  plateNumber: 'ABC123',
  action: 'added',
  timestamp: new Date().toISOString(),
});
```

### Subscribe to blacklist updates (Edge Device)

```typescript
const pubsub = new PubSubManager(redis);

await pubsub.subscribeToBlacklistSync((message) => {
  console.log('Blacklist update:', message);
  // Update local cache
});
```

### Publish an alert

```typescript
const pubsub = new PubSubManager(redis);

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
  suspicionScore: 0.85,
});
```

### Subscribe to alerts (Mobile App)

```typescript
const pubsub = new PubSubManager(redis);

await pubsub.subscribeToAlerts(['HIGH', 'MEDIUM'], (message) => {
  console.log('Alert received:', message);
  // Show notification to user
});
```

### Rate limit API requests

```typescript
const rateLimiter = new RateLimiter(redis);

// Allow 100 requests per 60 seconds
const result = await rateLimiter.checkLimit('user:123', 100, 60);

if (!result.allowed) {
  throw new Error(`Rate limit exceeded. Reset at ${result.resetAt}`);
}

console.log(`Remaining: ${result.remaining}`);
```

## 4. Available Pub/Sub Channels

### Blacklist
- `blacklist:added`
- `blacklist:updated`
- `blacklist:removed`
- `blacklist:sync` (for edge devices)

### Alerts
- `alert:high`
- `alert:medium`
- `alert:low`

### Configuration
- `station:config:updated`
- `camera:config:updated`

### Pump Control
- `pump:block`
- `pump:unblock`

### System Events
- `edge:online`
- `edge:offline`

## 5. Run Tests

```bash
# Make sure Redis is running
docker-compose up -d redis

# Run tests
npm test --workspace=@fuelshield/shared -- redis.test.ts
```

## 6. Environment Variables

Add to your `.env` file:

```bash
# Development (standalone)
REDIS_URL=redis://localhost:6379

# Production (cluster)
REDIS_CLUSTER_MODE=true
REDIS_CLUSTER_NODES=node1:6379,node2:6379,node3:6379
REDIS_PASSWORD=your_secure_password
```

## 7. Monitoring

Check Redis status:

```bash
# Get Redis info
docker exec -it fuelshield-redis redis-cli info

# Monitor commands in real-time
docker exec -it fuelshield-redis redis-cli monitor

# Check memory usage
docker exec -it fuelshield-redis redis-cli info memory
```

## Need More Details?

- **Setup Guide**: See [REDIS_SETUP.md](./REDIS_SETUP.md)
- **Testing Guide**: See [REDIS_VERIFICATION.md](./REDIS_VERIFICATION.md)
- **Completion Report**: See [TASK_3.2_COMPLETION.md](./TASK_3.2_COMPLETION.md)

## Common Commands

```bash
# Start Redis
docker-compose up -d redis

# Stop Redis
docker-compose stop redis

# View logs
docker-compose logs -f redis

# Restart Redis
docker-compose restart redis

# Access Redis CLI
docker exec -it fuelshield-redis redis-cli

# Flush all data (CAUTION!)
docker exec -it fuelshield-redis redis-cli FLUSHALL
```

## Troubleshooting

### Can't connect to Redis?

```bash
# Check if Redis is running
docker-compose ps redis

# Check logs for errors
docker-compose logs redis

# Restart Redis
docker-compose restart redis
```

### Tests failing?

```bash
# Make sure Redis is running
docker-compose up -d redis

# Wait a few seconds for Redis to be ready
sleep 3

# Run tests again
npm test --workspace=@fuelshield/shared
```

## That's It!

You're now ready to use Redis in FuelShield. The infrastructure handles:
- ✅ Caching with automatic TTL
- ✅ Real-time pub/sub messaging
- ✅ Rate limiting
- ✅ High availability (cluster mode)
- ✅ Automatic reconnection

Happy coding! 🚀
