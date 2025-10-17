// Notification Service Types
import { AlertPriority, NotificationChannel, Language } from '@fuelshield/shared';

export interface NotificationPayload {
  recipientId: string;
  priority: AlertPriority;
  templateId: string;
  data: Record<string, any>;
  language: Language;
}

export interface NotificationResult {
  success: boolean;
  channel: NotificationChannel;
  recipientId: string;
  messageId?: string;
  error?: string;
  timestamp: string;
}

export interface NotificationDeliveryRecord {
  id: string;
  recipientId: string;
  priority: AlertPriority;
  channels: NotificationChannel[];
  templateId: string;
  data: Record<string, any>;
  language: Language;
  results: NotificationResult[];
  createdAt: string;
  completedAt?: string;
  retryCount: number;
  status: 'PENDING' | 'DELIVERED' | 'FAILED' | 'PARTIAL';
}

export interface PushNotificationData {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface SMSData {
  phoneNumber: string;
  message: string;
}

export interface EmailData {
  to: string;
  subject: string;
  body: string;
  html?: string;
}

export interface INotificationChannel {
  send(payload: NotificationPayload, recipient: RecipientInfo): Promise<NotificationResult>;
  getName(): NotificationChannel;
}

export interface RecipientInfo {
  id: string;
  email?: string;
  phone?: string;
  pushToken?: string;
  language: Language;
}
