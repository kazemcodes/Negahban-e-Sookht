import { describe, it, expect, beforeAll } from 'vitest';
import {
  S3StorageClient,
  createStorageClient,
  getStorage,
  initializeStorage,
} from '../storage/s3-client';
import {
  compressImage,
  base64ToBuffer,
  bufferToBase64,
  isValidImage,
  estimateCompressedSize,
} from '../storage/image-processor';

describe('S3 Storage Client', () => {
  let storage: S3StorageClient;
  const testBucket = process.env.S3_BUCKET_NAME || 'fuelshield-test';

  beforeAll(() => {
    // Set up test environment variables if not already set
    if (!process.env.S3_ENDPOINT) {
      process.env.S3_ENDPOINT = 'http://localhost:9000';
      process.env.S3_ACCESS_KEY_ID = 'fuelshield';
      process.env.S3_SECRET_ACCESS_KEY = 'fuelshield_dev';
      process.env.S3_BUCKET_NAME = testBucket;
      process.env.S3_FORCE_PATH_STYLE = 'true';
    }

    storage = createStorageClient(testBucket);
  });

  describe('Client Creation', () => {
    it('should create storage client with config', () => {
      expect(storage).toBeDefined();
      expect(storage).toBeInstanceOf(S3StorageClient);
    });

    it('should create storage client from environment', () => {
      const client = createStorageClient();
      expect(client).toBeDefined();
    });

    it('should get singleton storage instance', () => {
      const instance1 = getStorage(testBucket);
      const instance2 = getStorage(testBucket);
      expect(instance1).toBe(instance2);
    });
  });

  describe('Key Generation', () => {
    it('should generate vehicle image key', () => {
      const stationId = 'station-001';
      const incidentId = 'incident-123';
      const timestamp = new Date('2024-01-15T10:30:00Z');

      const key = S3StorageClient.generateVehicleImageKey(
        stationId,
        incidentId,
        timestamp
      );

      expect(key).toBe('vehicle-images/station-001/2024-01-15/incident-123.jpg');
    });

    it('should generate plate image key', () => {
      const stationId = 'station-001';
      const incidentId = 'incident-123';
      const timestamp = new Date('2024-01-15T10:30:00Z');

      const key = S3StorageClient.generatePlateImageKey(
        stationId,
        incidentId,
        timestamp
      );

      expect(key).toBe('plate-images/station-001/2024-01-15/incident-123.jpg');
    });

    it('should generate evidence image key', () => {
      const blacklistId = 'blacklist-456';
      const imageIndex = 0;
      const timestamp = new Date('2024-01-15T10:30:00Z');

      const key = S3StorageClient.generateEvidenceImageKey(
        blacklistId,
        imageIndex,
        timestamp
      );

      expect(key).toBe('evidence-images/2024-01-15/blacklist-456-0.jpg');
    });
  });

  describe('Image Processing', () => {
    it('should convert base64 to buffer', () => {
      const base64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const buffer = base64ToBuffer(base64);
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    it('should convert buffer to base64', () => {
      const buffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
      const base64 = bufferToBase64(buffer);
      expect(base64).toContain('data:image/jpeg;base64,');
    });

    it('should validate JPEG image', () => {
      const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
      expect(isValidImage(jpegBuffer)).toBe(true);
    });

    it('should validate PNG image', () => {
      const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
      expect(isValidImage(pngBuffer)).toBe(true);
    });

    it('should reject invalid image', () => {
      const invalidBuffer = Buffer.from([0x00, 0x00, 0x00, 0x00]);
      expect(isValidImage(invalidBuffer)).toBe(false);
    });

    it('should estimate compressed size', () => {
      const originalSize = 1000000; // 1MB
      const quality = 85;
      const estimated = estimateCompressedSize(originalSize, quality);
      
      expect(estimated).toBeLessThan(originalSize);
      expect(estimated).toBeGreaterThan(0);
      // Quality 85 should achieve roughly 55% of original size
      expect(estimated).toBeGreaterThan(originalSize * 0.4);
      expect(estimated).toBeLessThan(originalSize * 0.7);
    });

    it('should compress image (placeholder)', async () => {
      const buffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
      const compressed = await compressImage(buffer, { quality: 85 });
      expect(compressed).toBeInstanceOf(Buffer);
    });
  });

  describe('Storage Configuration', () => {
    it('should have encryption configuration method', () => {
      expect(storage.configureBucketEncryption).toBeDefined();
      expect(typeof storage.configureBucketEncryption).toBe('function');
    });

    it('should have lifecycle policy configuration method', () => {
      expect(storage.configureLifecyclePolicy).toBeDefined();
      expect(typeof storage.configureLifecyclePolicy).toBe('function');
    });

    it('should have bucket creation method', () => {
      expect(storage.createBucket).toBeDefined();
      expect(typeof storage.createBucket).toBe('function');
    });
  });

  describe('Storage Operations', () => {
    it('should have upload method', () => {
      expect(storage.upload).toBeDefined();
      expect(typeof storage.upload).toBe('function');
    });

    it('should have uploadImage method', () => {
      expect(storage.uploadImage).toBeDefined();
      expect(typeof storage.uploadImage).toBe('function');
    });

    it('should have download method', () => {
      expect(storage.download).toBeDefined();
      expect(typeof storage.download).toBe('function');
    });

    it('should have delete method', () => {
      expect(storage.delete).toBeDefined();
      expect(typeof storage.delete).toBe('function');
    });

    it('should have deleteMultiple method', () => {
      expect(storage.deleteMultiple).toBeDefined();
      expect(typeof storage.deleteMultiple).toBe('function');
    });

    it('should have exists method', () => {
      expect(storage.exists).toBeDefined();
      expect(typeof storage.exists).toBe('function');
    });

    it('should have list method', () => {
      expect(storage.list).toBeDefined();
      expect(typeof storage.list).toBe('function');
    });

    it('should have getPresignedUrl method', () => {
      expect(storage.getPresignedUrl).toBeDefined();
      expect(typeof storage.getPresignedUrl).toBe('function');
    });

    it('should generate object URL', () => {
      const key = 'test/image.jpg';
      const url = storage.getObjectUrl(key);
      expect(url).toContain(testBucket);
      expect(url).toContain(key);
    });
  });

  describe('Initialization', () => {
    it('should have initializeStorage function', () => {
      expect(initializeStorage).toBeDefined();
      expect(typeof initializeStorage).toBe('function');
    });
  });
});
