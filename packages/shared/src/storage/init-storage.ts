#!/usr/bin/env node

import { createStorageClient } from './s3-client';

/**
 * Initialize storage buckets and configuration
 */
async function main() {
  console.log('Initializing FuelShield storage...');

  const vehicleImageRetentionDays = parseInt(
    process.env.VEHICLE_IMAGE_RETENTION_DAYS || '30',
    10
  );
  const plateImageRetentionDays = parseInt(
    process.env.PLATE_IMAGE_RETENTION_DAYS || '30',
    10
  );

  try {
    const storage = createStorageClient();

    // Create bucket
    console.log('Creating bucket...');
    await storage.createBucket();

    // Configure encryption
    console.log('Configuring encryption (AES-256)...');
    await storage.configureBucketEncryption();

    // Configure lifecycle policies
    console.log('Configuring lifecycle policies...');
    await storage.configureLifecyclePolicy(
      vehicleImageRetentionDays,
      plateImageRetentionDays
    );

    console.log('\n✓ Storage initialization completed successfully');
    console.log(`  - Vehicle images retention: ${vehicleImageRetentionDays} days`);
    console.log(`  - Plate images retention: ${plateImageRetentionDays} days`);
    console.log(`  - Encryption: AES-256 enabled`);
  } catch (error) {
    console.error('\n✗ Storage initialization failed:', error);
    process.exit(1);
  }
}

main();
