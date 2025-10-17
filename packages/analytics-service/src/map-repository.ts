// Map Repository - Database operations for geospatial map view
import { DatabaseClient, GetMapViewQuery } from '@fuelshield/shared';

export interface MapCluster {
  stationId: string;
  stationName: string;
  latitude: number;
  longitude: number;
  incidentCount: number;
}

export class MapViewRepository {
  constructor(private db: DatabaseClient) {}

  /**
   * Get map clusters with incident counts per station
   */
  async getMapClusters(params: GetMapViewQuery): Promise<MapCluster[]> {
    const { startDate, endDate, bounds } = params;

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

    // Add bounds filtering if provided
    if (bounds) {
      whereConditions.push(`
        (sc.location->>'latitude')::DECIMAL >= $${paramIndex}
        AND (sc.location->>'latitude')::DECIMAL <= $${paramIndex + 1}
        AND (sc.location->>'longitude')::DECIMAL >= $${paramIndex + 2}
        AND (sc.location->>'longitude')::DECIMAL <= $${paramIndex + 3}
      `);
      queryParams.push(bounds.south, bounds.north, bounds.west, bounds.east);
      paramIndex += 4;
    }

    const whereClause =
      whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        sc.station_id,
        sc.name as station_name,
        (sc.location->>'latitude')::DECIMAL as latitude,
        (sc.location->>'longitude')::DECIMAL as longitude,
        COUNT(i.id) as incident_count
      FROM station_configs sc
      LEFT JOIN incidents i ON sc.station_id = i.station_id
      ${whereClause}
      GROUP BY sc.station_id, sc.name, sc.location
      HAVING (sc.location->>'latitude') IS NOT NULL 
        AND (sc.location->>'longitude') IS NOT NULL
      ORDER BY incident_count DESC
    `;

    const result = await this.db.query(query, queryParams);

    return result.rows.map((row) => ({
      stationId: row.station_id,
      stationName: row.station_name,
      latitude: parseFloat(row.latitude),
      longitude: parseFloat(row.longitude),
      incidentCount: parseInt(row.incident_count, 10),
    }));
  }

  /**
   * Get detailed incidents for a specific station
   */
  async getStationIncidents(
    stationId: string,
    startDate?: string,
    endDate?: string,
    limit: number = 100
  ): Promise<any[]> {
    const whereConditions: string[] = ['station_id = $1'];
    const queryParams: any[] = [stationId];
    let paramIndex = 2;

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

    const whereClause = whereConditions.join(' AND ');

    const query = `
      SELECT 
        id,
        plate_number,
        normalized_plate,
        confidence,
        timestamp,
        camera_id,
        priority,
        status,
        blacklist_match
      FROM incidents
      WHERE ${whereClause}
      ORDER BY timestamp DESC
      LIMIT $${paramIndex}
    `;
    queryParams.push(limit);

    const result = await this.db.query(query, queryParams);

    return result.rows.map((row) => ({
      id: row.id,
      plateNumber: row.plate_number,
      normalizedPlate: row.normalized_plate,
      confidence: parseFloat(row.confidence),
      timestamp: row.timestamp.toISOString(),
      cameraId: row.camera_id,
      priority: row.priority,
      status: row.status,
      blacklistMatch: row.blacklist_match,
    }));
  }
}
