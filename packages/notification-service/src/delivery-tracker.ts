// Notification Delivery Tracker with Retry Logic
import Redis from 'ioredis';
import { NotificationDeliveryRecord, NotificationResult, NotificationPayload, RecipientInfo } from './types';
import { NotificationRouter } from './notification-router';
import { NotificationChannel } from '@fuelshield/shared';
import { v4 as uuidv4 } from 'uuid';

export class DeliveryTracker {
  private redis: Redis;
  private router: NotificationRouter;
  private maxRetries: number;
  private baseDelayMs: number;

  constructor(router: NotificationRouter, redisUrl?: string) {
    this.router = router;
    this.maxRetries = parseInt(process.env.MAX_NOTIFICATION_RETRIES || '3', 10);
    this.baseDelayMs = parseInt(process.env.RETRY_BASE_DELAY_MS || '1000', 10);

    // Initialize Redis for tracking
    this.redis = new Redis(redisUrl || process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 3) {
          console.error('Redis connection failed after 3 retries');
          return null;
        }
        return Math.min(times * 1000, 3000);
      },
    });

    this.redis.on('connect', () => {
      console.log('Delivery tracker connected to Redis');
    });

    this.redis.on('error', (error) => {
      console.error('Redis error in delivery tracker:', error);
    });

    // Start retry processor
    this.startRetryProcessor();
  }

  /**
   * Send notification and track delivery (Req 1.4)
   */
  async sendAndTrack(
    payload: NotificationPayload,
    recipient: RecipientInfo
  ): Promise<NotificationDeliveryRecord> {
    const recordId = uuidv4();
    const createdAt = new Date().toISOString();

    // Determine channels based on priority
    const channels = this.getChannelsForPriority(payload.priority);

    // Create initial delivery record
    const record: NotificationDeliveryRecord = {
      id: recordId,
      recipientId: recipient.id,
      priority: payload.priority,
      channels,
      templateId: payload.templateId,
      data: payload.data,
      language: payload.language,
      results: [],
      createdAt,
      retryCount: 0,
      status: 'PENDING',
    };

    // Save initial record
    await this.saveRecord(record);

    // Send notifications
    const results = await this.router.route(payload, recipient);
    record.results = results;
    record.completedAt = new Date().toISOString();

    // Determine overall status
    record.status = this.determineStatus(results);

    // Save updated record
    await this.saveRecord(record);

    // If failed, schedule retry with exponential backoff (Req 1.4)
    if (record.status === 'FAILED' || record.status === 'PARTIAL') {
      await this.scheduleRetry(record, recipient);
    }

    return record;
  }

  /**
   * Retry failed notifications with exponential backoff (Req 1.4)
   */
  async retryDelivery(recordId: string, recipient: RecipientInfo): Promise<NotificationDeliveryRecord | null> {
    const record = await this.getRecord(recordId);
    
    if (!record) {
      console.error(`Delivery record ${recordId} not found`);
      return null;
    }

    if (record.retryCount >= this.maxRetries) {
      console.warn(`Max retries reached for delivery ${recordId}`);
      record.status = 'FAILED';
      await this.saveRecord(record);
      return record;
    }

    // Increment retry count
    record.retryCount++;

    // Identify failed channels
    const failedChannels = record.results
      .filter(r => !r.success)
      .map(r => r.channel);

    if (failedChannels.length === 0) {
      console.log(`No failed channels for delivery ${recordId}`);
      return record;
    }

    console.log(`Retrying delivery ${recordId} (attempt ${record.retryCount}/${this.maxRetries}) for channels: ${failedChannels.join(', ')}`);

    // Retry only failed channels
    const payload: NotificationPayload = {
      recipientId: record.recipientId,
      priority: record.priority,
      templateId: record.templateId,
      data: record.data,
      language: record.language,
    };

    const retryResults = await this.router.routeToChannels(payload, recipient, failedChannels);

    // Update results - replace failed results with retry results
    for (const retryResult of retryResults) {
      const index = record.results.findIndex(r => r.channel === retryResult.channel && !r.success);
      if (index !== -1) {
        record.results[index] = retryResult;
      }
    }

    record.completedAt = new Date().toISOString();
    record.status = this.determineStatus(record.results);

    await this.saveRecord(record);

    // Schedule another retry if still failing
    if ((record.status === 'FAILED' || record.status === 'PARTIAL') && record.retryCount < this.maxRetries) {
      await this.scheduleRetry(record, recipient);
    }

    return record;
  }

  /**
   * Schedule retry with exponential backoff
   */
  private async scheduleRetry(record: NotificationDeliveryRecord, recipient: RecipientInfo): Promise<void> {
    // Calculate delay with exponential backoff: baseDelay * 2^retryCount
    const delayMs = this.baseDelayMs * Math.pow(2, record.retryCount);
    const retryAt = Date.now() + delayMs;

    console.log(`Scheduling retry for delivery ${record.id} in ${delayMs}ms (attempt ${record.retryCount + 1}/${this.maxRetries})`);

    // Store retry info in Redis sorted set (score = timestamp)
    await this.redis.zadd(
      'notification:retries',
      retryAt,
      JSON.stringify({ recordId: record.id, recipient })
    );
  }

  /**
   * Process pending retries
   */
  private startRetryProcessor(): void {
    setInterval(async () => {
      try {
        const now = Date.now();
        
        // Get retries that are due
        const dueRetries = await this.redis.zrangebyscore(
          'notification:retries',
          '-inf',
          now.toString(),
          'LIMIT',
          0,
          10
        );

        for (const retryData of dueRetries) {
          try {
            const { recordId, recipient } = JSON.parse(retryData);
            
            // Process retry
            await this.retryDelivery(recordId, recipient);
            
            // Remove from retry queue
            await this.redis.zrem('notification:retries', retryData);
          } catch (error) {
            console.error('Error processing retry:', error);
          }
        }
      } catch (error) {
        console.error('Error in retry processor:', error);
      }
    }, 5000); // Check every 5 seconds
  }

  /**
   * Get delivery record by ID
   */
  async getRecord(recordId: string): Promise<NotificationDeliveryRecord | null> {
    try {
      const data = await this.redis.get(`notification:delivery:${recordId}`);
      if (!data) {
        return null;
      }
      return JSON.parse(data);
    } catch (error) {
      console.error(`Error getting delivery record ${recordId}:`, error);
      return null;
    }
  }

  /**
   * Save delivery record
   */
  private async saveRecord(record: NotificationDeliveryRecord): Promise<void> {
    try {
      // Store with 30 day TTL
      await this.redis.setex(
        `notification:delivery:${record.id}`,
        30 * 24 * 60 * 60,
        JSON.stringify(record)
      );
    } catch (error) {
      console.error(`Error saving delivery record ${record.id}:`, error);
    }
  }

  /**
   * Get delivery records for a recipient
   */
  async getRecordsForRecipient(recipientId: string, limit: number = 50): Promise<NotificationDeliveryRecord[]> {
    try {
      const keys = await this.redis.keys(`notification:delivery:*`);
      const records: NotificationDeliveryRecord[] = [];

      for (const key of keys.slice(0, limit)) {
        const data = await this.redis.get(key);
        if (data) {
          const record = JSON.parse(data);
          if (record.recipientId === recipientId) {
            records.push(record);
          }
        }
      }

      // Sort by creation time (newest first)
      return records.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch (error) {
      console.error(`Error getting records for recipient ${recipientId}:`, error);
      return [];
    }
  }

  /**
   * Determine overall delivery status
   */
  private determineStatus(results: NotificationResult[]): 'PENDING' | 'DELIVERED' | 'FAILED' | 'PARTIAL' {
    if (results.length === 0) {
      return 'PENDING';
    }

    const successCount = results.filter(r => r.success).length;
    
    if (successCount === results.length) {
      return 'DELIVERED';
    } else if (successCount === 0) {
      return 'FAILED';
    } else {
      return 'PARTIAL';
    }
  }

  /**
   * Get channels for priority (matches router logic)
   */
  private getChannelsForPriority(priority: string): NotificationChannel[] {
    switch (priority) {
      case 'HIGH':
        return ['PUSH', 'SMS', 'EMAIL'];
      case 'MEDIUM':
        return ['PUSH', 'EMAIL'];
      case 'LOW':
        return ['PUSH'];
      default:
        return ['PUSH'];
    }
  }

  /**
   * Get delivery statistics
   */
  async getStatistics(): Promise<{
    total: number;
    delivered: number;
    failed: number;
    partial: number;
    pending: number;
  }> {
    try {
      const keys = await this.redis.keys('notification:delivery:*');
      const stats = {
        total: keys.length,
        delivered: 0,
        failed: 0,
        partial: 0,
        pending: 0,
      };

      for (const key of keys) {
        const data = await this.redis.get(key);
        if (data) {
          const record = JSON.parse(data);
          stats[record.status.toLowerCase() as keyof typeof stats]++;
        }
      }

      return stats;
    } catch (error) {
      console.error('Error getting delivery statistics:', error);
      return { total: 0, delivered: 0, failed: 0, partial: 0, pending: 0 };
    }
  }

  /**
   * Cleanup old records (called periodically)
   */
  async cleanup(): Promise<void> {
    // Redis TTL handles cleanup automatically
    console.log('Delivery records are automatically cleaned up by Redis TTL');
  }

  /**
   * Close Redis connection
   */
  async close(): Promise<void> {
    await this.redis.quit();
  }
}
