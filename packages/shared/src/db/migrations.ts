import { DatabaseClient } from './client';
import * as fs from 'fs';

export interface Migration {
  version: number;
  name: string;
  up: string;
  down?: string;
}

export class MigrationRunner {
  constructor(private db: DatabaseClient) {}

  /**
   * Initialize migrations table
   */
  private async initMigrationsTable(): Promise<void> {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        applied_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
  }

  /**
   * Get applied migrations
   */
  private async getAppliedMigrations(): Promise<number[]> {
    const result = await this.db.query<{ version: number }>(
      'SELECT version FROM schema_migrations ORDER BY version'
    );
    return result.rows.map((row) => row.version);
  }

  /**
   * Apply a migration
   */
  private async applyMigration(migration: Migration): Promise<void> {
    await this.db.transaction(async (client) => {
      // Execute migration SQL
      await client.query(migration.up);

      // Record migration
      await client.query(
        'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
        [migration.version, migration.name]
      );

      console.log(`Applied migration ${migration.version}: ${migration.name}`);
    });
  }

  /**
   * Rollback a migration
   */
  private async rollbackMigration(migration: Migration): Promise<void> {
    if (!migration.down) {
      throw new Error(`Migration ${migration.version} has no rollback script`);
    }

    await this.db.transaction(async (client) => {
      // Execute rollback SQL
      await client.query(migration.down);

      // Remove migration record
      await client.query('DELETE FROM schema_migrations WHERE version = $1', [
        migration.version,
      ]);

      console.log(`Rolled back migration ${migration.version}: ${migration.name}`);
    });
  }

  /**
   * Run pending migrations
   */
  async migrate(migrations: Migration[]): Promise<void> {
    await this.initMigrationsTable();
    const applied = await this.getAppliedMigrations();

    const pending = migrations
      .filter((m) => !applied.includes(m.version))
      .sort((a, b) => a.version - b.version);

    if (pending.length === 0) {
      console.log('No pending migrations');
      return;
    }

    console.log(`Running ${pending.length} pending migrations...`);

    for (const migration of pending) {
      await this.applyMigration(migration);
    }

    console.log('All migrations completed successfully');
  }

  /**
   * Rollback the last N migrations
   */
  async rollback(migrations: Migration[], count: number = 1): Promise<void> {
    const applied = await this.getAppliedMigrations();

    const toRollback = migrations
      .filter((m) => applied.includes(m.version))
      .sort((a, b) => b.version - a.version)
      .slice(0, count);

    if (toRollback.length === 0) {
      console.log('No migrations to rollback');
      return;
    }

    console.log(`Rolling back ${toRollback.length} migrations...`);

    for (const migration of toRollback) {
      await this.rollbackMigration(migration);
    }

    console.log('Rollback completed successfully');
  }

  /**
   * Get migration status
   */
  async status(migrations: Migration[]): Promise<void> {
    await this.initMigrationsTable();
    const applied = await this.getAppliedMigrations();

    console.log('\nMigration Status:');
    console.log('=================\n');

    for (const migration of migrations.sort((a, b) => a.version - b.version)) {
      const status = applied.includes(migration.version) ? '✓ Applied' : '✗ Pending';
      console.log(`${status} - ${migration.version}: ${migration.name}`);
    }

    console.log('');
  }
}

/**
 * Load migration from SQL file
 */
export function loadMigrationFromFile(
  version: number,
  name: string,
  upFile: string,
  downFile?: string
): Migration {
  return {
    version,
    name,
    up: fs.readFileSync(upFile, 'utf-8'),
    down: downFile ? fs.readFileSync(downFile, 'utf-8') : undefined,
  };
}

/**
 * Run data retention cleanup
 */
export async function runDataRetentionCleanup(db: DatabaseClient): Promise<void> {
  console.log('Running data retention cleanup...');
  
  await db.query('SELECT cleanup_expired_incidents()');
  console.log('Incident cleanup completed');
  
  await db.query('SELECT expire_blacklist_entries()');
  console.log('Blacklist expiry check completed');
}
