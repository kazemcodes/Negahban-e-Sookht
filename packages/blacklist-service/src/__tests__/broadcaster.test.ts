// Tests for BlacklistBroadcaster
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BlacklistBroadcaster } from '../broadcaster';
import { PubSubManager, BlacklistMessage } from '@fuelshield/shared';

describe('BlacklistBroadcaster', () => {
  let mockPubSub: PubSubManager;
  let broadcaster: BlacklistBroadcaster;

  beforeEach(() => {
    // Create mock PubSubManager
    mockPubSub = {
      publishBlacklistUpdate: vi.fn().mockResolvedValue(undefined),
    } as any;

    broadcaster = new BlacklistBroadcaster(mockPubSub);
  });

  describe('broadcastAdd', () => {
    it('should broadcast blacklist addition with correct message format', async () => {
      const entry = {
        id: 'test-id-123',
        plateNumber: '12ABC345',
        reason: 'Suspected smuggling',
        status: 'ACTIVE' as const,
        addedBy: 'user-123',
        addedAt: '2024-01-01T00:00:00Z',
      };

      await broadcaster.broadcastAdd(entry);

      expect(mockPubSub.publishBlacklistUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'test-id-123',
          plateNumber: '12ABC345',
          action: 'added',
          data: expect.objectContaining({
            reason: 'Suspected smuggling',
            status: 'ACTIVE',
          }),
        })
      );
    });

    it('should include timestamp in broadcast message', async () => {
      const entry = {
        id: 'test-id-123',
        plateNumber: '12ABC345',
        reason: 'Test',
        status: 'ACTIVE' as const,
        addedBy: 'user-123',
        addedAt: '2024-01-01T00:00:00Z',
      };

      await broadcaster.broadcastAdd(entry);

      const call = (mockPubSub.publishBlacklistUpdate as any).mock.calls[0][0];
      expect(call.timestamp).toBeDefined();
      expect(new Date(call.timestamp).getTime()).toBeGreaterThan(0);
    });
  });

  describe('broadcastUpdate', () => {
    it('should broadcast blacklist update with changes', async () => {
      const entry = {
        id: 'test-id-123',
        plateNumber: '12ABC345',
        reason: 'Updated reason',
        status: 'ACTIVE' as const,
        addedBy: 'user-123',
        addedAt: '2024-01-01T00:00:00Z',
      };

      const changes = {
        reason: 'Updated reason',
        expiresAt: '2024-12-31T23:59:59Z',
      };

      await broadcaster.broadcastUpdate(entry, changes);

      expect(mockPubSub.publishBlacklistUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'test-id-123',
          plateNumber: '12ABC345',
          action: 'updated',
          data: expect.objectContaining({
            changes,
            status: 'ACTIVE',
          }),
        })
      );
    });
  });

  describe('broadcastRemove', () => {
    it('should broadcast blacklist removal', async () => {
      await broadcaster.broadcastRemove('test-id-123', '12ABC345');

      expect(mockPubSub.publishBlacklistUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'test-id-123',
          plateNumber: '12ABC345',
          action: 'removed',
        })
      );
    });
  });

  describe('broadcastSyncRequest', () => {
    it('should broadcast full sync request', async () => {
      await broadcaster.broadcastSyncRequest();

      expect(mockPubSub.publishBlacklistUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'sync-request',
          action: 'updated',
          data: expect.objectContaining({
            type: 'full-sync-request',
          }),
        })
      );
    });
  });
});
