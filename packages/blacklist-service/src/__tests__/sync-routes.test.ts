// Tests for Sync Routes
import { describe, it, expect, beforeEach, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createSyncRoutes } from '../sync-routes';
import { BlacklistRepository } from '../repository';
import { BlacklistBroadcaster } from '../broadcaster';

describe('Sync Routes', () => {
  let app: express.Application;
  let mockRepository: BlacklistRepository;
  let mockBroadcaster: BlacklistBroadcaster;

  beforeEach(() => {
    app = express();
    app.use(express.json());

    // Create mock repository
    mockRepository = {
      findAll: vi.fn(),
    } as any;

    // Create mock broadcaster
    mockBroadcaster = {
      broadcastSyncRequest: vi.fn().mockResolvedValue(undefined),
    } as any;

    const syncRoutes = createSyncRoutes(mockRepository, mockBroadcaster);
    app.use('/api/v1/blacklist', syncRoutes);
  });

  describe('GET /sync/full', () => {
    it('should return all active blacklist entries', async () => {
      const mockEntries = [
        {
          id: 'entry-1',
          plateNumber: '12ABC345',
          reason: 'Test 1',
          status: 'ACTIVE',
          addedBy: 'user-1',
          addedAt: '2024-01-01T10:00:00Z',
        },
        {
          id: 'entry-2',
          plateNumber: '67DEF890',
          reason: 'Test 2',
          status: 'ACTIVE',
          addedBy: 'user-2',
          addedAt: '2024-01-01T11:00:00Z',
        },
      ];

      (mockRepository.findAll as any).mockResolvedValue({
        entries: mockEntries,
        total: 2,
      });

      const response = await request(app).get('/api/v1/blacklist/sync/full');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        total: 2,
        entries: expect.arrayContaining([
          expect.objectContaining({
            id: 'entry-1',
            plateNumber: '12ABC345',
          }),
          expect.objectContaining({
            id: 'entry-2',
            plateNumber: '67DEF890',
          }),
        ]),
      });
      expect(response.body.timestamp).toBeDefined();
    });

    it('should support incremental sync with lastSync parameter', async () => {
      const mockEntries = [
        {
          id: 'entry-3',
          plateNumber: '11XYZ999',
          reason: 'New entry',
          status: 'ACTIVE',
          addedBy: 'user-3',
          addedAt: '2024-01-01T12:00:00Z',
        },
      ];

      (mockRepository.findAll as any).mockResolvedValue({
        entries: mockEntries,
        total: 1,
      });

      const response = await request(app).get(
        '/api/v1/blacklist/sync/full?lastSync=2024-01-01T11:30:00Z'
      );

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(1);
      expect(response.body.entries[0].plateNumber).toBe('11XYZ999');
    });

    it('should return empty array when no entries exist', async () => {
      (mockRepository.findAll as any).mockResolvedValue({
        entries: [],
        total: 0,
      });

      const response = await request(app).get('/api/v1/blacklist/sync/full');

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(0);
      expect(response.body.entries).toEqual([]);
    });
  });

  describe('POST /sync/request', () => {
    it('should broadcast sync request to all edge devices', async () => {
      const response = await request(app).post('/api/v1/blacklist/sync/request');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        message: 'Sync request broadcast to all edge devices',
      });
      expect(response.body.timestamp).toBeDefined();
      expect(mockBroadcaster.broadcastSyncRequest).toHaveBeenCalledTimes(1);
    });

    it('should return 503 when broadcaster is not available', async () => {
      const appWithoutBroadcaster = express();
      appWithoutBroadcaster.use(express.json());
      const syncRoutes = createSyncRoutes(mockRepository);
      appWithoutBroadcaster.use('/api/v1/blacklist', syncRoutes);

      const response = await request(appWithoutBroadcaster).post(
        '/api/v1/blacklist/sync/request'
      );

      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE');
    });
  });

  describe('GET /sync/status', () => {
    it('should return sync status information', async () => {
      (mockRepository.findAll as any)
        .mockResolvedValueOnce({
          entries: [],
          total: 150,
        })
        .mockResolvedValueOnce({
          entries: [
            {
              id: 'entry-1',
              plateNumber: '12ABC345',
              addedAt: '2024-01-01T11:30:00Z',
            },
          ],
          total: 150,
        });

      const response = await request(app).get('/api/v1/blacklist/sync/status');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        totalActive: 150,
        lastModified: '2024-01-01T11:30:00Z',
      });
      expect(response.body.timestamp).toBeDefined();
    });

    it('should handle empty blacklist', async () => {
      (mockRepository.findAll as any).mockResolvedValue({
        entries: [],
        total: 0,
      });

      const response = await request(app).get('/api/v1/blacklist/sync/status');

      expect(response.status).toBe(200);
      expect(response.body.totalActive).toBe(0);
      expect(response.body.lastModified).toBeNull();
    });
  });
});
