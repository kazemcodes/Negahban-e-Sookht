#!/usr/bin/env node

import { createDatabaseClient } from './client';
import { MigrationRunner, loadMigrationFromFile, runDataRetentionCleanup } from './migrations';
import * as path from 'path';

const migrations = [
  loadMigrationFromFile(
    1,
    'initial-schema',
    path.join(__dirname, 'schema.sql')
  ),
];

async function main() {
  const command = process.argv[2];
  const db = createDatabaseClient();

  try {
    const runner = new MigrationRunner(db);

    switch (command) {
      case 'migrate':
        await runner.migrate(migrations);
        break;

      case 'rollback':
        const count = parseInt(process.argv[3] || '1', 10);
        await runner.rollback(migrations, count);
        break;

      case 'status':
        await runner.status(migrations);
        break;

      case 'cleanup':
        await runDataRetentionCleanup(db);
        break;

      case 'health':
        const healthy = await db.healthCheck();
        console.log(`Database health: ${healthy ? 'OK' : 'FAILED'}`);
        process.exit(healthy ? 0 : 1);
        break;

      default:
        console.log(`
FuelShield Database CLI

Usage:
  npm run db:migrate          Run pending migrations
  npm run db:rollback [n]     Rollback last n migrations (default: 1)
  npm run db:status           Show migration status
  npm run db:cleanup          Run data retention cleanup
  npm run db:health           Check database health

Environment Variables:
  DATABASE_URL                PostgreSQL connection string
  DB_POOL_MAX                 Maximum pool size (default: 20)
  DB_IDLE_TIMEOUT            Idle timeout in ms (default: 30000)
  DB_CONNECTION_TIMEOUT      Connection timeout in ms (default: 10000)
        `);
        process.exit(command ? 1 : 0);
    }
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await db.close();
  }
}

main();
