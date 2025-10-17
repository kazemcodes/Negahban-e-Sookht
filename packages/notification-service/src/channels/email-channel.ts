// Email Channel (SendGrid/AWS SES)
import sgMail from '@sendgrid/mail';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { INotificationChannel, NotificationPayload, NotificationResult, RecipientInfo } from '../types';
import { NotificationChannel } from '@fuelshield/shared';

export class EmailChannel implements INotificationChannel {
  private sesClient?: SESClient;
  private provider: 'sendgrid' | 'ses' | 'none' = 'none';
  private fromEmail: string;

  constructor() {
    this.fromEmail = process.env.EMAIL_FROM || 'alerts@fuelshield.com';
    this.initialize();
  }

  private initialize(): void {
    // Try SendGrid first
    if (process.env.SENDGRID_API_KEY) {
      try {
        sgMail.setApiKey(process.env.SENDGRID_API_KEY);
        this.provider = 'sendgrid';
        console.log('Email channel initialized with SendGrid');
        return;
      } catch (error) {
        console.error('Failed to initialize SendGrid:', error);
      }
    }

    // Try AWS SES
    if (process.env.AWS_REGION) {
      try {
        this.sesClient = new SESClient({
          region: process.env.AWS_REGION,
          credentials: process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY ? {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
          } : undefined,
        });
        this.provider = 'ses';
        console.log('Email channel initialized with AWS SES');
        return;
      } catch (error) {
        console.error('Failed to initialize AWS SES:', error);
      }
    }

    console.warn('Email provider not configured. Email notifications will be simulated.');
    this.provider = 'none';
  }

  async send(payload: NotificationPayload, recipient: RecipientInfo): Promise<NotificationResult> {
    const timestamp = new Date().toISOString();

    if (!recipient.email) {
      return {
        success: false,
        channel: 'EMAIL',
        recipientId: recipient.id,
        error: 'No email address available for recipient',
        timestamp,
      };
    }

    const { subject, body, html } = this.formatEmail(payload);

    // Simulate if no provider configured
    if (this.provider === 'none') {
      console.log(`[SIMULATED] Email to ${recipient.email}:`, { subject, body });
      return {
        success: true,
        channel: 'EMAIL',
        recipientId: recipient.id,
        messageId: `sim-email-${Date.now()}`,
        timestamp,
      };
    }

    try {
      if (this.provider === 'sendgrid') {
        return await this.sendViaSendGrid(recipient.id, recipient.email, subject, body, html, timestamp);
      } else {
        return await this.sendViaSES(recipient.id, recipient.email, subject, body, html, timestamp);
      }
    } catch (error: any) {
      console.error('Failed to send email:', error);
      return {
        success: false,
        channel: 'EMAIL',
        recipientId: recipient.id,
        error: error.message || 'Unknown error',
        timestamp,
      };
    }
  }

  private async sendViaSendGrid(
    recipientId: string,
    email: string,
    subject: string,
    body: string,
    html: string,
    timestamp: string
  ): Promise<NotificationResult> {
    const msg = {
      to: email,
      from: this.fromEmail,
      subject,
      text: body,
      html,
    };

    const [response] = await sgMail.send(msg);

    return {
      success: response.statusCode >= 200 && response.statusCode < 300,
      channel: 'EMAIL',
      recipientId,
      messageId: response.headers['x-message-id'] as string,
      timestamp,
    };
  }

  private async sendViaSES(
    recipientId: string,
    email: string,
    subject: string,
    body: string,
    html: string,
    timestamp: string
  ): Promise<NotificationResult> {
    if (!this.sesClient) {
      throw new Error('SES not initialized');
    }

    const command = new SendEmailCommand({
      Source: this.fromEmail,
      Destination: {
        ToAddresses: [email],
      },
      Message: {
        Subject: {
          Data: subject,
          Charset: 'UTF-8',
        },
        Body: {
          Text: {
            Data: body,
            Charset: 'UTF-8',
          },
          Html: {
            Data: html,
            Charset: 'UTF-8',
          },
        },
      },
    });

    const result = await this.sesClient.send(command);

    return {
      success: !!result.MessageId,
      channel: 'EMAIL',
      recipientId,
      messageId: result.MessageId,
      timestamp,
    };
  }

  getName(): NotificationChannel {
    return 'EMAIL';
  }

  private formatEmail(payload: NotificationPayload): { subject: string; body: string; html: string } {
    const { plateNumber, stationName, incidentId, incidentLink, priority } = payload.data;
    
    const subject = `FuelShield ${priority} Priority Alert - Vehicle ${plateNumber}`;
    
    const body = `
FuelShield Alert

Priority: ${priority}
Vehicle Plate: ${plateNumber}
Station: ${stationName}
Incident ID: ${incidentId}

View incident details: ${incidentLink}

This is an automated alert from FuelShield.
    `.trim();

    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: ${priority === 'HIGH' ? '#dc3545' : priority === 'MEDIUM' ? '#ffc107' : '#17a2b8'}; color: white; padding: 20px; text-align: center; }
    .content { padding: 20px; background-color: #f8f9fa; }
    .detail { margin: 10px 0; }
    .label { font-weight: bold; }
    .button { display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
    .footer { text-align: center; padding: 20px; color: #6c757d; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>FuelShield Alert</h1>
      <p>${priority} Priority</p>
    </div>
    <div class="content">
      <div class="detail">
        <span class="label">Vehicle Plate:</span> ${plateNumber}
      </div>
      <div class="detail">
        <span class="label">Station:</span> ${stationName}
      </div>
      <div class="detail">
        <span class="label">Incident ID:</span> ${incidentId}
      </div>
      <a href="${incidentLink}" class="button">View Incident Details</a>
    </div>
    <div class="footer">
      This is an automated alert from FuelShield.
    </div>
  </div>
</body>
</html>
    `.trim();

    return { subject, body, html };
  }
}
