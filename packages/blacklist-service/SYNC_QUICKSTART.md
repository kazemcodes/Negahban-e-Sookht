# Blacklist Sync Quick Start Guide

## Overview

The blacklist service provides real-time update broadcasting to edge devices using WebSocket and Redis pub/sub, with HTTP-based sync as a fallback mechanism.

## For Edge Device Developers

### 1. Install Dependencies

```bash
npm install ws @fuelshield/shared
```

### 2. Basic Usage

```typescript
import { BlacklistSyncClient } from '@fuelshield/edge';

const syncClient = new BlacklistSyncClient({
  cloudApiUrl: 'http://cloud-api:3001',
  websocketUrl: 'ws://cloud-api:3001/ws/blacklist',
  syncInterval: 300000, // 5 minutes
  
  onUpdate: (message) => {
    // Handle real-time update
    switch (message.action) {
      case 'added':
        localCache.add(message.plateNumber, message.data);
        break;
      case 'updated':
        localCache.update(message.plateNumber, message.data);
        break;
      case 'removed':
        localCache.remove(message.plateNumber);
        break;
    }
  },
  
  onFullSync: (entries) => {
    // Replace entire local cache
    localCache.replaceAll(entries);
  },
  
  onError: (error) => {
    console.error('Sync error:', error);
  }
});

// Start syncing
await syncClient.start();

// Stop syncing (on shutdown)
syncClient.stop();
```

### 3. WebSocket Message Format

**Incoming Messages:**

```typescript
// Blacklist update
{
  type: 'BLACKLIST_UPDATE',
  timestamp: '2024-01-01T12:00:00Z',
  messageId: 'uuid',
  payload: {
    action: 'ADD' | 'UPDATE' | 'REMOVE',
    plateNumber: '12ABC345',
    entryId: 'uuid',
    reason: 'Suspected smuggling',
    status: 'ACTIVE'
  }
}

// Ping response
{
  type: 'PONG',
  timestamp: '2024-01-01T12:00:00Z',
  messageId: 'uuid'
}

// Error
{
  type: 'ERROR',
  timestamp: '2024-01-01T12:00:00Z',
  messageId: 'uuid',
  payload: {
    code: 'ERROR_CODE',
    message: 'Error description'
  }
}
```

**Outgoing Messages:**

```typescript
// Subscribe to updates
{
  type: 'SUBSCRIBE',
  payload: {
    channels: ['blacklist_updates']
  }
}

// Keepalive ping
{
  type: 'PING'
}

// Unsubscribe
{
  type: 'UNSUBSCRIBE',
  payload: {
    channels: ['blacklist_updates']
  }
}
```

## For Backend Developers

### 1. Broadcasting Updates

Updates are automatically broadcast when using the repository with broadcaster:

```typescript
import { BlacklistBroadcaster } from './broadcaster';
import { PubSubManager } from '@fuelshield/shared';

const pubsub = new PubSubManager(redisClient);
const broadcaster = new BlacklistBroadcaster(pubsub);

// Add entry (automatically broadcasts)
const entry = await repository.create(data, userId);
await broadcaster.broadcastAdd(entry);

// Update entry (automatically broadcasts)
const updated = await repository.update(id, data);
await broadcaster.broadcastUpdate(updated, data);

// Remove entry (automatically broadcasts)
await repository.delete(id);
await broadcaster.broadcastRemove(id, plateNumber);
```

### 2. Manual Sync Trigger

Force all edge devices to re-sync:

```bash
curl -X POST http://localhost:3001/api/v1/blacklist/sync/request
```

Response:
```json
{
  "success": true,
  "message": "Sync request broadcast to all edge devices",
  "timestamp": "2024-01-01T12:00:00Z"
}
```

## API Endpoints

### Full Sync

Get all active blacklist entries:

```bash
GET /api/v1/blacklist/sync/full
```

