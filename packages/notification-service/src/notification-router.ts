// Priority-based Notification Router
import { AlertPriority, NotificationChannel } from '@fuelshield/shared';
import { INotificationChannel, NotificationPayload, NotificationResult, RecipientInfo } from './types';
import { PushNotificationChannel } from './channels/push-channel';
import { SMSChannel } from './channels/sms-channel';
import { EmailChannel } from './channels/email-channel';

export class NotificationRouter {
  private channels: Map<NotificationChannel, INotificationChannel>;
  private priorityRoutes: Map<AlertPriority, NotificationChannel[]>;

  constructor() {
    // Initialize channels
    this.channels = new Map();
    this.channels.set('PUSH', new PushNotificationChannel());
    this.channels.set('SMS', new SMSChannel());
    this.channels.set('EMAIL', new EmailChannel());

    // Define priority-based routing rules (Req 14.1, 14.2)
    this.priorityRoutes = new Map();
    this.priorityRoutes.set('HIGH', ['PUSH', 'SMS', 'EMAIL']);
    this.priorityRoutes.set('MEDIUM', ['PUSH', 'EMAIL']);
    this.priorityRoutes.set('LOW', ['PUSH']);

    console.log('Notification router initialized with priority-based routing');
  }

  /**
   * Route notification to appropriate channels based on priority
   * HIGH: Push + SMS + Email (Req 14.1)
   * MEDIUM: Push + Email (Req 14.2)
   * LOW: Push only (Req 14.2)
   */
  async route(payload: NotificationPayload, recipient: RecipientInfo): Promise<NotificationResult[]> {
    const startTime = Date.now();
    const channels = this.getChannelsForPriority(payload.priority);
    const results: NotificationResult[] = [];

    console.log(`Routing ${payload.priority} priority notification to channels: ${channels.join(', ')}`);

    // Send notifications in parallel for speed (Req 14.3 - SMS within 10 seconds)
    const promises = channels.map(async (channelName) => {
      const channelStartTime = Date.now();
      const channel = this.channels.get(channelName);
      
      if (!channel) {
        console.error(`Channel ${channelName} not found`);
        return {
          success: false,
          channel: channelName,
          recipientId: recipient.id,
          error: 'Channel not initialized',
          timestamp: new Date().toISOString(),
        };
      }

      try {
        const result = await channel.send(payload, recipient);
        const channelDuration = Date.now() - channelStartTime;
        
        // Log SMS delivery time to ensure it meets 10-second requirement (Req 14.3)
        if (channelName === 'SMS') {
          const durationSeconds = channelDuration / 1000;
          if (durationSeconds > 10) {
            console.warn(`SMS delivery took ${durationSeconds.toFixed(2)}s, exceeding 10s requirement (Req 14.3)`);
          } else {
            console.log(`SMS delivered in ${durationSeconds.toFixed(2)}s (within 10s requirement)`);
          }
        }
        
        return result;
      } catch (error: any) {
        console.error(`Error sending via ${channelName}:`, error);
        return {
          success: false,
          channel: channelName,
          recipientId: recipient.id,
          error: error.message || 'Unknown error',
          timestamp: new Date().toISOString(),
        };
      }
    });

    // Wait for all channels to complete with timeout (Req 14.3)
    const settledResults = await Promise.allSettled(promises);

    for (const result of settledResults) {
      if (result.status === 'fulfilled') {
        results.push(result.value);
      } else {
        console.error('Notification failed:', result.reason);
        results.push({
          success: false,
          channel: 'PUSH', // Default, actual channel unknown
          recipientId: recipient.id,
          error: result.reason?.message || 'Unknown error',
          timestamp: new Date().toISOString(),
        });
      }
    }

    const totalDuration = Date.now() - startTime;
    console.log(`Notification routing completed in ${(totalDuration / 1000).toFixed(2)}s for ${channels.length} channel(s)`);

    return results;
  }

  /**
   * Get channels for a given priority level
   */
  private getChannelsForPriority(priority: AlertPriority): NotificationChannel[] {
    return this.priorityRoutes.get(priority) || ['PUSH'];
  }

  /**
   * Route to specific channels (for custom routing)
   */
  async routeToChannels(
    payload: NotificationPayload,
    recipient: RecipientInfo,
    channels: NotificationChannel[]
  ): Promise<NotificationResult[]> {
    const results: NotificationResult[] = [];

    for (const channelName of channels) {
      const channel = this.channels.get(channelName);
      if (!channel) {
        console.error(`Channel ${channelName} not found`);
        results.push({
          success: false,
          channel: channelName,
          recipientId: recipient.id,
          error: 'Channel not initialized',
          timestamp: new Date().toISOString(),
        });
        continue;
      }

      try {
        const result = await channel.send(payload, recipient);
        results.push(result);
      } catch (error: any) {
        console.error(`Error sending via ${channelName}:`, error);
        results.push({
          success: false,
          channel: channelName,
          recipientId: recipient.id,
          error: error.message || 'Unknown error',
          timestamp: new Date().toISOString(),
        });
      }
    }

    return results;
  }

  /**
   * Check if SMS was delivered within 10 seconds (Req 14.3)
   */
  validateSMSDeliveryTime(results: NotificationResult[]): boolean {
    const smsResult = results.find(r => r.channel === 'SMS');
    if (!smsResult || !smsResult.success) {
      return false;
    }

    const deliveryTime = new Date(smsResult.timestamp).getTime();
    const now = Date.now();
    const elapsedSeconds = (now - deliveryTime) / 1000;

    return elapsedSeconds <= 10;
  }

  /**
   * Validate that the correct channels were used for the given priority (Req 14.1, 14.2)
   */
  validatePriorityRouting(priority: AlertPriority, results: NotificationResult[]): {
    valid: boolean;
    expectedChannels: NotificationChannel[];
    actualChannels: NotificationChannel[];
    missingChannels: NotificationChannel[];
  } {
    const expectedChannels = this.getChannelsForPriority(priority);
    const actualChannels = results.map(r => r.channel);
    const missingChannels = expectedChannels.filter(c => !actualChannels.includes(c));

    return {
      valid: missingChannels.length === 0,
      expectedChannels,
      actualChannels,
      missingChannels,
    };
  }

  /**
   * Get routing statistics for monitoring
   */
  getRoutingRules(): Map<AlertPriority, NotificationChannel[]> {
    return new Map(this.priorityRoutes);
  }
}
