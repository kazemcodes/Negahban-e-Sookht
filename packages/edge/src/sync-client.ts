// Edge Device Blacklist Sync Client
import WebSocket from 'ws';
import { BlacklistMessage } from '@fuelshield/shared';

export interface BlacklistEntry {
  id: string;
  plateNumber: string;
  reason: string;
  status: string;
  addedAt: string;
  expiresAt?: string;
  metadata?: any;
}

export interface SyncClientConfig {
  cloudApiUrl: string;
  websocketUrl: string;
  syncInterval: number; // milliseconds
  onUpdate: (message: BlacklistMessage) => void;
  onFullSync: (entries: BlacklistEntry[]) => void;
  onError: (error: Error) => void;
}

/**
 * Blacklist Sync Client for Edge Devices
 * Handles both WebSocket real-time updates and periodic full sync
 */
export class BlacklistSyncClient {
  private ws: WebSocket | null = null;
  private syncTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private lastSyncTime: string | null = null;

  constructor(private config: SyncClientConfig) {}

  /**
   * Start the sync client
   * Initiates WebSocket connection and periodic sync
   */
  async start(): Promise<void> {
    console.log('Starting blacklist sync client...');

    // Perform initial full sync
    await this.performFullSync();

    // Connect to WebSocket for real-time updates
    this.connectWebSocket();

    // Set up periodic sync as fallback
    this.syncTimer = setInterval(() => {
      this.performIncrementalSync();
    }, this.config.syncInterval);

    console.log('Blacklist sync client started');
  }

  /**
   * Stop the sync client
   */
  stop(): void {
    console.log('Stopping blacklist sync client...');

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    console.log('Blacklist sync client stopped');
  }

  /**
   * Connect to WebSocket for real-time updates
   */
  private connectWebSocket(): void {
    try {
      this.ws = new WebSocket(this.config.websocketUrl);

      this.ws.on('open', () => {
        console.log('WebSocket connected to blacklist service');
        this.reconnectAttempts = 0;

        // Subscribe to blacklist updates
        this.sendWebSocketMessage({
          type: 'SUBSCRIBE',
          payload: {
            channels: ['blacklist_updates'],
          },
        });

        // Send periodic ping to keep connection alive
        const pingInterval = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.sendWebSocketMessage({ type: 'PING' });
          } else {
            clearInterval(pingInterval);
          }
        }, 30000); // Ping every 30 seconds
      });

      this.ws.on('message', (data: string) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleWebSocketMessage(message);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      });

      this.ws.on('close', () => {
        console.log('WebSocket disconnected from blacklist service');
        this.ws = null;
        this.scheduleReconnect();
      });

      this.ws.on('error', (error: Error) => {
        console.error('WebSocket error:', error);
        this.config.onError(error);
      });
    } catch (error) {
      console.error('Error connecting to WebSocket:', error);
      this.scheduleReconnect();
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleWebSocketMessage(message: any): void {
    switch (message.type) {
      case 'BLACKLIST_UPDATE':
        // Convert WebSocket message format to BlacklistMessage
        const blacklistMessage: BlacklistMessage = {
          id: message.payload.entryId,
          plateNumber: message.payload.plateNumber,
          action: message.payload.action.toLowerCase() as 'added' | 'updated' | 'removed',
          timestamp: message.timestamp,
          data: {
            reason: message.payload.reason,
            status: message.payload.status,
          },
        };

        // Check if this is a full sync request
        if (blacklistMessage.data?.type === 'full-sync-request') {
          console.log('Received full sync request from cloud');
          this.performFullSync();
        } else {
          this.config.onUpdate(blacklistMessage);
        }
        break;

      case 'PONG':
        // Ping response received
        break;

      case 'ERROR':
        console.error('WebSocket error message:', message.payload);
        break;

      default:
        console.log('Unknown WebSocket message type:', message.type);
    }
  }

  /**
   * Send message through WebSocket
   */
  private sendWebSocketMessage(message: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Schedule WebSocket reconnection with exponential backoff
   */
  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      this.config.onError(new Error('Failed to reconnect to WebSocket'));
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    console.log(`Scheduling WebSocket reconnection in ${delay}ms (attempt ${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.connectWebSocket();
    }, delay);
  }

  /**
   * Perform full sync from cloud API
   */
  private async performFullSync(): Promise<void> {
    try {
      console.log('Performing full blacklist sync...');

      const response = await fetch(`${this.config.cloudApiUrl}/api/v1/blacklist/sync/full`);

      if (!response.ok) {
        throw new Error(`Full sync failed: ${response.statusText}`);
      }

      const data = await response.json();
      this.lastSyncTime = data.timestamp;

      console.log(`Full sync completed: ${data.total} entries`);
      this.config.onFullSync(data.entries);
    } catch (error) {
      console.error('Error during full sync:', error);
      this.config.onError(error as Error);
    }
  }

  /**
   * Perform incremental sync (only new/updated entries since last sync)
   */
  private async performIncrementalSync(): Promise<void> {
    if (!this.lastSyncTime) {
      // No previous sync, perform full sync
      await this.performFullSync();
      return;
    }

    try {
      console.log('Performing incremental blacklist sync...');

      const url = `${this.config.cloudApiUrl}/api/v1/blacklist/sync/full?lastSync=${encodeURIComponent(this.lastSyncTime)}`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Incremental sync failed: ${response.statusText}`);
      }

      const data = await response.json();
      const previousSyncTime = this.lastSyncTime;
      this.lastSyncTime = data.timestamp;

      if (data.total > 0) {
        console.log(`Incremental sync completed: ${data.total} new/updated entries since ${previousSyncTime}`);
        this.config.onFullSync(data.entries);
      } else {
        console.log('Incremental sync completed: No new entries');
      }
    } catch (error) {
      console.error('Error during incremental sync:', error);
      this.config.onError(error as Error);
    }
  }

  /**
   * Get sync status from cloud
   */
  async getSyncStatus(): Promise<any> {
    try {
      const response = await fetch(`${this.config.cloudApiUrl}/api/v1/blacklist/sync/status`);

      if (!response.ok) {
        throw new Error(`Failed to get sync status: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting sync status:', error);
      throw error;
    }
  }
}
