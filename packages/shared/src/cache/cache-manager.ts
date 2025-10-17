import { RedisClient } from './redis-client';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  prefix?: string; // Key prefix
}

export class CacheManager {
  constructor(
    private redis: RedisClient,
    private defaultTTL: number = 300 // 5 minutes default
  ) {}

  /**
   * Generate cache key with prefix
   */
  private key(prefix: string | undefined, key: string): string {
    return prefix ? `${prefix}:${key}` : key;
  }

  /**
   * Get cached value
   */
  async get<T>(key: string, options?: CacheOptions): Promise<T | null> {
    const cacheKey = this.key(options?.prefix, key);
    return await this.redis.get<T>(cacheKey);
  }

  /**
   * Set cached value
   */
  async set(key: string, value: any, options?: CacheOptions): Promise<void> {
    const cacheKey = this.key(options?.prefix, key);
    const ttl = options?.ttl ?? this.defaultTTL;
    await this.redis.set(cacheKey, value, ttl);
  }

  /**
   * Delete cached value
   */
  async del(key: string, options?: CacheOptions): Promise<void> {
    const cacheKey = this.key(options?.prefix, key);
    await this.redis.del(cacheKey);
  }

  /**
   * Invalidate all keys with a prefix
   */
  async invalidatePrefix(prefix: string): Promise<number> {
    return await this.redis.delPattern(`${prefix}:*`);
  }

  /**
   * Get or set pattern: fetch from cache or compute and cache
   */
  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    options?: CacheOptions
  ): Promise<T> {
    const cached = await this.get<T>(key, options);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    await this.set(key, value, options);
    return value;
  }

  /**
   * Cache with stale-while-revalidate pattern
   */
  async getStaleWhileRevalidate<T>(
    key: string,
    factory: () => Promise<T>,
    options?: CacheOptions & { staleTime?: number }
  ): Promise<T> {
    const cacheKey = this.key(options?.prefix, key);
    const staleKey = `${cacheKey}:stale`;

    // Try to get fresh value
    const fresh = await this.redis.get<T>(cacheKey);
    if (fresh !== null) {
      return fresh;
    }

    // Try to get stale value
    const stale = await this.redis.get<T>(staleKey);

    // Revalidate in background
    const revalidate = async () => {
      try {
        const value = await factory();
        const ttl = options?.ttl ?? this.defaultTTL;
        const staleTime = options?.staleTime ?? ttl * 2;

        // Set fresh value
        await this.redis.set(cacheKey, value, ttl);
        // Set stale backup
        await this.redis.set(staleKey, value, staleTime);
      } catch (error) {
        console.error('Background revalidation failed:', error);
      }
    };

    if (stale !== null) {
      // Return stale value immediately, revalidate in background
      revalidate();
      return stale;
    }

    // No cached value, fetch synchronously
    const value = await factory();
    const ttl = options?.ttl ?? this.defaultTTL;
    const staleTime = options?.staleTime ?? ttl * 2;

    await this.redis.set(cacheKey, value, ttl);
    await this.redis.set(staleKey, value, staleTime);

    return value;
  }
}

/**
 * Blacklist cache manager
 */
export class BlacklistCache {
  private static PREFIX = 'blacklist';
  private static TTL = 300; // 5 minutes

  constructor(private cache: CacheManager) {}

  /**
   * Get blacklist entry by plate number
   */
  async get(plateNumber: string): Promise<any | null> {
    return await this.cache.get(plateNumber, {
      prefix: BlacklistCache.PREFIX,
      ttl: BlacklistCache.TTL,
    });
  }

  /**
   * Set blacklist entry
   */
  async set(plateNumber: string, entry: any): Promise<void> {
    await this.cache.set(plateNumber, entry, {
      prefix: BlacklistCache.PREFIX,
      ttl: BlacklistCache.TTL,
    });
  }

  /**
   * Delete blacklist entry
   */
  async del(plateNumber: string): Promise<void> {
    await this.cache.del(plateNumber, {
      prefix: BlacklistCache.PREFIX,
    });
  }

  /**
   * Invalidate entire blacklist cache
   */
  async invalidateAll(): Promise<number> {
    return await this.cache.invalidatePrefix(BlacklistCache.PREFIX);
  }

  /**
   * Cache full blacklist
   */
  async setFullList(entries: any[]): Promise<void> {
    await this.cache.set('_full', entries, {
      prefix: BlacklistCache.PREFIX,
      ttl: BlacklistCache.TTL,
    });
  }

  /**
   * Get full blacklist from cache
   */
  async getFullList(): Promise<any[] | null> {
    return await this.cache.get('_full', {
      prefix: BlacklistCache.PREFIX,
    });
  }
}

/**
 * Station configuration cache manager
 */
export class StationConfigCache {
  private static PREFIX = 'station_config';
  private static TTL = 600; // 10 minutes

  constructor(private cache: CacheManager) {}

  /**
   * Get station configuration
   */
  async get(stationId: string): Promise<any | null> {
    return await this.cache.get(stationId, {
      prefix: StationConfigCache.PREFIX,
      ttl: StationConfigCache.TTL,
    });
  }

  /**
   * Set station configuration
   */
  async set(stationId: string, config: any): Promise<void> {
    await this.cache.set(stationId, config, {
      prefix: StationConfigCache.PREFIX,
      ttl: StationConfigCache.TTL,
    });
  }

  /**
   * Delete station configuration
   */
  async del(stationId: string): Promise<void> {
    await this.cache.del(stationId, {
      prefix: StationConfigCache.PREFIX,
    });
  }

  /**
   * Invalidate all station configs
   */
  async invalidateAll(): Promise<number> {
    return await this.cache.invalidatePrefix(StationConfigCache.PREFIX);
  }
}

/**
 * Rate limiting manager
 */
export class RateLimiter {
  constructor(private redis: RedisClient) {}

  /**
   * Check and increment rate limit
   * Returns true if allowed, false if rate limit exceeded
   */
  async checkLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
    const now = Date.now();
    const windowKey = `ratelimit:${key}:${Math.floor(now / (windowSeconds * 1000))}`;

    const count = await this.redis.incr(windowKey);

    if (count === 1) {
      // First request in this window, set expiration
      await this.redis.expire(windowKey, windowSeconds);
    }

    const allowed = count <= limit;
    const remaining = Math.max(0, limit - count);
    const resetAt = new Date(
      Math.ceil(now / (windowSeconds * 1000)) * windowSeconds * 1000
    );

    return { allowed, remaining, resetAt };
  }

  /**
   * Reset rate limit for a key
   */
  async reset(key: string): Promise<void> {
    await this.redis.delPattern(`ratelimit:${key}:*`);
  }
}
