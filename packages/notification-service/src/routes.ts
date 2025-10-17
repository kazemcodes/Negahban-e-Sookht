// Notification Service API Routes
import { Router, Request, Response } from 'express';
import { NotificationService } from './notification-service';
import { AlertPriority, Language } from '@fuelshield/shared';

export function createNotificationRoutes(service: NotificationService): Router {
  const router = Router();

  /**
   * POST /api/v1/notifications/send
   * Send a notification using a template
   */
  router.post('/send', async (req: Request, res: Response) => {
    try {
      const {
        recipientId,
        templateId,
        templateData,
        priority,
        language = 'en',
      } = req.body;

      if (!recipientId || !templateId || !templateData || !priority) {
        return res.status(400).json({
          error: 'Missing required fields: recipientId, templateId, templateData, priority',
        });
      }

      const record = await service.sendNotification(
        recipientId,
        templateId,
        templateData,
        priority as AlertPriority,
        language as Language
      );

      return res.status(200).json({
        success: true,
        deliveryId: record.id,
        status: record.status,
        results: record.results,
      });
    } catch (error: any) {
      console.error('Error sending notification:', error);
      return res.status(500).json({
        error: 'Failed to send notification',
        message: error.message,
      });
    }
  });

  /**
   * POST /api/v1/notifications/alert
   * Send an alert notification (convenience endpoint)
   */
  router.post('/alert', async (req: Request, res: Response) => {
    try {
      const {
        recipientId,
        plateNumber,
        stationName,
        stationId,
        incidentId,
        incidentLink,
        priority,
        language = 'en',
        additionalData,
      } = req.body;

      if (!recipientId || !plateNumber || !stationName || !stationId || !incidentId || !incidentLink || !priority) {
        return res.status(400).json({
          error: 'Missing required fields',
        });
      }

      const record = await service.sendAlert(
        recipientId,
        plateNumber,
        stationName,
        stationId,
        incidentId,
        incidentLink,
        priority as AlertPriority,
        language as Language,
        additionalData
      );

      return res.status(200).json({
        success: true,
        deliveryId: record.id,
        status: record.status,
        results: record.results,
      });
    } catch (error: any) {
      console.error('Error sending alert:', error);
      return res.status(500).json({
        error: 'Failed to send alert',
        message: error.message,
      });
    }
  });

  /**
   * POST /api/v1/notifications/blacklist-match
   * Send blacklist match alert
   */
  router.post('/blacklist-match', async (req: Request, res: Response) => {
    try {
      const {
        recipientId,
        plateNumber,
        stationName,
        stationId,
        incidentId,
        incidentLink,
        reason,
        language = 'en',
      } = req.body;

      if (!recipientId || !plateNumber || !stationName || !stationId || !incidentId || !incidentLink || !reason) {
        return res.status(400).json({
          error: 'Missing required fields',
        });
      }

      const record = await service.sendBlacklistMatchAlert(
        recipientId,
        plateNumber,
        stationName,
        stationId,
        incidentId,
        incidentLink,
        reason,
        language as Language
      );

      return res.status(200).json({
        success: true,
        deliveryId: record.id,
        status: record.status,
        results: record.results,
      });
    } catch (error: any) {
      console.error('Error sending blacklist match alert:', error);
      return res.status(500).json({
        error: 'Failed to send blacklist match alert',
        message: error.message,
      });
    }
  });

  /**
   * POST /api/v1/notifications/suspicious-behavior
   * Send suspicious behavior alert
   */
  router.post('/suspicious-behavior', async (req: Request, res: Response) => {
    try {
      const {
        recipientId,
        plateNumber,
        stationName,
        stationId,
        incidentId,
        incidentLink,
        language = 'en',
      } = req.body;

      if (!recipientId || !plateNumber || !stationName || !stationId || !incidentId || !incidentLink) {
        return res.status(400).json({
          error: 'Missing required fields',
        });
      }

      const record = await service.sendSuspiciousBehaviorAlert(
        recipientId,
        plateNumber,
        stationName,
        stationId,
        incidentId,
        incidentLink,
        language as Language
      );

      return res.status(200).json({
        success: true,
        deliveryId: record.id,
        status: record.status,
        results: record.results,
      });
    } catch (error: any) {
      console.error('Error sending suspicious behavior alert:', error);
      return res.status(500).json({
        error: 'Failed to send suspicious behavior alert',
        message: error.message,
      });
    }
  });

  /**
   * GET /api/v1/notifications/delivery/:id
   * Get delivery record by ID
   */
  router.get('/delivery/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const record = await service.getDeliveryRecord(id);

      if (!record) {
        return res.status(404).json({
          error: 'Delivery record not found',
        });
      }

      return res.status(200).json(record);
    } catch (error: any) {
      console.error('Error getting delivery record:', error);
      return res.status(500).json({
        error: 'Failed to get delivery record',
        message: error.message,
      });
    }
  });

  /**
   * GET /api/v1/notifications/recipient/:recipientId
   * Get delivery records for a recipient
   */
  router.get('/recipient/:recipientId', async (req: Request, res: Response) => {
    try {
      const { recipientId } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;

      const records = await service.getRecipientDeliveries(recipientId, limit);

      return res.status(200).json({
        recipientId,
        count: records.length,
        records,
      });
    } catch (error: any) {
      console.error('Error getting recipient deliveries:', error);
      return res.status(500).json({
        error: 'Failed to get recipient deliveries',
        message: error.message,
      });
    }
  });

  /**
   * GET /api/v1/notifications/statistics
   * Get delivery statistics
   */
  router.get('/statistics', async (_req: Request, res: Response) => {
    try {
      const stats = await service.getStatistics();
      return res.status(200).json(stats);
    } catch (error: any) {
      console.error('Error getting statistics:', error);
      return res.status(500).json({
        error: 'Failed to get statistics',
        message: error.message,
      });
    }
  });

  /**
   * GET /api/v1/notifications/templates
   * Get available templates
   */
  router.get('/templates', async (_req: Request, res: Response) => {
    try {
      const templates = service.getAvailableTemplates();
      return res.status(200).json({
        templates,
      });
    } catch (error: any) {
      console.error('Error getting templates:', error);
      return res.status(500).json({
        error: 'Failed to get templates',
        message: error.message,
      });
    }
  });

  return router;
}
