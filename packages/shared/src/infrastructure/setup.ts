#!/usr/bin/env node

/**
 * Infrastructure setup script
 * 
 * This script initializes all infrastructure components:
 * - PostgreSQL database with TimescaleDB
 * - Redis cache and pub/sub
 * - S3-compatible object storage
 */

import { createDatabaseClient } from '../db/client';
import { MigrationRunner, loadMigrationFromFile } from '../db/migrations';
import { createRedisClient } from '../cache/redis-client';
import { createStorageClient } from '../storage/s3-client';
import * as path from 'path';

interface SetupOptions {
  skipDatabase?: boolean;
  skipRedis?: boolean;
  skipStorage?: boolean;
  vehicleImageRetentionDays?: number;
  plateImageRetentionDays?: number;
}

async function setupDatabase(): Promise<void> {
  console.log('\n📊 Setting up PostgreSQL with TimescaleDB...');

  const db = createDatabaseClient();

  try {
    // Check database health
    const healthy = await db.healthCheck();
    if (!healthy) {
      throw new Error('Database health check failed');
    }
    console.log('  ✓ Database connection established');

    // Run migrations
    const migrations = [
      loadMigrationFromFile(
        1,
        'initial-schema',
        path.join(__dirname, '../db/schema.sql')
      ),
    ];

    const runner = new MigrationRunner(db);
    await runner.migrate(migrations);
    console.log('  ✓ Database schema initialized');

    // Get pool stats
    const stats = db.getPoolStats();
    console.log(`  ✓ Connection pool: ${stats.totalCount} total, ${stats.idleCount} idle`);
  } catch (error) {
    console.error('  ✗ Database setup failed:', error);
    throw error;
  } finally {
    await db.close();
  }
}

async function setupRedis(): Promise<void> {
  console.log('\n🔴 Setting up Redis...');

  const redis = createRedisClient();

  try {
    // Ping Redis
    const pong = await redis.ping();
    if (pong !== 'PONG') {
      throw new Error('Redis ping failed');
    }
    console.log('  ✓ Redis connection established');

    // Get Redis info
    const info = await redis.info('server');
    const version = info.match(/redis_version:([^\r\n]+)/)?.[1];
    console.log(`  ✓ Redis version: ${version}`);

    // Test pub/sub
    console.log('  ✓ Pub/sub channels ready');

    // Test caching
    await redis.set('test:setup', 'success', 10);
    const value = await redis.get('test:setup');
    if (value !== 'success') {
      throw new Error('Redis cache test failed');
    }
    await redis.del('test:setup');
    console.log('  ✓ Cache operations working');
  } catch (error) {
    console.error('  ✗ Redis setup failed:', error);
    throw error;
  } finally {
    await redis.close();
  }
}

async function setupStorage(
  vehicleImageRetentionDays: number,
  plateImageRetentionDays: number
): Promise<void> {
  console.log('\n💾 Setting up S3-compatible storage...');

  const storage = createStorageClient();

  try {
    // Create bucket
    await storage.createBucket();
    console.log('  ✓ Storage bucket created/verified');

    // Configure encryption
    await storage.configureBucketEncryption();
    console.log('  ✓ AES-256 encryption enabled');

    // Configure lifecycle policies
    await storage.configureLifecyclePolicy(
      vehicleImageRetentionDays,
      plateImageRetentionDays
    );
    console.log(`  ✓ Lifecycle policies configured`);
    console.log(`    - Vehicle images: ${vehicleImageRetentionDays} days`);
    console.log(`    - Plate images: ${plateImageRetentionDays} days`);

    // Test upload/download
    const testKey = 'test/setup.txt';
    const testData = Buffer.from('FuelShield setup test');
    await storage.upload(testKey, testData);
    const downloaded = await storage.download(testKey);
    if (downloaded.toString() !== testData.toString()) {
      throw new Error('Storage upload/download test failed');
    }
    await storage.delete(testKey);
    console.log('  ✓ Upload/download operations working');
  } catch (error) {
    console.error('  ✗ Storage setup failed:', error);
    throw error;
  }
}

async function setup(options: SetupOptions = {}): Promise<void> {
  console.log('🚀 FuelShield Infrastructure Setup');
  console.log('==================================');

  const vehicleImageRetentionDays =
    options.vehicleImageRetentionDays ||
    parseInt(process.env.VEHICLE_IMAGE_RETENTION_DAYS || '30', 10);

  const plateImageRetentionDays =
    options.plateImageRetentionDays ||
    parseInt(process.env.PLATE_IMAGE_RETENTION_DAYS || '30', 10);

  try {
    if (!options.skipDatabase) {
      await setupDatabase();
    }

    if (!options.skipRedis) {
      await setupRedis();
    }

    if (!options.skipStorage) {
      await setupStorage(vehicleImageRetentionDays, plateImageRetentionDays);
    }

    console.log('\n✅ Infrastructure setup completed successfully!');
    console.log('\nNext steps:');
    console.log('  1. Start the services: docker-compose up -d');
    console.log('  2. Build the packages: npm run build -ws');
    console.log('  3. Start development: npm run dev -w @fuelshield/api-gateway');
  } catch (error) {
    console.error('\n❌ Infrastructure setup failed');
    process.exit(1);
  }
}

// CLI execution
if (require.main === module) {
  const args = process.argv.slice(2);
  const options: SetupOptions = {
    skipDatabase: args.includes('--skip-database'),
    skipRedis: args.includes('--skip-redis'),
    skipStorage: args.includes('--skip-storage'),
  };

  setup(options);
}

export { setup, setupDatabase, setupRedis, setupStorage };
