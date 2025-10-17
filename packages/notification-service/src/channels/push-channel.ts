// Push Notification Channel (FCM/APNS)
import * as admin from 'firebase-admin';
import { INotificationChannel, NotificationPayload, NotificationResult, RecipientInfo } from '../types';
import { NotificationChannel } from '@fuelshield/shared';

export class PushNotificationChannel implements INotificationChannel {
  private initialized: boolean = false;

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    try {
      // Initialize Firebase Admin SDK
      // Check if already initialized
      if (admin.apps.length === 0) {
        const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
        
        if (serviceAccountPath) {
          const serviceAccount = require(serviceAccountPath);
          admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
          });
        } else if (process.env.FIREBASE_PROJECT_ID) {
          // Use application default credentials (for GCP environments)
          admin.initializeApp({
            credential: admin.credential.applicationDefault(),
            projectId: process.env.FIREBASE_PROJECT_ID,
          });
        } else {
          console.warn('Firebase credentials not configured. Push notifications will be simulated.');
          this.initialized = false;
          return;
        }
      }
      
      this.initialized = true;
      console.log('Push notification channel initialized');
    } catch (error) {
      console.error('Failed to initialize push notification channel:', error);
      this.initialized = false;
    }
  }

  async send(payload: NotificationPayload, recipient: RecipientInfo): Promise<NotificationResult> {
    const timestamp = new Date().toISOString();

    if (!recipient.pushToken) {
      return {
        success: false,
        channel: 'PUSH',
        recipientId: recipient.id,
        error: 'No push token available for recipient',
        timestamp,
      };
    }

    // If not initialized, simulate sending
    if (!this.initialized) {
      console.log(`[SIMULATED] Push notification to ${recipient.id}:`, payload.data);
      return {
        success: true,
        channel: 'PUSH',
        recipientId: recipient.id,
        messageId: `sim-push-${Date.now()}`,
        timestamp,
      };
    }

    try {
      const message: admin.messaging.Message = {
        token: recipient.pushToken,
        notification: {
          title: payload.data.title || 'FuelShield Alert',
          body: payload.data.body || '',
        },
        data: {
          priority: payload.priority,
          templateId: payload.templateId,
          ...this.convertDataToStrings(payload.data),
        },
        android: {
          priority: payload.priority === 'HIGH' ? 'high' : 'normal',
        },
        apns: {
          payload: {
            aps: {
              alert: {
                title: payload.data.title || 'FuelShield Alert',
                body: payload.data.body || '',
              },
              sound: payload.priority === 'HIGH' ? 'default' : undefined,
            },
          },
        },
      };

      const messageId = await admin.messaging().send(message);

      return {
        success: true,
        channel: 'PUSH',
        recipientId: recipient.id,
        messageId,
        timestamp,
      };
    } catch (error: any) {
      console.error('Failed to send push notification:', error);
      return {
        success: false,
        channel: 'PUSH',
        recipientId: recipient.id,
        error: error.message || 'Unknown error',
        timestamp,
      };
    }
  }

  getName(): NotificationChannel {
    return 'PUSH';
  }

  private convertDataToStrings(data: Record<string, any>): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== null && value !== undefined) {
        result[key] = typeof value === 'string' ? value : JSON.stringify(value);
      }
    }
    return result;
  }
}
