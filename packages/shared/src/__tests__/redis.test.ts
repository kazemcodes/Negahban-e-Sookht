import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  RedisClient,
  CacheManager,
  BlacklistCache,
  StationConfigCache,
  RateLimiter,
  PubSubManager,
  PubSubChannels,
} from '../index';

describe('Redis Infrastructure', () => {
  let redis: RedisClient;
  let cacheManager: CacheManager;
  let blacklistCache: BlacklistCache;
  let stationConfigCache: StationConfigCache;
  let rateLimiter: RateLimiter;
  let pubsub: PubSubManager;

  beforeAll(() => {
    redis = new RedisClient({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
    });

    cacheManager = new CacheManager(redis);
    blacklistCache = new BlacklistCache(cacheManager);
    stationConfigCache = new StationConfigCache(cacheManager);
    rateLimiter = new RateLimiter(redis);
    pubsub = new PubSubManager(redis);
  });

  afterAll(async () => {
    await redis.close();
  });

  beforeEach(async () => {
    // Clean up test keys before each test
    const keys = await redis.keys('test:*');
    if (keys.length > 0) {
      await Promise.all(keys.map((key) => redis.del(key)));
    }
  });

  describe('RedisClient', () => {
    it('should connect to Redis', async () => {
      const pong = await redis.ping();
      expect(pong).toBe('PONG');
    });

    it('should set and get string value', async () => {
      await redis.set('test:string', 'hello');
      const value = await redis.get('test:string');
      expect(value).toBe('hello');
    });

    it('should set and get JSON value', async () => {
      const obj = { name: 'test', value: 123 };
      await redis.set('test:json', obj);
      const value = await redis.get('test:json');
      expect(value).toEqual(obj);
    });

    it('should handle TTL', async () => {
      await redis.set('test:ttl', 'value', 2);
      const ttl = await redis.ttl('test:ttl');
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(2);
    });

    it('should delete keys', async () => {
      await redis.set('test:delete', 'value');
      await redis.del('test:delete');
      const value = await redis.get('test:delete');
      expect(value).toBeNull();
    });

    it('should check key existence', async () => {
      await redis.set('test:exists', 'value');
      const exists = await redis.exists('test:exists');
      expect(exists).toBe(true);

      const notExists = await redis.exists('test:not-exists');
      expect(notExists).toBe(false);
    });

    it('should increment counters', async () => {
      const count1 = await redis.incr('test:counter');
      expect(count1).toBe(1);

      const count2 = await redis.incr('test:counter');
      expect(count2).toBe(2);

      const count3 = await redis.incrBy('test:counter', 5);
      expect(count3).toBe(7);
    });

    it('should work with sets', async () => {
      await redis.sadd('test:set', 'a', 'b', 'c');
      const members = await redis.smembers('test:set');
      expect(members).toHaveLength(3);
      expect(members).toContain('a');
      expect(members).toContain('b');
      expect(members).toContain('c');

      const isMember = await redis.sismember('test:set', 'a');
      expect(isMember).toBe(true);

      await redis.srem('test:set', 'a');
      const isMemberAfter = await redis.sismember('test:set', 'a');
      expect(isMemberAfter).toBe(false);
    });

    it('should work with sorted sets', async () => {
      await redis.zadd('test:zset', 1, 'first');
      await redis.zadd('test:zset', 2, 'second');
      await redis.zadd('test:zset', 3, 'third');

      const range = await redis.zrange('test:zset', 0, -1);
      expect(range).toEqual(['first', 'second', 'third']);

      const withScores = await redis.zrangeWithScores('test:zset', 0, -1);
      expect(withScores).toHaveLength(3);
      expect(withScores[0]).toEqual({ member: 'first', score: 1 });
      expect(withScores[1]).toEqual({ member: 'second', score: 2 });
      expect(withScores[2]).toEqual({ member: 'third', score: 3 });
    });

    it('should delete keys by pattern', async () => {
      await redis.set('test:pattern:1', 'value1');
      await redis.set('test:pattern:2', 'value2');
      await redis.set('test:other', 'value3');

      const deleted = await redis.delPattern('test:pattern:*');
      expect(deleted).toBe(2);

      const value1 = await redis.get('test:pattern:1');
      const value2 = await redis.get('test:pattern:2');
      const value3 = await redis.get('test:other');

      expect(value1).toBeNull();
      expect(value2).toBeNull();
      expect(value3).toBe('value3');
    });
  });

  describe('CacheManager', () => {
    it('should cache values with prefix', async () => {
      await cacheManager.set('key1', 'value1', { prefix: 'test' });
      const value = await cacheManager.get('key1', { prefix: 'test' });
      expect(value).toBe('value1');
    });

    it('should use getOrSet pattern', async () => {
      let factoryCalled = 0;
      const factory = async () => {
        factoryCalled++;
        return 'computed-value';
      };

      // First call should invoke factory
      const value1 = await cacheManager.getOrSet('test:getOrSet', factory, {
        ttl: 60,
      });
      expect(value1).toBe('computed-value');
      expect(factoryCalled).toBe(1);

      // Second call should use cache
      const value2 = await cacheManager.getOrSet('test:getOrSet', factory, {
        ttl: 60,
      });
      expect(value2).toBe('computed-value');
      expect(factoryCalled).toBe(1); // Factory not called again
    });

    it('should invalidate by prefix', async () => {
      await cacheManager.set('key1', 'value1', { prefix: 'test:invalidate' });
      await cacheManager.set('key2', 'value2', { prefix: 'test:invalidate' });
      await cacheManager.set('key3', 'value3', { prefix: 'test:keep' });

      const deleted = await cacheManager.invalidatePrefix('test:invalidate');
      expect(deleted).toBe(2);

      const value1 = await cacheManager.get('key1', { prefix: 'test:invalidate' });
      const value2 = await cacheManager.get('key2', { prefix: 'test:invalidate' });
      const value3 = await cacheManager.get('key3', { prefix: 'test:keep' });

      expect(value1).toBeNull();
      expect(value2).toBeNull();
      expect(value3).toBe('value3');
    });
  });

  describe('BlacklistCache', () => {
    it('should cache blacklist entries', async () => {
      const entry = {
        id: '123',
        plateNumber: 'ABC123',
        reason: 'Smuggling suspect',
      };

      await blacklistCache.set('ABC123', entry);
      const cached = await blacklistCache.get('ABC123');
      expect(cached).toEqual(entry);
    });

    it('should delete blacklist entries', async () => {
      await blacklistCache.set('ABC123', { id: '123' });
      await blacklistCache.del('ABC123');
      const cached = await blacklistCache.get('ABC123');
      expect(cached).toBeNull();
    });

    it('should cache full blacklist', async () => {
      const entries = [
        { id: '1', plateNumber: 'ABC123' },
        { id: '2', plateNumber: 'XYZ789' },
      ];

      await blacklistCache.setFullList(entries);
      const cached = await blacklistCache.getFullList();
      expect(cached).toEqual(entries);
    });

    it('should invalidate all blacklist cache', async () => {
      await blacklistCache.set('ABC123', { id: '1' });
      await blacklistCache.set('XYZ789', { id: '2' });
      await blacklistCache.setFullList([]);

      const deleted = await blacklistCache.invalidateAll();
      expect(deleted).toBeGreaterThan(0);

      const cached1 = await blacklistCache.get('ABC123');
      const cached2 = await blacklistCache.get('XYZ789');
      expect(cached1).toBeNull();
      expect(cached2).toBeNull();
    });
  });

  describe('StationConfigCache', () => {
    it('should cache station configuration', async () => {
      const config = {
        stationId: 'station-001',
        cameras: [{ id: 'cam-1', rtspUrl: 'rtsp://...' }],
      };

      await stationConfigCache.set('station-001', config);
      const cached = await stationConfigCache.get('station-001');
      expect(cached).toEqual(config);
    });

    it('should delete station configuration', async () => {
      await stationConfigCache.set('station-001', { stationId: 'station-001' });
      await stationConfigCache.del('station-001');
      const cached = await stationConfigCache.get('station-001');
      expect(cached).toBeNull();
    });
  });

  describe('RateLimiter', () => {
    it('should allow requests within limit', async () => {
      const result1 = await rateLimiter.checkLimit('test:user1', 5, 60);
      expect(result1.allowed).toBe(true);
      expect(result1.remaining).toBe(4);

      const result2 = await rateLimiter.checkLimit('test:user1', 5, 60);
      expect(result2.allowed).toBe(true);
      expect(result2.remaining).toBe(3);
    });

    it('should block requests exceeding limit', async () => {
      // Make 5 requests (limit)
      for (let i = 0; i < 5; i++) {
        await rateLimiter.checkLimit('test:user2', 5, 60);
      }

      // 6th request should be blocked
      const result = await rateLimiter.checkLimit('test:user2', 5, 60);
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it('should reset rate limit', async () => {
      await rateLimiter.checkLimit('test:user3', 5, 60);
      await rateLimiter.reset('test:user3');

      const result = await rateLimiter.checkLimit('test:user3', 5, 60);
      expect(result.remaining).toBe(4); // First request after reset
    });
  });

  describe('PubSubManager', () => {
    it('should publish and receive blacklist updates', async () => {
      const received: any[] = [];

      await pubsub.subscribeToBlacklistUpdates((message) => {
        received.push(message);
      });

      // Wait for subscription to be ready
      await new Promise((resolve) => setTimeout(resolve, 100));

      await pubsub.publishBlacklistUpdate({
        id: '123',
        plateNumber: 'ABC123',
        action: 'added',
        timestamp: new Date().toISOString(),
      });

      // Wait for message delivery
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(received).toHaveLength(1);
      expect(received[0].plateNumber).toBe('ABC123');
      expect(received[0].action).toBe('added');
    });

    it('should publish and receive alerts', async () => {
      const received: any[] = [];

      await pubsub.subscribeToAlerts(['HIGH'], (message) => {
        received.push(message);
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      await pubsub.publishAlert({
        incidentId: 'inc-123',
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

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(received).toHaveLength(1);
      expect(received[0].priority).toBe('HIGH');
      expect(received[0].plateNumber).toBe('ABC123');
    });

    it('should filter alerts by priority', async () => {
      const highAlerts: any[] = [];
      const mediumAlerts: any[] = [];

      await pubsub.subscribeToAlerts(['HIGH'], (message) => {
        highAlerts.push(message);
      });

      await pubsub.subscribeToAlerts(['MEDIUM'], (message) => {
        mediumAlerts.push(message);
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      // Publish HIGH alert
      await pubsub.publishAlert({
        incidentId: 'inc-1',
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

      // Publish MEDIUM alert
      await pubsub.publishAlert({
        incidentId: 'inc-2',
        stationId: 'station-001',
        plateNumber: 'XYZ789',
        priority: 'MEDIUM',
        timestamp: new Date().toISOString(),
        vehicleImage: 's3://bucket/vehicle2.jpg',
        plateImage: 's3://bucket/plate2.jpg',
        confidence: 0.85,
        blacklistMatch: false,
        suspicionScore: 0.75,
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(highAlerts).toHaveLength(1);
      expect(highAlerts[0].priority).toBe('HIGH');

      expect(mediumAlerts).toHaveLength(1);
      expect(mediumAlerts[0].priority).toBe('MEDIUM');
    });

    it('should publish and receive pump control commands', async () => {
      const received: any[] = [];

      await pubsub.subscribeToPumpControl('station-001', (message) => {
        received.push(message);
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      await pubsub.publishPumpControl({
        stationId: 'station-001',
        pumpId: 'pump-3',
        action: 'BLOCK',
        plateNumber: 'ABC123',
        reason: 'Blacklist match',
        timestamp: new Date().toISOString(),
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(received).toHaveLength(1);
      expect(received[0].action).toBe('BLOCK');
      expect(received[0].pumpId).toBe('pump-3');
    });

    it('should publish and receive station config updates', async () => {
      const received: any[] = [];

      await pubsub.subscribeToStationConfig('station-001', (message) => {
        received.push(message);
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      await pubsub.publishStationConfigUpdate({
        stationId: 'station-001',
        timestamp: new Date().toISOString(),
        config: { anprThreshold: 0.85 },
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(received).toHaveLength(1);
      expect(received[0].stationId).toBe('station-001');
    });

    it('should verify all pub/sub channels are defined', () => {
      const expectedChannels = [
        'blacklist:added',
        'blacklist:updated',
        'blacklist:removed',
        'blacklist:sync',
        'alert:high',
        'alert:medium',
        'alert:low',
        'station:config:updated',
        'camera:config:updated',
        'incident:created',
        'incident:verified',
        'pump:block',
        'pump:unblock',
        'edge:online',
        'edge:offline',
      ];

      const definedChannels = Object.values(PubSubChannels);
      expect(definedChannels).toHaveLength(expectedChannels.length);

      expectedChannels.forEach((channel) => {
        expect(definedChannels).toContain(channel);
      });
    });
  });
});
