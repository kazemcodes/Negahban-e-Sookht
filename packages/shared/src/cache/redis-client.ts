import Redis, { RedisOptions, Cluster } from 'ioredis';

export interface RedisConfig extends RedisOptions {
  clusterMode?: boolean;
  clusterNodes?: Array<{ host: string; port: number }>;
}

export class RedisClient {
  private client: Redis | Cluster;
  private subscriber?: Redis | Cluster;

  constructor(config: RedisConfig) {
    if (config.clusterMode && config.clusterNodes) {
      // Cluster mode for high availability
      this.client = new Redis.Cluster(config.clusterNodes, {
        redisOptions: config,
        clusterRetryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
      });
    } else {
      // Standalone mode
      this.client = new Redis(config);
    }

    // Handle errors
    this.client.on('error', (err) => {
      console.error('Redis client error:', err);
    });

    this.client.on('connect', () => {
      console.log('Redis client connected');
    });

    this.client.on('ready', () => {
      console.log('Redis client ready');
    });
  }

  /**
   * Get a value from cache
   */
  async get<T = string>(key: string): Promise<T | null> {
    const value = await this.client.get(key);
    if (!value) return null;

    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }

  /**
   * Set a value in cache with optional TTL
   */
  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);

    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, serialized);
    } else {
      await this.client.set(key, serialized);
    }
  }

  /**
   * Delete a key from cache
   */
  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  /**
   * Delete multiple keys matching a pattern
   */
  async delPattern(pattern: string): Promise<number> {
    const keys = await this.keys(pattern);
    if (keys.length === 0) return 0;

    return await this.client.del(...keys);
  }

  /**
   * Check if a key exists
   */
  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }

  /**
   * Set expiration on a key
   */
  async expire(key: string, seconds: number): Promise<void> {
    await this.client.expire(key, seconds);
  }

  /**
   * Get TTL of a key
   */
  async ttl(key: string): Promise<number> {
    return await this.client.ttl(key);
  }

  /**
   * Get all keys matching a pattern
   */
  async keys(pattern: string): Promise<string[]> {
    return await this.client.keys(pattern);
  }

  /**
   * Increment a counter
   */
  async incr(key: string): Promise<number> {
    return await this.client.incr(key);
  }

  /**
   * Increment a counter by a specific amount
   */
  async incrBy(key: string, amount: number): Promise<number> {
    return await this.client.incrby(key, amount);
  }

  /**
   * Add item to a set
   */
  async sadd(key: string, ...members: string[]): Promise<number> {
    return await this.client.sadd(key, ...members);
  }

  /**
   * Get all members of a set
   */
  async smembers(key: string): Promise<string[]> {
    return await this.client.smembers(key);
  }

  /**
   * Check if member exists in set
   */
  async sismember(key: string, member: string): Promise<boolean> {
    const result = await this.client.sismember(key, member);
    return result === 1;
  }

  /**
   * Remove member from set
   */
  async srem(key: string, ...members: string[]): Promise<number> {
    return await this.client.srem(key, ...members);
  }

  /**
   * Add item to sorted set with score
   */
  async zadd(key: string, score: number, member: string): Promise<number> {
    return await this.client.zadd(key, score, member);
  }

  /**
   * Get range from sorted set
   */
  async zrange(key: string, start: number, stop: number): Promise<string[]> {
    return await this.client.zrange(key, start, stop);
  }

  /**
   * Get range from sorted set with scores
   */
  async zrangeWithScores(
    key: string,
    start: number,
    stop: number
  ): Promise<Array<{ member: string; score: number }>> {
    const result = await this.client.zrange(key, start, stop, 'WITHSCORES');
    const items: Array<{ member: string; score: number }> = [];

    for (let i = 0; i < result.length; i += 2) {
      items.push({
        member: result[i],
        score: parseFloat(result[i + 1]),
      });
    }

    return items;
  }

  /**
   * Publish a message to a channel
   */
  async publish(channel: string, message: any): Promise<number> {
    const serialized = typeof message === 'string' ? message : JSON.stringify(message);
    return await this.client.publish(channel, serialized);
  }

  /**
   * Subscribe to channels
   */
  async subscribe(
    channels: string | string[],
    callback: (channel: string, message: any) => void
  ): Promise<void> {
    if (!this.subscriber) {
      // Create a separate connection for subscriptions
      if (this.client instanceof Redis.Cluster) {
        this.subscriber = new Redis.Cluster(
          (this.client as any).nodes('master').map((node: any) => ({
            host: node.options.host,
            port: node.options.port,
          }))
        );
      } else {
        this.subscriber = new Redis((this.client as Redis).options);
      }

      this.subscriber.on('message', (channel, message) => {
        try {
          const parsed = JSON.parse(message);
          callback(channel, parsed);
        } catch {
          callback(channel, message);
        }
      });
    }

    const channelArray = Array.isArray(channels) ? channels : [channels];
    await this.subscriber.subscribe(...channelArray);
  }

  /**
   * Unsubscribe from channels
   */
  async unsubscribe(channels?: string | string[]): Promise<void> {
    if (!this.subscriber) return;

    if (channels) {
      const channelArray = Array.isArray(channels) ? channels : [channels];
      await this.subscriber.unsubscribe(...channelArray);
    } else {
      await this.subscriber.unsubscribe();
    }
  }

  /**
   * Pattern-based subscription
   */
  async psubscribe(
    patterns: string | string[],
    callback: (pattern: string, channel: string, message: any) => void
  ): Promise<void> {
    if (!this.subscriber) {
      // Create a separate connection for subscriptions
      if (this.client instanceof Redis.Cluster) {
        this.subscriber = new Redis.Cluster(
          (this.client as any).nodes('master').map((node: any) => ({
            host: node.options.host,
            port: node.options.port,
          }))
        );
      } else {
        this.subscriber = new Redis((this.client as Redis).options);
      }

      this.subscriber.on('pmessage', (pattern, channel, message) => {
        try {
          const parsed = JSON.parse(message);
          callback(pattern, channel, parsed);
        } catch {
          callback(pattern, channel, message);
        }
      });
    }

    const patternArray = Array.isArray(patterns) ? patterns : [patterns];
    await this.subscriber.psubscribe(...patternArray);
  }

  /**
   * Execute a Lua script
   */
  async eval(script: string, keys: string[], args: any[]): Promise<any> {
    return await this.client.eval(script, keys.length, ...keys, ...args);
  }

  /**
   * Get Redis info
   */
  async info(section?: string): Promise<string> {
    if (section) {
      return await this.client.info(section);
    }
    return await this.client.info();
  }

  /**
   * Ping Redis
   */
  async ping(): Promise<string> {
    return await this.client.ping();
  }

  /**
   * Close connections
   */
  async close(): Promise<void> {
    if (this.subscriber) {
      await this.subscriber.quit();
    }
    await this.client.quit();
  }

  /**
   * Get the underlying client (for advanced operations)
   */
  getClient(): Redis | Cluster {
    return this.client;
  }
}

