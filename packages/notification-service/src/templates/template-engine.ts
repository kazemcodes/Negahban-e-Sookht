// Notification Template Engine
import { Language } from '@fuelshield/shared';

export interface TemplateData {
  plateNumber: string;
  stationName: string;
  stationId: string;
  incidentId: string;
  incidentLink: string;
  priority: string;
  timestamp: string;
  confidence?: number;
  reason?: string;
  cameraId?: string;
  [key: string]: any;
}

export interface Template {
  id: string;
  title: {
    en: string;
    fa: string;
  };
  body: {
    en: string;
    fa: string;
  };
}

export class TemplateEngine {
  private templates: Map<string, Template>;

  constructor() {
    this.templates = new Map();
    this.initializeTemplates();
  }

  private initializeTemplates(): void {
    // Alert notification template (Req 14.4)
    this.templates.set('alert_notification', {
      id: 'alert_notification',
      title: {
        en: 'FuelShield Alert - Vehicle {{plateNumber}}',
        fa: 'هشدار فیول‌شیلد - خودرو {{plateNumber}}',
      },
      body: {
        en: 'Vehicle with plate {{plateNumber}} detected at {{stationName}}. Priority: {{priority}}. View details: {{incidentLink}}',
        fa: 'خودرو با پلاک {{plateNumber}} در {{stationName}} شناسایی شد. اولویت: {{priority}}. مشاهده جزئیات: {{incidentLink}}',
      },
    });

    // Blacklist match alert
    this.templates.set('blacklist_match', {
      id: 'blacklist_match',
      title: {
        en: 'Blacklist Match - {{plateNumber}}',
        fa: 'تطابق لیست سیاه - {{plateNumber}}',
      },
      body: {
        en: 'ALERT: Blacklisted vehicle {{plateNumber}} detected at {{stationName}}. Reason: {{reason}}. Incident: {{incidentId}}',
        fa: 'هشدار: خودرو در لیست سیاه {{plateNumber}} در {{stationName}} شناسایی شد. دلیل: {{reason}}. شناسه رویداد: {{incidentId}}',
      },
    });

    // Suspicious behavior alert
    this.templates.set('suspicious_behavior', {
      id: 'suspicious_behavior',
      title: {
        en: 'Suspicious Activity - {{plateNumber}}',
        fa: 'فعالیت مشکوک - {{plateNumber}}',
      },
      body: {
        en: 'Suspicious behavior detected for vehicle {{plateNumber}} at {{stationName}}. Review required. Incident: {{incidentId}}',
        fa: 'رفتار مشکوک برای خودرو {{plateNumber}} در {{stationName}} شناسایی شد. نیاز به بررسی. شناسه رویداد: {{incidentId}}',
      },
    });

    // Pump block notification
    this.templates.set('pump_blocked', {
      id: 'pump_blocked',
      title: {
        en: 'Pump Blocked - {{plateNumber}}',
        fa: 'پمپ مسدود شد - {{plateNumber}}',
      },
      body: {
        en: 'Fuel pump automatically blocked for vehicle {{plateNumber}} at {{stationName}}. Incident: {{incidentId}}',
        fa: 'پمپ سوخت به طور خودکار برای خودرو {{plateNumber}} در {{stationName}} مسدود شد. شناسه رویداد: {{incidentId}}',
      },
    });

    // Verification required
    this.templates.set('verification_required', {
      id: 'verification_required',
      title: {
        en: 'Verification Required - {{plateNumber}}',
        fa: 'نیاز به تایید - {{plateNumber}}',
      },
      body: {
        en: 'Low confidence detection for plate {{plateNumber}} at {{stationName}}. Please verify. Confidence: {{confidence}}%',
        fa: 'شناسایی با اطمینان پایین برای پلاک {{plateNumber}} در {{stationName}}. لطفا تایید کنید. اطمینان: {{confidence}}%',
      },
    });

    // Manual incident created
    this.templates.set('manual_incident', {
      id: 'manual_incident',
      title: {
        en: 'Manual Incident Reported - {{plateNumber}}',
        fa: 'رویداد دستی گزارش شد - {{plateNumber}}',
      },
      body: {
        en: 'Manual incident reported for vehicle {{plateNumber}} at {{stationName}}. Incident: {{incidentId}}',
        fa: 'رویداد دستی برای خودرو {{plateNumber}} در {{stationName}} گزارش شد. شناسه رویداد: {{incidentId}}',
      },
    });

    console.log(`Initialized ${this.templates.size} notification templates`);
  }

  /**
   * Render a template with data in the specified language (Req 14.4)
   */
  render(templateId: string, data: TemplateData, language: Language): { title: string; body: string } {
    const template = this.templates.get(templateId);
    
    if (!template) {
      console.error(`Template ${templateId} not found`);
      return {
        title: 'FuelShield Alert',
        body: `Incident ${data.incidentId} at ${data.stationName}`,
      };
    }

    const title = this.interpolate(template.title[language], data);
    const body = this.interpolate(template.body[language], data);

    return { title, body };
  }

  /**
   * Interpolate template variables with data
   */
  private interpolate(template: string, data: TemplateData): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      const value = data[key];
      if (value === undefined || value === null) {
        console.warn(`Template variable ${key} not found in data`);
        return match;
      }
      return String(value);
    });
  }

  /**
   * Get all available template IDs
   */
  getTemplateIds(): string[] {
    return Array.from(this.templates.keys());
  }

  /**
   * Check if a template exists
   */
  hasTemplate(templateId: string): boolean {
    return this.templates.has(templateId);
  }

  /**
   * Add or update a custom template
   */
  setTemplate(template: Template): void {
    this.templates.set(template.id, template);
  }
}
