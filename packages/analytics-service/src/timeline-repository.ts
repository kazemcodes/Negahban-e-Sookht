// Timeline Repository - Database operations for incident timeline
import { DatabaseClient, Incident, GetTimelineQuery } from '@fuelshield/shared';

export interface TimelineIncident extends Incident {
  stationName: string;
  cameraName: string;
}

export interface CameraStats {
  cameraId: string;
  cameraName: string;
  totalDetections: number;
  falsePositives: number;
  falsePositiveRate: number;
  averageConfidence: number;
}

export class TimelineRepository {
  constructor(private db: DatabaseClient) {}

  /**
   * Get incident timeline with filtering
   */
  async getTimeline(params: GetTimelineQuery): Promise<{
    incidents: TimelineIncident[];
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
    } = params;
    const offset = (page - 1) * limit;

    const whereConditions: string[] = [];
    const queryParams: any[] = [];
    let paramIndex = 1;

    if (startDate) {
      whereConditions.push(`i.timestamp >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereConditions.push(`i.timestamp <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    if (plateNumber) {
      whereConditions.push(
        `(i.plate_number ILIKE $${paramIndex} OR i.normalized_plate ILIKE $${paramIndex})`
      );
      queryParams.push(`%${plateNumber}%`);
      paramIndex++;
    }

    if (cameraId) {
      whereConditions.push(`i.camera_id = $${paramIndex}`);
      queryParams.push(cameraId);
      paramIndex++;
    }

    if (stationId) {
      whereConditions.push(`i.station_id = $${paramIndex}`);
      queryParams.push(stationId);
      paramIndex++;
    }

    const whereClause =
      whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) 
      FROM incidents i
      ${whereClause}
    `;
    const countResult = await this.db.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results with station and camera info
    const dataQuery = `
      SELECT 
        i.*,
        sc.name as station_name,
        cc.name as camera_name
      FROM incidents i
      JOIN station_configs sc ON i.station_id = sc.station_id
      LEFT JOIN camera_configs cc ON i.camera_id = cc.camera_id
      ${whereClause}
      ORDER BY i.timestamp DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    queryParams.push(limit, offset);

    const dataResult = await this.db.query(dataQuery, queryParams);
    const incidents = dataResult.rows.map((row) => this.mapRowToTimelineIncident(row));

    return { incidents, total };
  }

  /**
   * Get camera statistics including false positive rate
   */
  async getCameraStats(cameraId: string, days: number = 30): Promise<CameraStats> {
    const query = `
      SELECT 
        i.camera_id,
        cc.name as camera_name,
        COUNT(*) as total_detections,
        COUNT(*) FILTER (WHERE i.status = 'FALSE_POSITIVE') as false_positives,
        AVG(i.confidence) as average_confidence
      FROM incidents i
      LEFT JOIN camera_configs cc ON i.camera_id = cc.camera_id
      WHERE i.camera_id = $1
        AND i.timestamp > NOW() - INTERVAL '${days} days'
      GROUP BY i.camera_id, cc.name
    `;

    const result = await this.db.query(query, [cameraId]);

    if (result.rows.length === 0) {
      return {
        cameraId,
        cameraName: 'Unknown',
        totalDetections: 0,
        falsePositives: 0,
        falsePositiveRate: 0,
        averageConfidence: 0,
      };
    }

    const row = result.rows[0];
    const totalDetections = parseInt(row.total_detections, 10);
    const falsePositives = parseInt(row.false_positives, 10);

    return {
      cameraId: row.camera_id,
      cameraName: row.camera_name || 'Unknown',
      totalDetections,
      falsePositives,
      falsePositiveRate: totalDetections > 0 ? (falsePositives / totalDetections) * 100 : 0,
      averageConfidence: parseFloat(row.average_confidence) || 0,
    };
  }

  private mapRowToTimelineIncident(row: any): TimelineIncident {
    return {
      id: row.id,
      type: row.type,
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
      priority: row.priority,
      status: row.status,
      actions: [],
      metadata: row.metadata || {},
      stationName: row.station_name,
      cameraName: row.camera_name || 'Unknown',
    };
  }
}
