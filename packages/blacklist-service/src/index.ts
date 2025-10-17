// Blacklist Service Entry Point
import express from 'express';
import { createServer } from 'http';
import { createDatabaseClient, createRedisClient, PubSubManager } from '@fuelshield/shared';
import { BlacklistRepository } from './repository';
import { AuditLogger } from './audit';
import { PlateMatcher } from './plate-matcher';
import { BlacklistBroadcaster } from './broadcaster';
import { BlacklistWebSocketHandler } from './websocket-handler';
import { createBlacklistRoutes } from './routes';
import { createBulkRoutes } from './bulk-routes';
import { createSearchRoutes } from './search-routes';
import { createSyncRoutes } from './sync-routes';

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'healthy', service: 'blacklist-service' });
});

// Initialize database connection and routes
async function startServer() {
  try {
    const dbClient = createDatabaseClient();

    // Test database connection
    await dbClient.query('SELECT NOW()');
    console.log('Database connection established');

    // Initialize Redis for pub/sub
    const redisClient = createRedisClient();
    await redisClient.ping();
    console.log('Redis connection established');

    const pubsub = new PubSubManager(redisClient);
    const broadcaster = new BlacklistBroadcaster(pubsub);

    const repository = new BlacklistRepository(dbClient);
    const auditLogger = new AuditLogger(dbClient);
    const plateMatcher = new PlateMatcher();

    // Mount routes with broadcaster
    const blacklistRoutes = createBlacklistRoutes(repository, auditLogger, broadcaster);
    const bulkRoutes = createBulkRoutes(repository, auditLogger, broadcaster);
    const searchRoutes = createSearchRoutes(repository, plateMatcher);
    const syncRoutes = createSyncRoutes(repository, broadcaster);
    
    app.use('/api/v1/blacklist', blacklistRoutes);
    app.use('/api/v1/blacklist', bulkRoutes);
    app.use('/api/v1/blacklist', searchRoutes);
    app.use('/api/v1/blacklist', syncRoutes);

    // Initialize WebSocket handler for real-time updates
    new BlacklistWebSocketHandler(server, pubsub);
    console.log('WebSocket handler initialized at /ws/blacklist');

    server.listen(PORT, () => {
      console.log(`FuelShield Blacklist Service running on port ${PORT}`);
      console.log(`WebSocket endpoint available at ws://localhost:${PORT}/ws/blacklist`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