/**
 * Create a Redis client from environment variables
 */
export function createRedisClient(): RedisClient {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  const clusterMode = process.env.REDIS_CLUSTER_MODE === 'true';

  let config: RedisConfig;

  if (clusterMode) {
    // Parse cluster nodes from environment
    const nodesStr = process.env.REDIS_CLUSTER_NODES || 'localhost:6379';
    const clusterNodes = nodesStr.split(',').map((node) => {
      const [host, port] = node.split(':');
      return { host, port: parseInt(port, 10) };
    });

    config = {
      clusterMode: true,
      clusterNodes,
      password: process.env.REDIS_PASSWORD,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    };
  } else {
    // Parse standalone URL
    const url = new URL(redisUrl);
    config = {
      host: url.hostname,
      port: parseInt(url.port || '6379', 10),
      password: url.password || process.env.REDIS_PASSWORD,
      db: parseInt(url.pathname.slice(1) || '0', 10),
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
    };
  }

  return new RedisClient(config);
}

// Singleton instance
let redisInstance: RedisClient | null = null;

/**
 * Get or create the singleton Redis client
 */
export function getRedis(): RedisClient {
  if (!redisInstance) {
    redisInstance = createRedisClient();
  }
  return redisInstance;
}

/**
 * Close the singleton Redis client
 */
export async function closeRedis(): Promise<void> {
  if (redisInstance) {
    await redisInstance.close();
    redisInstance = null;
  }
}
