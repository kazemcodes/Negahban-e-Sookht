import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  CreateBucketCommand,
  PutBucketLifecycleConfigurationCommand,
  PutBucketEncryptionCommand,
  S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';

export interface StorageConfig {
  endpoint?: string;
  region?: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  forcePathStyle?: boolean;
}

export interface UploadOptions {
  contentType?: string;
  metadata?: Record<string, string>;
  compress?: boolean;
  quality?: number; // JPEG quality (1-100)
}

export interface PresignedUrlOptions {
  expiresIn?: number; // Seconds
}

export class S3StorageClient {
  private client: S3Client;
  private bucketName: string;

  constructor(config: StorageConfig) {
    const s3Config: S3ClientConfig = {
      region: config.region || 'us-east-1',
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: config.forcePathStyle ?? true,
    };

    if (config.endpoint) {
      s3Config.endpoint = config.endpoint;
    }

    this.client = new S3Client(s3Config);
    this.bucketName = config.bucketName;
  }

  /**
   * Create bucket if it doesn't exist
   */
  async createBucket(): Promise<void> {
    try {
      await this.client.send(
        new CreateBucketCommand({
          Bucket: this.bucketName,
        })
      );
      console.log(`Bucket ${this.bucketName} created`);
    } catch (error: any) {
      if (error.name === 'BucketAlreadyOwnedByYou' || error.name === 'BucketAlreadyExists') {
        console.log(`Bucket ${this.bucketName} already exists`);
      } else {
        throw error;
      }
    }
  }

  /**
   * Configure bucket encryption (AES-256)
   */
  async configureBucketEncryption(): Promise<void> {
    await this.client.send(
      new PutBucketEncryptionCommand({
        Bucket: this.bucketName,
        ServerSideEncryptionConfiguration: {
          Rules: [
            {
              ApplyServerSideEncryptionByDefault: {
                SSEAlgorithm: 'AES256',
              },
              BucketKeyEnabled: true,
            },
          ],
        },
      })
    );
    console.log(`Encryption configured for bucket ${this.bucketName}`);
  }

  /**
   * Configure lifecycle policies for automated deletion
   */
  async configureLifecyclePolicy(
    vehicleImageDays: number,
    plateImageDays: number
  ): Promise<void> {
    await this.client.send(
      new PutBucketLifecycleConfigurationCommand({
        Bucket: this.bucketName,
        LifecycleConfiguration: {
          Rules: [
            {
              ID: 'delete-vehicle-images',
              Status: 'Enabled',
              Filter: {
                Prefix: 'vehicle-images/',
              },
              Expiration: {
                Days: vehicleImageDays,
              },
            },
            {
              ID: 'delete-plate-images',
              Status: 'Enabled',
              Filter: {
                Prefix: 'plate-images/',
              },
              Expiration: {
                Days: plateImageDays,
              },
            },
          ],
        },
      })
    );
    console.log(`Lifecycle policies configured for bucket ${this.bucketName}`);
  }

