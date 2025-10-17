// Notification Service Entry Point
import express from 'express';
import { createServer } from 'http';
import { NotificationService } from './notification-service';
import { createNotificationRoutes } from './routes';

// Export for use by other services
export { NotificationService } from './notification-service';
export { NotificationRouter } from './notification-router';
export { TemplateEngine } from './templates/template-engine';
export { DeliveryTracker } from './delivery-tracker';
export type { 
  NotificationPayload, 
  NotificationResult, 
  NotificationDeliveryRecord,
  RecipientInfo,
  INotificationChannel 
} from './types';

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3004;

// Middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'healthy', service: 'notification-service' });
});

// Initialize service and routes
async function startServer() {
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    const notificationService = new NotificationService(redisUrl);

    // Mount routes
    const notificationRoutes = createNotificationRoutes(notificationService);
    app.use('/api/v1/notifications', notificationRoutes);

    // Expose service for other modules
    app.locals.notificationService = notificationService;

    server.listen(PORT, () => {
      console.log(`FuelShield Notification Service running on port ${PORT}`);
      console.log('Supported channels: Push (FCM/APNS), SMS (Twilio/SNS), Email (SendGrid/SES)');
      console.log('Priority routing: HIGH (Push+SMS+Email), MEDIUM (Push+Email), LOW (Push)');
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      console.log('SIGTERM received, shutting down gracefully');
      await notificationService.close();
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
