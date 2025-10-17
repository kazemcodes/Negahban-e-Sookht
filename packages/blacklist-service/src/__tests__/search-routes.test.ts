// Tests for Search Routes with Fuzzy Matching
import { describe, it, expect, beforeEach, vi } from 'vitest';
import express, { Express } from 'express';
import request from 'supertest';
import { createSearchRoutes } from '../search-routes';
import { BlacklistRepository } from '../repository';
import { PlateMatcher } from '../plate-matcher';
import { BlacklistEntry } from '@fuelshield/shared';

describe('Search Routes', () => {
  let app: Express;
  let mockRepository: BlacklistRepository;
  let plateMatcher: PlateMatcher;

  const createBlacklistEntry = (plateNumber: string, id: string): BlacklistEntry => ({
    id,
    plateNumber,
    reason: 'Test reason',
    evidenceImages: [],
    addedBy: 'test-user',
    addedAt: new Date().toISOString(),
    status: 'ACTIVE',
    metadata: {},
  });

  const mockBlacklistEntries: BlacklistEntry[] = [
    createBlacklistEntry('ABC123', '1'),
    createBlacklistEntry('ABC124', '2'),
    createBlacklistEntry('XYZ789', '3'),
    createBlacklistEntry('DEF456', '4'),
  ];

  beforeEach(() => {
    app = express();
    app.use(express.json());

    // Create mock repository
    mockRepository = {
      findAll: vi.fn().mockResolvedValue({
        entries: mockBlacklistEntries,
        total: mockBlacklistEntries.length,
      }),
    } as any;

    plateMatcher = new PlateMatcher();

    const searchRoutes = createSearchRoutes(mockRepository, plateMatcher);
    app.use('/api/v1/blacklist', searchRoutes);
  });

  describe('POST /api/v1/blacklist/search', () => {
    it('should find exact match when fuzzyMatch is false', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC123',
          fuzzyMatch: false,
        })
        .expect(200);

      expect(response.body.matches).toHaveLength(1);
      expect(response.body.matches[0].entry.plateNumber).toBe('ABC123');
      expect(response.body.matches[0].distance).toBe(0);
      expect(response.body.matches[0].priority).toBe('HIGH');
      expect(response.body.matches[0].isExactMatch).toBe(true);
    });

    it('should return empty array when no exact match found', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ZZZ999',
          fuzzyMatch: false,
        })
        .expect(200);

      expect(response.body.matches).toHaveLength(0);
    });

    it('should find fuzzy matches with default threshold', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC124',
          fuzzyMatch: true,
        })
        .expect(200);

      expect(response.body.matches.length).toBeGreaterThan(0);
      
      // Should include exact match
      const exactMatch = response.body.matches.find((m: any) => m.entry.plateNumber === 'ABC124');
      expect(exactMatch).toBeDefined();
      expect(exactMatch.distance).toBe(0);
      expect(exactMatch.priority).toBe('HIGH');

      // Should include fuzzy match with distance 1
      const fuzzyMatch = response.body.matches.find((m: any) => m.entry.plateNumber === 'ABC123');
      expect(fuzzyMatch).toBeDefined();
      expect(fuzzyMatch.distance).toBe(1);
      expect(fuzzyMatch.priority).toBe('MEDIUM');
    });

    it('should respect custom threshold', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC125',
          fuzzyMatch: true,
          threshold: 2,
        })
        .expect(200);

      expect(response.body.matches.length).toBeGreaterThan(0);
      
      // All matches should have distance <= 2
      response.body.matches.forEach((match: any) => {
        expect(match.distance).toBeLessThanOrEqual(2);
      });
    });

    it('should include normalized plate numbers in response', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC۱۲۳',
          fuzzyMatch: true,
        })
        .expect(200);

      expect(response.body.matches.length).toBeGreaterThan(0);
      expect(response.body.matches[0].normalizedPlate).toBeDefined();
      expect(response.body.matches[0].normalizedQuery).toBe('ABC123');
    });

    it('should flag matches with distance <= 1 as MEDIUM priority', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC124',
          fuzzyMatch: true,
          threshold: 1,
        })
        .expect(200);

      const fuzzyMatch = response.body.matches.find(
        (m: any) => m.distance === 1
      );

      if (fuzzyMatch) {
        expect(fuzzyMatch.priority).toBe('MEDIUM');
        expect(fuzzyMatch.isExactMatch).toBe(false);
      }
    });

    it('should return 400 for invalid request', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: '',
          fuzzyMatch: true,
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle Persian numerals in search query', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC۱۲۳',
          fuzzyMatch: false,
        })
        .expect(200);

      expect(response.body.matches).toHaveLength(1);
      expect(response.body.matches[0].entry.plateNumber).toBe('ABC123');
    });

    it('should default fuzzyMatch to true', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC124',
        })
        .expect(200);

      // Should find multiple matches with fuzzy matching enabled
      expect(response.body.matches.length).toBeGreaterThan(0);
    });

    it('should default threshold to 1', async () => {
      const response = await request(app)
        .post('/api/v1/blacklist/search')
        .send({
          plateNumber: 'ABC125',
          fuzzyMatch: true,
        })
        .expect(200);

      // All matches should have distance <= 1 (default threshold)
      response.body.matches.forEach((match: any) => {
        expect(match.distance).toBeLessThanOrEqual(1);
      });
    });
  });

  describe('GET /api/v1/blacklist/normalize/:plate', () => {
    it('should normalize Persian numerals', async () => {
      const response = await request(app)
        .get('/api/v1/blacklist/normalize/ABC۱۲۳')
        .expect(200);

      expect(response.body.original).toBe('ABC۱۲۳');
      expect(response.body.normalized).toBe('ABC123');
    });

    it('should normalize Arabic numerals', async () => {
      const response = await request(app)
        .get('/api/v1/blacklist/normalize/ABC٤٥٦')
        .expect(200);

      expect(response.body.original).toBe('ABC٤٥٦');
      expect(response.body.normalized).toBe('ABC456');
    });

    it('should remove spaces and special characters', async () => {
      const response = await request(app)
        .get('/api/v1/blacklist/normalize/AB C-1_23')
        .expect(200);

      expect(response.body.original).toBe('AB C-1_23');
      expect(response.body.normalized).toBe('ABC123');
    });

    it('should convert to uppercase', async () => {
      const response = await request(app)
        .get('/api/v1/blacklist/normalize/abc123')
        .expect(200);

      expect(response.body.original).toBe('abc123');
      expect(response.body.normalized).toBe('ABC123');
    });
  });
});