  /**
   * Upload file to S3
   */
  async upload(
    key: string,
    data: Buffer | Uint8Array | Readable | string,
    options?: UploadOptions
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: data,
      ContentType: options?.contentType || 'application/octet-stream',
      Metadata: options?.metadata,
      ServerSideEncryption: 'AES256',
    });

    await this.client.send(command);

    return this.getObjectUrl(key);
  }

  /**
   * Upload image with compression
   */
  async uploadImage(
    key: string,
    imageBuffer: Buffer,
    options?: UploadOptions
  ): Promise<string> {
    let processedBuffer = imageBuffer;

    // If compression is requested, we would use sharp library here
    // For now, we'll just upload as-is
    // In production, add: import sharp from 'sharp';
    // processedBuffer = await sharp(imageBuffer)
    //   .jpeg({ quality: options?.quality || 85 })
    //   .toBuffer();

    return await this.upload(key, processedBuffer, {
      ...options,
      contentType: options?.contentType || 'image/jpeg',
    });
  }

  /**
   * Download file from S3
   */
  async download(key: string): Promise<Buffer> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    const response = await this.client.send(command);

    if (!response.Body) {
      throw new Error(`No data returned for key: ${key}`);
    }

    // Convert stream to buffer
    const chunks: Uint8Array[] = [];
    for await (const chunk of response.Body as any) {
      chunks.push(chunk);
    }

    return Buffer.concat(chunks);
  }

  /**
   * Delete file from S3
   */
  async delete(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    await this.client.send(command);
  }

  /**
   * Delete multiple files from S3
   */
  async deleteMultiple(keys: string[]): Promise<void> {
    if (keys.length === 0) return;

    const command = new DeleteObjectsCommand({
      Bucket: this.bucketName,
      Delete: {
        Objects: keys.map((key) => ({ Key: key })),
      },
    });

    await this.client.send(command);
  }

  /**
   * Check if file exists
   */
  async exists(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: key,
        })
      );
      return true;
    } catch (error: any) {
      if (error.name === 'NotFound') {
        return false;
      }
      throw error;
    }
  }

  /**
   * List objects with prefix
   */
  async list(prefix: string, maxKeys?: number): Promise<string[]> {
    const command = new ListObjectsV2Command({
      Bucket: this.bucketName,
      Prefix: prefix,
      MaxKeys: maxKeys,
    });

    const response = await this.client.send(command);

    return (response.Contents || []).map((obj) => obj.Key!).filter(Boolean);
  }

  /**
   * Generate presigned URL for temporary access
   */
  async getPresignedUrl(
    key: string,
    options?: PresignedUrlOptions
  ): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    return await getSignedUrl(this.client, command, {
      expiresIn: options?.expiresIn || 3600, // 1 hour default
    });
  }

  /**
   * Get public URL for object (if bucket is public)
   */
  getObjectUrl(key: string): string {
    const endpoint = (this.client.config.endpoint as any)?.hostname || 's3.amazonaws.com';
    return `https://${endpoint}/${this.bucketName}/${key}`;
  }

  /**
   * Generate key for vehicle image
   */
  static generateVehicleImageKey(
    stationId: string,
    incidentId: string,
    timestamp: Date
  ): string {
    const date = timestamp.toISOString().split('T')[0];
    return `vehicle-images/${stationId}/${date}/${incidentId}.jpg`;
  }

  /**
   * Generate key for plate image
   */
  static generatePlateImageKey(
    stationId: string,
    incidentId: string,
    timestamp: Date
  ): string {
    const date = timestamp.toISOString().split('T')[0];
    return `plate-images/${stationId}/${date}/${incidentId}.jpg`;
  }

  /**
   * Generate key for evidence image
   */
  static generateEvidenceImageKey(
    blacklistId: string,
    imageIndex: number,
    timestamp: Date
  ): string {
    const date = timestamp.toISOString().split('T')[0];
    return `evidence-images/${date}/${blacklistId}-${imageIndex}.jpg`;
  }
}

/**
 * Create S3 storage client from environment variables
 */
export function createStorageClient(bucketName?: string): S3StorageClient {
  const config: StorageConfig = {
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || 'us-east-1',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    bucketName: bucketName || process.env.S3_BUCKET_NAME || 'fuelshield',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  };

  return new S3StorageClient(config);
}

// Singleton instances for different buckets
const storageInstances: Map<string, S3StorageClient> = new Map();

/**
 * Get or create storage client for a bucket
 */
export function getStorage(bucketName?: string): S3StorageClient {
  const bucket = bucketName || process.env.S3_BUCKET_NAME || 'fuelshield';

  if (!storageInstances.has(bucket)) {
    storageInstances.set(bucket, createStorageClient(bucket));
  }

  return storageInstances.get(bucket)!;
}

/**
 * Initialize storage buckets and configuration
 */
export async function initializeStorage(
  vehicleImageRetentionDays: number = 30,
  plateImageRetentionDays: number = 30
): Promise<void> {
  const storage = getStorage();

  // Create bucket
  await storage.createBucket();

  // Configure encryption
  await storage.configureBucketEncryption();

  // Configure lifecycle policies
  await storage.configureLifecyclePolicy(
    vehicleImageRetentionDays,
    plateImageRetentionDays
  );

  console.log('Storage initialization completed');
}
