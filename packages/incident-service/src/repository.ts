// Incident Repository - Database operations
import { DatabaseClient } from '@fuelshield/shared';
import {
  Incident,
  IncidentStatus,
  IncidentType,
  AlertPriority,
  CreateIncidentRequest,
  GetIncidentsQuery,
} from '@fuelshield/shared';

export class IncidentRepository {
  constructor(private db: DatabaseClient) {}

  async create(data: CreateIncidentRequest): Promise<Incident> {
    const query = `
      INSERT INTO incidents (
        type,
        plate_number,
        normalized_plate,
        confidence,
        timestamp,
        camera_id,
        station_id,
        pump_id,
        vehicle_image,
        plate_image,
        blacklist_match,
        suspicion_score,
        priority,
        status,
        metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `;

    const values = [
      data.type,
      data.plateNumber,
      data.normalizedPlate,
      data.confidence,
      data.timestamp,
      data.cameraId,
      data.stationId,
      data.pumpId || null,
      data.vehicleImage,
      data.plateImage,
      data.blacklistMatch,
      data.suspicionScore,
      data.priority,
      'PENDING' as IncidentStatus,
      data.metadata || {},
    ];

    const result = await this.db.query(query, values);
    return this.mapRowToIncident(result.rows[0]);
  }

  async findById(id: string, timestamp: string): Promise<Incident | null> {
    const query = 'SELECT * FROM incidents WHERE id = $1 AND timestamp = $2';
    const result = await this.db.query(query, [id, timestamp]);

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapRowToIncident(result.rows[0]);
  }

  async findAll(params: GetIncidentsQuery): Promise<{
    incidents: Incident[];
    total: number;
  }> {
    const {
      page = 1,
      limit = 50,
      startDate,
      endDate,
      plateNumber,
      cameraId,
      stationId,
      priority,
      status,
    } = params;
    const offset = (page - 1) * limit;

    const whereConditions: string[] = [];
    const queryParams: any[] = [];
    let paramIndex = 1;

    if (startDate) {
      whereConditions.push(`timestamp >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereConditions.push(`timestamp <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    if (plateNumber) {
      whereConditions.push(`(plate_number ILIKE $${paramIndex} OR normalized_plate ILIKE $${paramIndex})`);
      queryParams.push(`%${plateNumber}%`);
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

    if (priority) {
      whereConditions.push(`priority = $${paramIndex}`);
      queryParams.push(priority);
      paramIndex++;
    }

    if (status) {
      whereConditions.push(`status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex++;
    }

    const whereClause =
      whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `SELECT COUNT(*) FROM incidents ${whereClause}`;
    const countResult = await this.db.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    const dataQuery = `
      SELECT * FROM incidents
      ${whereClause}
      ORDER BY timestamp DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    queryParams.push(limit, offset);

    const dataResult = await this.db.query(dataQuery, queryParams);
    const incidents = dataResult.rows.map((row) => this.mapRowToIncident(row));

    return { incidents, total };
  }

  async updateStatus(
    id: string,
    timestamp: string,
    status: IncidentStatus,
    correctedPlateNumber?: string
  ): Promise<Incident | null> {
    const updates: string[] = ['status = $1'];
    const values: any[] = [status];
    let paramIndex = 2;

    if (correctedPlateNumber) {
      updates.push(`plate_number = $${paramIndex}`);
      values.push(correctedPlateNumber);
      paramIndex++;
    }

    const query = `
      UPDATE incidents
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex} AND timestamp = $${paramIndex + 1}
      RETURNING *
    `;
    values.push(id, timestamp);

    const result = await this.db.query(query, values);

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapRowToIncident(result.rows[0]);
  }

  async getVerificationQueue(
    page: number = 1,
    limit: number = 50,
    stationId?: string
  ): Promise<{
    incidents: Incident[];
    total: number;
  }> {
    const offset = (page - 1) * limit;
    const whereConditions: string[] = ['status = $1'];
    const queryParams: any[] = ['PENDING'];
    let paramIndex = 2;

    if (stationId) {
      whereConditions.push(`station_id = $${paramIndex}`);
      queryParams.push(stationId);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    // Get total count
    const countQuery = `SELECT COUNT(*) FROM incidents WHERE ${whereClause}`;
    const countResult = await this.db.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results ordered by confidence (lowest first for verification)
    const dataQuery = `
      SELECT * FROM incidents
      WHERE ${whereClause}
      ORDER BY confidence ASC, timestamp DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    queryParams.push(limit, offset);

    const dataResult = await this.db.query(dataQuery, queryParams);
    const incidents = dataResult.rows.map((row) => this.mapRowToIncident(row));

    return { incidents, total };
  }

  async getRepeatVisits(
    normalizedPlate: string,
    stationId: string,
    hoursWindow: number = 24
  ): Promise<Incident[]> {
    const query = `
      SELECT * FROM incidents
      WHERE normalized_plate = $1
        AND station_id = $2
        AND timestamp > NOW() - INTERVAL '${hoursWindow} hours'
      ORDER BY timestamp DESC
    `;

    const result = await this.db.query(query, [normalizedPlate, stationId]);
    return result.rows.map((row) => this.mapRowToIncident(row));
  }

  async getFalsePositiveRate(cameraId: string, days: number = 30): Promise<number> {
    const query = `
      SELECT 
        COUNT(*) FILTER (WHERE status = 'FALSE_POSITIVE') as false_positives,
        COUNT(*) as total
      FROM incidents
      WHERE camera_id = $1
        AND timestamp > NOW() - INTERVAL '${days} days'
    `;

    const result = await this.db.query(query, [cameraId]);
    const row = result.rows[0];

    if (!row || row.total === '0') {
      return 0;
    }

    return (parseInt(row.false_positives, 10) / parseInt(row.total, 10)) * 100;
  }

  private mapRowToIncident(row: any): Incident {
    return {
      id: row.id,
      type: row.type as IncidentType,
      plateNumber: row.plate_number,
      normalizedPlate: row.normalized_plate,
      confidence: parseFloat(row.confidence),
      timestamp: row.timestamp.toISOString(),
      cameraId: row.camera_id,
      stationId: row.station_id,
      pumpId: row.pump_id || undefined,
      vehicleImage: row.vehicle_image,
      plateImage: row.plate_image,
      blacklistMatch: row.blacklist_match,
      suspicionScore: parseFloat(row.suspicion_score),
      priority: row.priority as AlertPriority,
      status: row.status as IncidentStatus,
      actions: [], // Actions will be loaded separately
      metadata: row.metadata || {},
    };
  }
}