Response:
```json
{
  "timestamp": "2024-01-01T12:00:00Z",
  "total": 150,
  "entries": [
    {
      "id": "uuid",
      "plateNumber": "12ABC345",
      "reason": "Suspected smuggling",
      "status": "ACTIVE",
      "addedAt": "2024-01-01T10:00:00Z",
      "expiresAt": null,
      "metadata": {}
    }
  ]
}
```

### Incremental Sync

Get entries added/updated since last sync:

```bash
GET /api/v1/blacklist/sync/full?lastSync=2024-01-01T10:00:00Z
```

### Sync Status

Get metadata about current blacklist state:

```bash
GET /api/v1/blacklist/sync/status
```

Response:
```json
{
  "timestamp": "2024-01-01T12:00:00Z",
  "totalActive": 150,
  "lastModified": "2024-01-01T11:30:00Z"
}
```

### Trigger Sync

Broadcast sync request to all edge devices:

```bash
POST /api/v1/blacklist/sync/request
```

## WebSocket Connection

### Connect

```javascript
const ws = new WebSocket('ws://localhost:3001/ws/blacklist');

ws.on('open', () => {
  // Subscribe to updates
  ws.send(JSON.stringify({
    type: 'SUBSCRIBE',
    payload: { channels: ['blacklist_updates'] }
  }));
});

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log('Received:', message);
});
```

### Keepalive

Send ping every 30 seconds:

```javascript
setInterval(() => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'PING' }));
  }
}, 30000);
```

## Testing

### Run Unit Tests

```bash
cd packages/blacklist-service
npm test -- broadcaster.test.ts --run
```

### Run Demo

```bash
# Terminal 1: Start services
docker-compose up redis postgres
npm run dev

# Terminal 2: Run demo
cd packages/blacklist-service
npx ts-node examples/sync-demo.ts
```

### Manual Testing

1. Start the blacklist service
2. Connect WebSocket client to `ws://localhost:3001/ws/blacklist`
3. Add a blacklist entry via API
4. Verify update received on WebSocket

```bash
# Add entry
curl -X POST http://localhost:3001/api/v1/blacklist \
  -H "Content-Type: application/json" \
  -d '{"plateNumber":"12ABC345","reason":"Test"}'

# Update entry
curl -X PUT http://localhost:3001/api/v1/blacklist/:id \
  -H "Content-Type: application/json" \
  -d '{"reason":"Updated test"}'

# Delete entry
curl -X DELETE http://localhost:3001/api/v1/blacklist/:id
```

## Troubleshooting

### WebSocket Not Connecting

- Verify service is running: `curl http://localhost:3001/health`
- Check Redis connection: `redis-cli ping`
- Verify WebSocket path: `/ws/blacklist`

### Updates Not Received

- Check WebSocket connection state
- Verify subscription: Send `SUBSCRIBE` message
- Check Redis pub/sub: `redis-cli PSUBSCRIBE "blacklist:*"`
- Review service logs for errors

### Sync Failing

- Verify API endpoint: `curl http://localhost:3001/api/v1/blacklist/sync/status`
- Check database connection
- Review network connectivity
- Check for rate limiting

## Performance Tips

1. **Batch Updates**: Use bulk import for multiple entries
2. **Incremental Sync**: Always provide `lastSync` parameter
3. **Connection Pooling**: Reuse WebSocket connections
4. **Compression**: Enable gzip for large sync payloads
5. **Caching**: Cache sync status to reduce API calls

## Security Considerations

1. **Authentication**: Implement JWT validation for WebSocket connections
2. **Rate Limiting**: Limit sync requests per device
3. **Encryption**: Use WSS (WebSocket Secure) in production
4. **Validation**: Validate all incoming messages
5. **Monitoring**: Track connection patterns for anomalies

## Next Steps

- Review [SYNC_IMPLEMENTATION.md](./SYNC_IMPLEMENTATION.md) for detailed architecture
- Check [examples/sync-demo.ts](./examples/sync-demo.ts) for complete example
- Implement edge device sync client using `BlacklistSyncClient`
- Set up monitoring for sync metrics
- Configure alerts for sync failures
