// Corrections Repository - Store training data from verifications
import { DatabaseClient } from '@fuelshield/shared';
import { IncidentStatus } from '@fuelshield/shared';

export interface Correction {
  id: string;
  incidentId: string;
  incidentTimestamp: string;
  originalPlateNumber: string;
  correctedPlateNumber: string;
  originalConfidence: number;
  cameraId: string;
  stationId: string;
  correctedBy: string;
  correctedAt: string;
  verificationStatus: IncidentStatus;
  notes?: string;
  metadata?: Record<string, any>;
}

export interface CreateCorrectionRequest {
  incidentId: string;
  incidentTimestamp: string;
  originalPlateNumber: string;
  correctedPlateNumber: string;
  originalConfidence: number;
  cameraId: string;
  stationId: string;
  correctedBy: string;
  verificationStatus: IncidentStatus;
  notes?: string;
  metadata?: Record<string, any>;
}

export class CorrectionsRepository {
  constructor(private db: DatabaseClient) {}

  async create(data: CreateCorrectionRequest): Promise<Correction> {
    const query = `
      INSERT INTO corrections (
        incident_id,
        incident_timestamp,
        original_plate_number,
        corrected_plate_number,
        original_confidence,
        camera_id,
        station_id,
        corrected_by,
        verification_status,
        notes,
        metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;

    const values = [
      data.incidentId,
      data.incidentTimestamp,
      data.originalPlateNumber,
      data.correctedPlateNumber,
      data.originalConfidence,
      data.cameraId,
      data.stationId,
      data.correctedBy,
      data.verificationStatus,
      data.notes || null,
      data.metadata || {},
    ];

    const result = await this.db.query(query, values);
    return this.mapRowToCorrection(result.rows[0]);
  }

  async findByCameraId(
    cameraId: string,
    limit: number = 100
  ): Promise<Correction[]> {
    const query = `
      SELECT * FROM corrections
      WHERE camera_id = $1
      ORDER BY corrected_at DESC
      LIMIT $2
    `;

    const result = await this.db.query(query, [cameraId, limit]);
    return result.rows.map((row) => this.mapRowToCorrection(row));
  }

  async findByStationId(
    stationId: string,
    limit: number = 100
  ): Promise<Correction[]> {
    const query = `
      SELECT * FROM corrections
      WHERE station_id = $1
      ORDER BY corrected_at DESC
      LIMIT $2
    `;

    const result = await this.db.query(query, [stationId, limit]);
    return result.rows.map((row) => this.mapRowToCorrection(row));
  }

  async getTrainingData(
    startDate?: string,
    endDate?: string,
    cameraId?: string,
    stationId?: string
  ): Promise<Correction[]> {
    const whereConditions: string[] = [];
    const queryParams: any[] = [];
    let paramIndex = 1;

    if (startDate) {
      whereConditions.push(`corrected_at >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereConditions.push(`corrected_at <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    if (cameraId) {
      whereConditions.push(`camera_id = $${paramIndex}`);
      queryParams.push(cameraId);
      paramIndex++;
    }

    if (stationId) {
      whereConditions.push(`station_id = $${paramIndex}`);
      queryParams.push(stationId);
      paramIndex++;
    }

    const whereClause =
      whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const query = `
      SELECT * FROM corrections
      ${whereClause}
      ORDER BY corrected_at DESC
    `;

    const result = await this.db.query(query, queryParams);
    return result.rows.map((row) => this.mapRowToCorrection(row));
  }

  private mapRowToCorrection(row: any): Correction {
    return {
      id: row.id,
      incidentId: row.incident_id,
      incidentTimestamp: row.incident_timestamp.toISOString(),
      originalPlateNumber: row.original_plate_number,
      correctedPlateNumber: row.corrected_plate_number,
      originalConfidence: parseFloat(row.original_confidence),
      cameraId: row.camera_id,
      stationId: row.station_id,
      correctedBy: row.corrected_by,
      correctedAt: row.corrected_at.toISOString(),
      verificationStatus: row.verification_status as IncidentStatus,
      notes: row.notes || undefined,
      metadata: row.metadata || {},
    };
  }
}
