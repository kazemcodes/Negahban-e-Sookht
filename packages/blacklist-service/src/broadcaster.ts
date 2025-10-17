// Blacklist Update Broadcaster
import { PubSubManager, BlacklistMessage } from '@fuelshield/shared';
import { BlacklistEntry } from '@fuelshield/shared';

export class BlacklistBroadcaster {
  constructor(private pubsub: PubSubManager) {}

  /**
   * Broadcast blacklist addition
   */
  async broadcastAdd(entry: BlacklistEntry): Promise<void> {
    const message: BlacklistMessage = {
      id: entry.id,
      plateNumber: entry.plateNumber,
      action: 'added',
      timestamp: new Date().toISOString(),
      data: {
        reason: entry.reason,
        status: entry.status,
        expiresAt: entry.expiresAt,
      },
    };

    await this.pubsub.publishBlacklistUpdate(message);
  }

  /**
   * Broadcast blacklist update
   */
  async broadcastUpdate(entry: BlacklistEntry, changes: any): Promise<void> {
    const message: BlacklistMessage = {
      id: entry.id,
      plateNumber: entry.plateNumber,
      action: 'updated',
      timestamp: new Date().toISOString(),
      data: {
        changes,
        status: entry.status,
      },
    };

    await this.pubsub.publishBlacklistUpdate(message);
  }

  /**
   * Broadcast blacklist removal
   */
  async broadcastRemove(entryId: string, plateNumber: string): Promise<void> {
    const message: BlacklistMessage = {
      id: entryId,
      plateNumber,
      action: 'removed',
      timestamp: new Date().toISOString(),
    };

    await this.pubsub.publishBlacklistUpdate(message);
  }

  /**
   * Broadcast full sync request (for edge devices coming online)
   */
  async broadcastSyncRequest(): Promise<void> {
    const message: BlacklistMessage = {
      id: 'sync-request',
      plateNumber: '',
      action: 'updated',
      timestamp: new Date().toISOString(),
      data: {
        type: 'full-sync-request',
      },
    };

    await this.pubsub.publishBlacklistUpdate(message);
  }
}
