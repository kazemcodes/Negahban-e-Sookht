// Analytics Service - Main entry point
import express, { Express } from 'express';
import { createAnalyticsRoutes } from './routes';
import { getDatabase, DatabaseClient } from '@fuelshield/shared';

const app: Express = express();
const PORT = process.env.PORT || 3004;

// Middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'healthy', service: 'analytics-service' });
});

// Initialize database and routes
let db: DatabaseClient;

async function initializeService() {
  try {
    // Initialize database connection
    db = getDatabase();
    console.log('Database connection established');

    // Register routes
    app.use('/api/v1/analytics', createAnalyticsRoutes(db));

    // Start server
    app.listen(PORT, () => {
      console.log(`Analytics Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to initialize Analytics Service:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  if (db) {
    await db.close();
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  if (db) {
    await db.close();
  }
  process.exit(0);
});

// Start the service
initializeService();

export { app };
