// Notification Service Core
import { NotificationRouter } from './notification-router';
import { TemplateEngine, TemplateData } from './templates/template-engine';
import { DeliveryTracker } from './delivery-tracker';
import { NotificationPayload, RecipientInfo, NotificationDeliveryRecord } from './types';
import { AlertPriority, Language } from '@fuelshield/shared';

export class NotificationService {
  private router: NotificationRouter;
  private templateEngine: TemplateEngine;
  private deliveryTracker: DeliveryTracker;

  constructor(redisUrl?: string) {
    this.router = new NotificationRouter();
    this.templateEngine = new TemplateEngine();
    this.deliveryTracker = new DeliveryTracker(this.router, redisUrl);

    console.log('Notification service initialized');
  }

  /**
   * Send notification using template
   */
  async sendNotification(
    recipientId: string,
    templateId: string,
    templateData: TemplateData,
    priority: AlertPriority,
    language: Language = 'en',
    recipientInfo?: RecipientInfo
  ): Promise<NotificationDeliveryRecord> {
    // Render template
    const { title, body } = this.templateEngine.render(templateId, templateData, language);

    // Create payload
    const payload: NotificationPayload = {
      recipientId,
      priority,
      templateId,
      data: {
        title,
        body,
        ...templateData,
      },
      language,
    };

    // Get recipient info (in real implementation, fetch from user service)
    const recipient = recipientInfo || await this.getRecipientInfo(recipientId);

    // Send and track
    return await this.deliveryTracker.sendAndTrack(payload, recipient);
  }

  /**
   * Send alert notification (convenience method)
   */
  async sendAlert(
    recipientId: string,
    plateNumber: string,
    stationName: string,
    stationId: string,
    incidentId: string,
    incidentLink: string,
    priority: AlertPriority,
    language: Language = 'en',
    additionalData?: Record<string, any>
  ): Promise<NotificationDeliveryRecord> {
    const templateData: TemplateData = {
      plateNumber,
      stationName,
      stationId,
      incidentId,
      incidentLink,
      priority,
      timestamp: new Date().toISOString(),
      ...additionalData,
    };

    return await this.sendNotification(
      recipientId,
      'alert_notification',
      templateData,
      priority,
      language
    );
  }

  /**
   * Send blacklist match alert
   */
  async sendBlacklistMatchAlert(
    recipientId: string,
    plateNumber: string,
    stationName: string,
    stationId: string,
    incidentId: string,
    incidentLink: string,
    reason: string,
    language: Language = 'en'
  ): Promise<NotificationDeliveryRecord> {
    const templateData: TemplateData = {
      plateNumber,
      stationName,
      stationId,
      incidentId,
      incidentLink,
      reason,
      priority: 'HIGH',
      timestamp: new Date().toISOString(),
    };

    return await this.sendNotification(
      recipientId,
      'blacklist_match',
      templateData,
      'HIGH',
      language
    );
  }

  /**
   * Send suspicious behavior alert
   */
  async sendSuspiciousBehaviorAlert(
    recipientId: string,
    plateNumber: string,
    stationName: string,
    stationId: string,
    incidentId: string,
    incidentLink: string,
    language: Language = 'en'
  ): Promise<NotificationDeliveryRecord> {
    const templateData: TemplateData = {
      plateNumber,
      stationName,
      stationId,
      incidentId,
      incidentLink,
      priority: 'MEDIUM',
      timestamp: new Date().toISOString(),
    };

    return await this.sendNotification(
      recipientId,
      'suspicious_behavior',
      templateData,
      'MEDIUM',
      language
    );
  }

  /**
   * Get delivery record
   */
  async getDeliveryRecord(recordId: string): Promise<NotificationDeliveryRecord | null> {
    return await this.deliveryTracker.getRecord(recordId);
  }

  /**
   * Get delivery records for recipient
   */
  async getRecipientDeliveries(recipientId: string, limit: number = 50): Promise<NotificationDeliveryRecord[]> {
    return await this.deliveryTracker.getRecordsForRecipient(recipientId, limit);
  }

  /**
   * Get delivery statistics
   */
  async getStatistics() {
    return await this.deliveryTracker.getStatistics();
  }

  /**
   * Get available templates
   */
  getAvailableTemplates(): string[] {
    return this.templateEngine.getTemplateIds();
  }

  /**
   * Get recipient info (mock implementation - should fetch from user service)
   */
  private async getRecipientInfo(recipientId: string): Promise<RecipientInfo> {
    // In production, this would call the user service
    // For now, return mock data
    return {
      id: recipientId,
      email: `user-${recipientId}@example.com`,
      phone: '+1234567890',
      pushToken: `token-${recipientId}`,
      language: 'en',
    };
  }

  /**
   * Close connections
   */
  async close(): Promise<void> {
    await this.deliveryTracker.close();
  }
}
