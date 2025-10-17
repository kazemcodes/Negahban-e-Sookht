// SMS Channel (Twilio/AWS SNS)
import { Twilio } from 'twilio';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { INotificationChannel, NotificationPayload, NotificationResult, RecipientInfo } from '../types';
import { NotificationChannel } from '@fuelshield/shared';

export class SMSChannel implements INotificationChannel {
  private twilioClient?: Twilio;
  private snsClient?: SNSClient;
  private provider: 'twilio' | 'sns' | 'none' = 'none';
  private twilioPhoneNumber?: string;

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    // Try Twilio first
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
      try {
        this.twilioClient = new Twilio(
          process.env.TWILIO_ACCOUNT_SID,
          process.env.TWILIO_AUTH_TOKEN
        );
        this.twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
        this.provider = 'twilio';
        console.log('SMS channel initialized with Twilio');
        return;
      } catch (error) {
        console.error('Failed to initialize Twilio:', error);
      }
    }

    // Try AWS SNS
    if (process.env.AWS_REGION) {
      try {
        this.snsClient = new SNSClient({
          region: process.env.AWS_REGION,
          credentials: process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY ? {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
          } : undefined,
        });
        this.provider = 'sns';
        console.log('SMS channel initialized with AWS SNS');
        return;
      } catch (error) {
        console.error('Failed to initialize AWS SNS:', error);
      }
    }

    console.warn('SMS provider not configured. SMS notifications will be simulated.');
    this.provider = 'none';
  }

  async send(payload: NotificationPayload, recipient: RecipientInfo): Promise<NotificationResult> {
    const timestamp = new Date().toISOString();

    if (!recipient.phone) {
      return {
        success: false,
        channel: 'SMS',
        recipientId: recipient.id,
        error: 'No phone number available for recipient',
        timestamp,
      };
    }

    const message = this.formatMessage(payload);

    // Simulate if no provider configured
    if (this.provider === 'none') {
      console.log(`[SIMULATED] SMS to ${recipient.phone}:`, message);
      return {
        success: true,
        channel: 'SMS',
        recipientId: recipient.id,
        messageId: `sim-sms-${Date.now()}`,
        timestamp,
      };
    }

    try {
      // Wrap SMS sending with 10-second timeout (Req 14.3)
      const sendPromise = this.provider === 'twilio'
        ? this.sendViaTwilio(recipient.id, recipient.phone, message, timestamp)
        : this.sendViaSNS(recipient.id, recipient.phone, message, timestamp);

      const timeoutPromise = new Promise<NotificationResult>((_, reject) => {
        setTimeout(() => reject(new Error('SMS delivery timeout (10s limit exceeded)')), 10000);
      });

      return await Promise.race([sendPromise, timeoutPromise]);
    } catch (error: any) {
      console.error('Failed to send SMS:', error);
      return {
        success: false,
        channel: 'SMS',
        recipientId: recipient.id,
        error: error.message || 'Unknown error',
        timestamp,
      };
    }
  }

  private async sendViaTwilio(
    recipientId: string,
    phoneNumber: string,
    message: string,
    timestamp: string
  ): Promise<NotificationResult> {
    if (!this.twilioClient || !this.twilioPhoneNumber) {
      throw new Error('Twilio not initialized');
    }

    const result = await this.twilioClient.messages.create({
      body: message,
      from: this.twilioPhoneNumber,
      to: phoneNumber,
    });

    return {
      success: result.status !== 'failed',
      channel: 'SMS',
      recipientId,
      messageId: result.sid,
      timestamp,
    };
  }

  private async sendViaSNS(
    recipientId: string,
    phoneNumber: string,
    message: string,
    timestamp: string
  ): Promise<NotificationResult> {
    if (!this.snsClient) {
      throw new Error('SNS not initialized');
    }

    const command = new PublishCommand({
      PhoneNumber: phoneNumber,
      Message: message,
    });

    const result = await this.snsClient.send(command);

    return {
      success: !!result.MessageId,
      channel: 'SMS',
      recipientId,
      messageId: result.MessageId,
      timestamp,
    };
  }

  getName(): NotificationChannel {
    return 'SMS';
  }

  private formatMessage(payload: NotificationPayload): string {
    // Keep SMS messages concise (160 characters recommended)
    const { plateNumber, stationName, incidentId } = payload.data;
    return `FuelShield Alert: Vehicle ${plateNumber} detected at ${stationName}. ID: ${incidentId}`;
  }
}
