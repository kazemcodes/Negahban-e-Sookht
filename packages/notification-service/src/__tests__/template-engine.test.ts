// Template Engine Tests (Req 14.4)
import { describe, it, expect, beforeEach } from 'vitest';
import { TemplateEngine, TemplateData } from '../templates/template-engine';

describe('TemplateEngine', () => {
  let engine: TemplateEngine;

  beforeEach(() => {
    engine = new TemplateEngine();
  });

  describe('Template Rendering', () => {
    it('should render alert notification in English', () => {
      const data: TemplateData = {
        plateNumber: 'ABC-123',
        stationName: 'Station 1',
        stationId: 'station-1',
        incidentId: 'incident-123',
        incidentLink: 'https://fuelshield.com/incidents/incident-123',
        priority: 'HIGH',
        timestamp: '2025-10-17T10:00:00Z',
      };

      const result = engine.render('alert_notification', data, 'en');

      expect(result.title).toBe('FuelShield Alert - Vehicle ABC-123');
      expect(result.body).toContain('ABC-123');
      expect(result.body).toContain('Station 1');
      expect(result.body).toContain('HIGH');
      expect(result.body).toContain('https://fuelshield.com/incidents/incident-123');
    });

    it('should render alert notification in Farsi', () => {
      const data: TemplateData = {
        plateNumber: 'ABC-123',
        stationName: 'ایستگاه ۱',
        stationId: 'station-1',
        incidentId: 'incident-123',
        incidentLink: 'https://fuelshield.com/incidents/incident-123',
        priority: 'بالا',
        timestamp: '2025-10-17T10:00:00Z',
      };

      const result = engine.render('alert_notification', data, 'fa');

      expect(result.title).toContain('هشدار فیول‌شیلد');
      expect(result.title).toContain('ABC-123');
      expect(result.body).toContain('ABC-123');
      expect(result.body).toContain('ایستگاه ۱');
      expect(result.body).toContain('بالا');
    });

    it('should render blacklist match alert in English', () => {
      const data: TemplateData = {
        plateNumber: 'XYZ-789',
        stationName: 'Station 2',
        stationId: 'station-2',
        incidentId: 'incident-456',
        incidentLink: 'https://fuelshield.com/incidents/incident-456',
        reason: 'Known smuggler',
        priority: 'HIGH',
        timestamp: '2025-10-17T11:00:00Z',
      };

      const result = engine.render('blacklist_match', data, 'en');

      expect(result.title).toBe('Blacklist Match - XYZ-789');
      expect(result.body).toContain('Blacklisted vehicle XYZ-789');
      expect(result.body).toContain('Station 2');
      expect(result.body).toContain('Known smuggler');
      expect(result.body).toContain('incident-456');
    });

    it('should render blacklist match alert in Farsi', () => {
      const data: TemplateData = {
        plateNumber: 'XYZ-789',
        stationName: 'ایستگاه ۲',
        stationId: 'station-2',
        incidentId: 'incident-456',
        incidentLink: 'https://fuelshield.com/incidents/incident-456',
        reason: 'قاچاقچی شناخته شده',
        priority: 'HIGH',
        timestamp: '2025-10-17T11:00:00Z',
      };

      const result = engine.render('blacklist_match', data, 'fa');

      expect(result.title).toContain('تطابق لیست سیاه');
      expect(result.title).toContain('XYZ-789');
      expect(result.body).toContain('XYZ-789');
      expect(result.body).toContain('ایستگاه ۲');
      expect(result.body).toContain('قاچاقچی شناخته شده');
    });

    it('should render suspicious behavior alert in both languages', () => {
      const data: TemplateData = {
        plateNumber: 'DEF-456',
        stationName: 'Station 3',
        stationId: 'station-3',
        incidentId: 'incident-789',
        incidentLink: 'https://fuelshield.com/incidents/incident-789',
        priority: 'MEDIUM',
        timestamp: '2025-10-17T12:00:00Z',
      };

      const enResult = engine.render('suspicious_behavior', data, 'en');
      expect(enResult.title).toBe('Suspicious Activity - DEF-456');
      expect(enResult.body).toContain('Suspicious behavior detected');

      const faResult = engine.render('suspicious_behavior', data, 'fa');
      expect(faResult.title).toContain('فعالیت مشکوک');
      expect(faResult.body).toContain('رفتار مشکوک');
    });

    it('should render pump blocked notification', () => {
      const data: TemplateData = {
        plateNumber: 'GHI-789',
        stationName: 'Station 4',
        stationId: 'station-4',
        incidentId: 'incident-101',
        incidentLink: 'https://fuelshield.com/incidents/incident-101',
        priority: 'HIGH',
        timestamp: '2025-10-17T13:00:00Z',
      };

      const enResult = engine.render('pump_blocked', data, 'en');
      expect(enResult.title).toBe('Pump Blocked - GHI-789');
      expect(enResult.body).toContain('automatically blocked');

      const faResult = engine.render('pump_blocked', data, 'fa');
      expect(faResult.title).toContain('پمپ مسدود شد');
      expect(faResult.body).toContain('مسدود شد');
    });

    it('should render verification required notification', () => {
      const data: TemplateData = {
        plateNumber: 'JKL-012',
        stationName: 'Station 5',
        stationId: 'station-5',
        incidentId: 'incident-202',
        incidentLink: 'https://fuelshield.com/incidents/incident-202',
        confidence: 65,
        priority: 'LOW',
        timestamp: '2025-10-17T14:00:00Z',
      };

      const enResult = engine.render('verification_required', data, 'en');
      expect(enResult.title).toBe('Verification Required - JKL-012');
      expect(enResult.body).toContain('Low confidence detection');
      expect(enResult.body).toContain('65%');

      const faResult = engine.render('verification_required', data, 'fa');
      expect(faResult.title).toContain('نیاز به تایید');
      expect(faResult.body).toContain('اطمینان پایین');
    });

    it('should render manual incident notification', () => {
      const data: TemplateData = {
        plateNumber: 'MNO-345',
        stationName: 'Station 6',
        stationId: 'station-6',
        incidentId: 'incident-303',
        incidentLink: 'https://fuelshield.com/incidents/incident-303',
        priority: 'MEDIUM',
        timestamp: '2025-10-17T15:00:00Z',
      };

      const enResult = engine.render('manual_incident', data, 'en');
      expect(enResult.title).toBe('Manual Incident Reported - MNO-345');
      expect(enResult.body).toContain('Manual incident reported');

      const faResult = engine.render('manual_incident', data, 'fa');
      expect(faResult.title).toContain('رویداد دستی گزارش شد');
      expect(faResult.body).toContain('رویداد دستی');
    });
  });

  describe('Template Management', () => {
    it('should return all template IDs', () => {
      const templateIds = engine.getTemplateIds();

      expect(templateIds).toContain('alert_notification');
      expect(templateIds).toContain('blacklist_match');
      expect(templateIds).toContain('suspicious_behavior');
      expect(templateIds).toContain('pump_blocked');
      expect(templateIds).toContain('verification_required');
      expect(templateIds).toContain('manual_incident');
      expect(templateIds.length).toBeGreaterThanOrEqual(6);
    });

    it('should check if template exists', () => {
      expect(engine.hasTemplate('alert_notification')).toBe(true);
      expect(engine.hasTemplate('blacklist_match')).toBe(true);
      expect(engine.hasTemplate('nonexistent_template')).toBe(false);
    });

    it('should allow adding custom templates', () => {
      engine.setTemplate({
        id: 'custom_template',
        title: {
          en: 'Custom Alert',
          fa: 'هشدار سفارشی',
        },
        body: {
          en: 'Custom message for {{plateNumber}}',
          fa: 'پیام سفارشی برای {{plateNumber}}',
        },
      });

      expect(engine.hasTemplate('custom_template')).toBe(true);

      const data: TemplateData = {
        plateNumber: 'TEST-123',
        stationName: 'Test Station',
        stationId: 'test-station',
        incidentId: 'test-incident',
        incidentLink: 'https://test.com',
        priority: 'LOW',
        timestamp: '2025-10-17T16:00:00Z',
      };

      const result = engine.render('custom_template', data, 'en');
      expect(result.title).toBe('Custom Alert');
      expect(result.body).toBe('Custom message for TEST-123');
    });
  });

  describe('Error Handling', () => {
    it('should handle missing template gracefully', () => {
      const data: TemplateData = {
        plateNumber: 'ABC-123',
        stationName: 'Station 1',
        stationId: 'station-1',
        incidentId: 'incident-123',
        incidentLink: 'https://fuelshield.com/incidents/incident-123',
        priority: 'HIGH',
        timestamp: '2025-10-17T10:00:00Z',
      };

      const result = engine.render('nonexistent_template', data, 'en');

      expect(result.title).toBe('FuelShield Alert');
      expect(result.body).toContain('incident-123');
      expect(result.body).toContain('Station 1');
    });

    it('should handle missing template variables', () => {
      const data: TemplateData = {
        plateNumber: 'ABC-123',
        stationName: 'Station 1',
        stationId: 'station-1',
        incidentId: 'incident-123',
        incidentLink: 'https://fuelshield.com/incidents/incident-123',
        priority: 'HIGH',
        timestamp: '2025-10-17T10:00:00Z',
        // Missing 'reason' field
      };

      const result = engine.render('blacklist_match', data, 'en');

      // Should keep placeholder for missing variable
      expect(result.body).toContain('{{reason}}');
    });
  });

  describe('Variable Interpolation', () => {
    it('should interpolate all variables correctly', () => {
      const data: TemplateData = {
        plateNumber: 'ABC-123',
        stationName: 'Main Station',
        stationId: 'main-station-id',
        incidentId: 'inc-999',
        incidentLink: 'https://app.fuelshield.com/incidents/inc-999',
        priority: 'HIGH',
        timestamp: '2025-10-17T10:30:00Z',
        cameraId: 'cam-01',
        confidence: 98,
      };

      const result = engine.render('alert_notification', data, 'en');

      expect(result.title).not.toContain('{{');
      expect(result.body).not.toContain('{{');
      expect(result.body).toContain('ABC-123');
      expect(result.body).toContain('Main Station');
      expect(result.body).toContain('HIGH');
      expect(result.body).toContain('https://app.fuelshield.com/incidents/inc-999');
    });

    it('should handle numeric values in interpolation', () => {
      const data: TemplateData = {
        plateNumber: 'TEST-456',
        stationName: 'Station',
        stationId: 'station-id',
        incidentId: 'incident-id',
        incidentLink: 'https://test.com',
        confidence: 75,
        priority: 'LOW',
        timestamp: '2025-10-17T10:00:00Z',
      };

      const result = engine.render('verification_required', data, 'en');

      expect(result.body).toContain('75%');
    });
  });

  describe('Language Support (Req 14.4)', () => {
    it('should support both English and Farsi for all templates', () => {
      const templateIds = engine.getTemplateIds();
      const data: TemplateData = {
        plateNumber: 'TEST-789',
        stationName: 'Test Station',
        stationId: 'test-station',
        incidentId: 'test-incident',
        incidentLink: 'https://test.com',
        priority: 'MEDIUM',
        timestamp: '2025-10-17T10:00:00Z',
        reason: 'Test reason',
        confidence: 80,
      };

      templateIds.forEach((templateId) => {
        const enResult = engine.render(templateId, data, 'en');
        const faResult = engine.render(templateId, data, 'fa');

        expect(enResult.title).toBeTruthy();
        expect(enResult.body).toBeTruthy();
        expect(faResult.title).toBeTruthy();
        expect(faResult.body).toBeTruthy();

        // English should not contain Farsi characters
        expect(enResult.title).not.toMatch(/[\u0600-\u06FF]/);
        expect(enResult.body).not.toMatch(/[\u0600-\u06FF]/);

        // Farsi should contain Farsi characters
        expect(faResult.title).toMatch(/[\u0600-\u06FF]/);
        expect(faResult.body).toMatch(/[\u0600-\u06FF]/);
      });
    });
  });

  describe('Required Template Fields (Req 14.4)', () => {
    it('should include plate number in all templates', () => {
      const templateIds = engine.getTemplateIds();
      const data: TemplateData = {
        plateNumber: 'PLATE-001',
        stationName: 'Station',
        stationId: 'station-id',
        incidentId: 'incident-id',
        incidentLink: 'https://test.com',
        priority: 'HIGH',
        timestamp: '2025-10-17T10:00:00Z',
        reason: 'Test',
        confidence: 90,
      };

      templateIds.forEach((templateId) => {
        const enResult = engine.render(templateId, data, 'en');
        const faResult = engine.render(templateId, data, 'fa');

        expect(enResult.title.includes('PLATE-001') || enResult.body.includes('PLATE-001')).toBe(true);
        expect(faResult.title.includes('PLATE-001') || faResult.body.includes('PLATE-001')).toBe(true);
      });
    });

    it('should include station information in templates', () => {
      const data: TemplateData = {
        plateNumber: 'ABC-123',
        stationName: 'Central Station',
        stationId: 'central-id',
        incidentId: 'incident-id',
        incidentLink: 'https://test.com',
        priority: 'HIGH',
        timestamp: '2025-10-17T10:00:00Z',
      };

      const result = engine.render('alert_notification', data, 'en');

      expect(result.body).toContain('Central Station');
    });

    it('should include incident link in templates', () => {
      const data: TemplateData = {
        plateNumber: 'ABC-123',
        stationName: 'Station',
        stationId: 'station-id',
        incidentId: 'inc-123',
        incidentLink: 'https://fuelshield.com/incidents/inc-123',
        priority: 'HIGH',
        timestamp: '2025-10-17T10:00:00Z',
      };

      const result = engine.render('alert_notification', data, 'en');

      expect(result.body).toContain('https://fuelshield.com/incidents/inc-123');
    });
  });
});
