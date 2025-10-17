/**
 * Blacklist Sync Demo
 * 
 * This example demonstrates the complete blacklist update broadcasting flow:
 * 1. Edge device connects via WebSocket
 * 2. Edge device performs initial full sync
 * 3. Station manager adds/updates/removes blacklist entries
 * 4. Edge device receives real-time updates
 * 5. Edge device performs periodic sync as fallback
 */

import WebSocket from 'ws';

// Simulated edge device client
class EdgeDeviceSimulator {
  private ws: WebSocket | null = null;
  private localCache: Map<string, any> = new Map();
  private lastSyncTime: string | null = null;

  constructor(
    private deviceId: string,
    private websocketUrl: string,
    private apiUrl: string
  ) {}

  async start() {
    console.log(`[${this.deviceId}] Starting edge device simulator...`);

    // Step 1: Perform initial full sync
    await this.performFullSync();

    // Step 2: Connect to WebSocket for real-time updates
    this.connectWebSocket();

    // Step 3: Set up periodic sync (every 5 minutes)
    setInterval(() => {
      this.performIncrementalSync();
    }, 300000);

    console.log(`[${this.deviceId}] Edge device simulator started`);
  }

  private connectWebSocket() {
    console.log(`[${this.deviceId}] Connecting to WebSocket...`);

    this.ws = new WebSocket(this.websocketUrl);

    this.ws.on('open', () => {
      console.log(`[${this.deviceId}] ✓ WebSocket connected`);

      // Subscribe to blacklist updates
      this.ws?.send(
        JSON.stringify({
          type: 'SUBSCRIBE',
          payload: {
            channels: ['blacklist_updates'],
          },
        })
      );

      // Send periodic ping
      setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'PING' }));
        }
      }, 30000);
    });

    this.ws.on('message', (data: string) => {
      const message = JSON.parse(data.toString());
      this.handleWebSocketMessage(message);
    });

    this.ws.on('close', () => {
      console.log(`[${this.deviceId}] ✗ WebSocket disconnected`);
      // In production, implement reconnection logic here
    });

    this.ws.on('error', (error: Error) => {
      console.error(`[${this.deviceId}] WebSocket error:`, error.message);
    });
  }

  private handleWebSocketMessage(message: any) {
    switch (message.type) {
      case 'BLACKLIST_UPDATE':
        const { action, plateNumber, entryId, reason, status } = message.payload;
        console.log(
          `[${this.deviceId}] 📡 Real-time update: ${action} - ${plateNumber}`
        );

        // Apply update to local cache
        switch (action) {
          case 'ADD':
            this.localCache.set(entryId, {
              id: entryId,
              plateNumber,
              reason,
              status,
            });
            console.log(
              `[${this.deviceId}]    ✓ Added to cache (total: ${this.localCache.size})`
            );
            break;

          case 'UPDATE':
            if (this.localCache.has(entryId)) {
              this.localCache.set(entryId, {
                ...this.localCache.get(entryId),
                reason,
                status,
              });
              console.log(`[${this.deviceId}]    ✓ Updated in cache`);
            }
            break;

          case 'REMOVE':
            this.localCache.delete(entryId);
            console.log(
              `[${this.deviceId}]    ✓ Removed from cache (total: ${this.localCache.size})`
            );
            break;
        }
        break;

      case 'PONG':
        // Ping response
        break;

      case 'ERROR':
        console.error(`[${this.deviceId}] Error:`, message.payload);
        break;
    }
  }

  private async performFullSync() {
    try {
      console.log(`[${this.deviceId}] 🔄 Performing full sync...`);

      const response = await fetch(`${this.apiUrl}/api/v1/blacklist/sync/full`);
      const data = await response.json();

      this.lastSyncTime = data.timestamp;
      this.localCache.clear();

      data.entries.forEach((entry: any) => {
        this.localCache.set(entry.id, entry);
      });

      console.log(
        `[${this.deviceId}] ✓ Full sync completed: ${data.total} entries`
      );
    } catch (error) {
      console.error(`[${this.deviceId}] Full sync failed:`, error);
    }
  }

  private async performIncrementalSync() {
    if (!this.lastSyncTime) {
      await this.performFullSync();
      return;
    }

    try {
      console.log(`[${this.deviceId}] 🔄 Performing incremental sync...`);

      const url = `${this.apiUrl}/api/v1/blacklist/sync/full?lastSync=${encodeURIComponent(this.lastSyncTime)}`;
      const response = await fetch(url);
      const data = await response.json();

      this.lastSyncTime = data.timestamp;

      if (data.total > 0) {
        data.entries.forEach((entry: any) => {
          this.localCache.set(entry.id, entry);
        });

        console.log(
          `[${this.deviceId}] ✓ Incremental sync: ${data.total} new entries`
        );
      } else {
        console.log(`[${this.deviceId}] ✓ Incremental sync: No new entries`);
      }
    } catch (error) {
      console.error(`[${this.deviceId}] Incremental sync failed:`, error);
    }
  }

  getCacheSize(): number {
    return this.localCache.size;
  }

  getCacheEntry(plateNumber: string): any {
    for (const entry of this.localCache.values()) {
      if (entry.plateNumber === plateNumber) {
        return entry;
      }
    }
    return null;
  }
}

// Demo execution
async function runDemo() {
  const WEBSOCKET_URL = 'ws://localhost:3001/ws/blacklist';
  const API_URL = 'http://localhost:3001';

  console.log('='.repeat(60));
  console.log('Blacklist Update Broadcasting Demo');
  console.log('='.repeat(60));
  console.log();

  // Simulate multiple edge devices
  const device1 = new EdgeDeviceSimulator('EDGE-001', WEBSOCKET_URL, API_URL);
  const device2 = new EdgeDeviceSimulator('EDGE-002', WEBSOCKET_URL, API_URL);

  await device1.start();
  await device2.start();

  console.log();
  console.log('Edge devices are now running and listening for updates.');
  console.log();
  console.log('Try the following operations:');
  console.log('1. Add a blacklist entry:');
  console.log('   POST http://localhost:3001/api/v1/blacklist');
  console.log('   Body: { "plateNumber": "12ABC345", "reason": "Suspected smuggling" }');
  console.log();
  console.log('2. Update a blacklist entry:');
  console.log('   PUT http://localhost:3001/api/v1/blacklist/:id');
  console.log('   Body: { "reason": "Confirmed smuggling" }');
  console.log();
  console.log('3. Delete a blacklist entry:');
  console.log('   DELETE http://localhost:3001/api/v1/blacklist/:id');
  console.log();
  console.log('4. Trigger full sync:');
  console.log('   POST http://localhost:3001/api/v1/blacklist/sync/request');
  console.log();
  console.log('Watch the console for real-time updates on both edge devices!');
  console.log('='.repeat(60));
}

// Run demo if executed directly
if (require.main === module) {
  runDemo().catch(console.error);
}

export { EdgeDeviceSimulator };
