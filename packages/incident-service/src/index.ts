// Incident Service Entry Point
import express from 'express';
import { createServer } from 'http';
import { createDatabaseClient } from '@fuelshield/shared';
import { IncidentRepository } from './repository';
import { IncidentActionRepository } from './action-repository';
import { CorrectionsRepository } from './corrections-repository';
import { SuspicionCalculator } from './suspicion-calculator';
import { createIncidentRoutes } from './routes';
import { createManualIncidentRoutes } from './manual-routes';

// Export for use by other services
export { SuspicionCalculator } from './suspicion-calculator';
export type { SuspicionWeights, SuspicionCalculationResult } from './suspicion-calculator';
export { IncidentRepository } from './repository';
export { IncidentActionRepository } from './action-repository';
export { CorrectionsRepository } from './corrections-repository';
export type { Correction, CreateCorrectionRequest } from './corrections-repository';

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3003;

// Middleware
app.use(express.json({ limit: '10mb' })); // Increased limit for image uploads

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'healthy', service: 'incident-service' });
});

// Initialize database connection and routes
async function startServer() {
  try {
    const dbClient = createDatabaseClient();

    // Test database connection
    await dbClient.query('SELECT NOW()');
    console.log('Database connection established');

    const repository = new IncidentRepository(dbClient);
    const actionRepository = new IncidentActionRepository(dbClient);
    const correctionsRepository = new CorrectionsRepository(dbClient);
    const suspicionCalculator = new SuspicionCalculator(repository);

    // Mount routes
    const incidentRoutes = createIncidentRoutes(
      repository,
      actionRepository,
      correctionsRepository,
      suspicionCalculator
    );
    const manualRoutes = createManualIncidentRoutes(
      repository,
      actionRepository,
      process.env.BLACKLIST_SERVICE_URL
    );

    app.use('/api/v1/incidents', incidentRoutes);
    app.use('/api/v1/incidents/manual', manualRoutes);

    // Expose suspicion calculator for other services
    app.locals.suspicionCalculator = suspicionCalculator;

    server.listen(PORT, () => {
      console.log(`FuelShield Incident Service running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
