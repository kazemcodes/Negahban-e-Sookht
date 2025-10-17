// Priority-based Routing Tests (Req 14.1, 14.2, 14.3)
import { NotificationRouter } from '../notification-router';
import { NotificationPayload, RecipientInfo } from '../types';

describe('Priority-based Routing', () => {
  let router: NotificationRouter;
  let mockRecipient: RecipientInfo;

  beforeEach(() => {
    router = new NotificationRouter();
    mockRecipient = {
      id: 'test-user-1',
      email: 'test@example.com',
      phone: '+1234567890',
      pushToken: 'test-push-token',
      language: 'en',
    };
  });

  describe('HIGH Priority Routing (Req 14.1)', () => {
    it('should route HIGH priority alerts to PUSH + SMS + EMAIL', async () => {
      const payload: NotificationPayload = {
        recipientId: mockRecipient.id,
        priority: 'HIGH',
        templateId: 'alert_notification',
        data: {
          title: 'High Priority Alert',
          body: 'Blacklisted vehicle detected',
          plateNumber: 'ABC123',
          stationName: 'Test Station',
          incidentId: 'inc-001',
        },
        language: 'en',
      };

      const results = await router.route(payload, mockRecipient);

      // Verify all three channels were used
      expect(results).toHaveLength(3);
      
      const channels = results.map(r => r.channel).sort();
      expect(channels).toEqual(['EMAIL', 'PUSH', 'SMS']);

      // Verify all succeeded (in simulation mode)
      results.forEach(result => {
        expect(result.success).toBe(true);
        expect(result.recipientId).toBe(mockRecipient.id);
        expect(result.messageId).toBeDefined();
      });
    });

    it('should validate HIGH priority routing correctly', async () => {
      const payload: NotificationPayload = {
        recipientId: mockRecipient.id,
        priority: 'HIGH',
        templateId: 'alert_notification',
        data: { title: 'Test', body: 'Test' },
        language: 'en',
      };

      const results = await router.route(payload, mockRecipient);
      const validation = router.validatePriorityRouting('HIGH', results);

      expect(validation.valid).toBe(true);
      expect(validation.expectedChannels).toEqual(['PUSH', 'SMS', 'EMAIL']);
      expect(validation.missingChannels).toHaveLength(0);
    });
  });

  describe('MEDIUM Priority Routing (Req 14.2)', () => {
    it('should route MEDIUM priority alerts to PUSH + EMAIL only', async () => {
      const payload: NotificationPayload = {
        recipientId: mockRecipient.id,
        priority: 'MEDIUM',
        templateId: 'suspicious_behavior',
        data: {
          title: 'Medium Priority Alert',
          body: 'Suspicious behavior detected',
          plateNumber: 'XYZ789',
          stationName: 'Test Station',
          incidentId: 'inc-002',
        },
        language: 'en',
      };

      const results = await router.route(payload, mockRecipient);

      // Verify only PUSH and EMAIL channels were used
      expect(results).toHaveLength(2);
      
      const channels = results.map(r => r.channel).sort();
      expect(channels).toEqual(['EMAIL', 'PUSH']);

      // Verify SMS was NOT used
      const smsResult = results.find(r => r.channel === 'SMS');
      expect(smsResult).toBeUndefined();
    });

    it('should validate MEDIUM priority routing correctly', async () => {
      const payload: NotificationPayload = {
        recipientId: mockRecipient.id,
        priority: 'MEDIUM',
        templateId: 'alert_notification',
        data: { title: 'Test', body: 'Test' },
        language: 'en',
      };

      const results = await router.route(payload, mockRecipient);
      const validation = router.validatePriorityRouting('MEDIUM', results);

      expect(validation.valid).toBe(true);
      expect(validation.expectedChannels).toEqual(['PUSH', 'EMAIL']);
      expect(validation.missingChannels).toHaveLength(0);
    });
  });

  describe('LOW Priority Routing (Req 14.2)', () => {
    it('should route LOW priority alerts to PUSH only', async () => {
      const payload: NotificationPayload = {
        recipientId: mockRecipient.id,
        priority: 'LOW',
        templateId: 'verification_queue',
        data: {
          title: 'Low Priority Alert',
          body: 'Verification needed',
          incidentId: 'inc-003',
        },
        language: 'en',
      };

      const results = await router.route(payload, mockRecipient);

      // Verify only PUSH channel was used
      expect(results).toHaveLength(1);
      expect(results[0].channel).toBe('PUSH');

      // Verify SMS and EMAIL were NOT used
      const smsResult = results.find(r => r.channel === 'SMS');
      const emailResult = results.find(r => r.channel === 'EMAIL');
      expect(smsResult).toBeUndefined();
      expect(emailResult).toBeUndefined();
    });

    it('should validate LOW priority routing correctly', async () => {
      const payload: NotificationPayload = {
        recipientId: mockRecipient.id,
        priority: 'LOW',
        templateId: 'alert_notification',
        data: { title: 'Test', body: 'Test' },
        language: 'en',
      };

      const results = await router.route(payload, mockRecipient);
      const validation = router.validatePriorityRouting('LOW', results);

      expect(validation.valid).toBe(true);
      expect(validation.expectedChannels).toEqual(['PUSH']);
      expect(validation.missingChannels).toHaveLength(0);
    });
  });

  describe('SMS Delivery Time (Req 14.3)', () => {
    it('should deliver SMS within 10 seconds for HIGH priority', async () => {
      const startTime = Date.now();
      
      const payload: NotificationPayload = {
        recipientId: mockRecipient.id,
        priority: 'HIGH',
        templateId: 'alert_notification',
        data: {
          title: 'Urgent Alert',
          body: 'Immediate action required',
          plateNumber: 'TEST123',
          stationName: 'Test Station',
          incidentId: 'inc-004',
        },
        language: 'en',
      };

      const results = await router.route(payload, mockRecipient);
      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;

      // Find SMS result
      const smsResult = results.find(r => r.channel === 'SMS');
      expect(smsResult).toBeDefined();
      expect(smsResult!.success).toBe(true);

      // Verify delivery time is within 10 seconds
      expect(duration).toBeLessThan(10);
      
      // Use the router's validation method
      const isWithinTime = router.validateSMSDeliveryTime(results);
      expect(isWithinTime).toBe(true);
    });
  });

  describe('Routing Rules', () => {
    it('should return correct routing rules for all priorities', () => {
      const rules = router.getRoutingRules();

      expect(rules.get('HIGH')).toEqual(['PUSH', 'SMS', 'EMAIL']);
      expect(rules.get('MEDIUM')).toEqual(['PUSH', 'EMAIL']);
      expect(rules.get('LOW')).toEqual(['PUSH']);
    });
  });

  describe('Error Handling', () => {
    it('should handle missing recipient contact info gracefully', async () => {
      const incompleteRecipient: RecipientInfo = {
        id: 'test-user-2',
        language: 'en',
        // Missing email, phone, pushToken
      };

      const payload: NotificationPayload = {
        recipientId: incompleteRecipient.id,
        priority: 'HIGH',
        templateId: 'alert_notification',
        data: { title: 'Test', body: 'Test' },
        language: 'en',
      };

      const results = await router.route(payload, incompleteRecipient);

      // Should still attempt all channels but some will fail
      expect(results).toHaveLength(3);
      
      // Check that failures are properly reported
      const failedResults = results.filter(r => !r.success);
      expect(failedResults.length).toBeGreaterThan(0);
      
      failedResults.forEach(result => {
        expect(result.error).toBeDefined();
      });
    });
  });
});
