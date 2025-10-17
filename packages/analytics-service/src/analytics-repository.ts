// Analytics Repository - Database operations for reports and statistics
import { DatabaseClient } from '@fuelshield/shared';

export interface ReportStatistics {
  totalDetections: number;
  blacklistMatches: number;
  pumpBlocks: number;
  manualIncidents: number;
  falsePositives: number;
}

export interface TopFlaggedPlate {
  plateNumber: string;
  count: number;
}

export interface StationBreakdown {
  stationId: string;
  stationName: string;
  detections: number;
  blocks: number;
}

export interface ReportData {
  period: {
    startDate: string;
    endDate: string;
  };
  statistics: ReportStatistics;
  topFlaggedPlates: TopFlaggedPlate[];
  stationBreakdown: StationBreakdown[];
}

export class AnalyticsRepository {
  constructor(private db: DatabaseClient) {}

  /**
   * Generate statistical report for a date range
   */
  async generateReport(
    startDate: string,
    endDate: string,
    stationIds?: string[]
  ): Promise<ReportData> {
    // Get overall statistics
    const statistics = await this.getStatistics(startDate, endDate, stationIds);

    // Get top flagged plates
    const topFlaggedPlates = await this.getTopFlaggedPlates(startDate, endDate, stationIds, 10);

    // Get station breakdown
    const stationBreakdown = await this.getStationBreakdown(startDate, endDate, stationIds);

    return {
      period: {
        startDate,
        endDate,
      },
      statistics,
      topFlaggedPlates,
      stationBreakdown,
    };
  }

  /**
   * Get overall statistics for a date range
   */
  private async getStatistics(
    startDate: string,
    endDate: string,
    stationIds?: string[]
  ): Promise<ReportStatistics> {
    const stationFilter = stationIds && stationIds.length > 0
      ? `AND i.station_id = ANY($3)`
      : '';
    const params: any[] = [startDate, endDate];
    if (stationIds && stationIds.length > 0) {
      params.push(stationIds);
    }

    const query = `
      SELECT 
        COUNT(*) as total_detections,
        COUNT(*) FILTER (WHERE blacklist_match = true) as blacklist_matches,
        COUNT(*) FILTER (WHERE type = 'MANUAL') as manual_incidents,
        COUNT(*) FILTER (WHERE status = 'FALSE_POSITIVE') as false_positives
      FROM incidents i
      WHERE timestamp >= $1 AND timestamp <= $2
      ${stationFilter}
    `;

    const result = await this.db.query(query, params);
    const row = result.rows[0];

    // Get pump blocks count from incident_actions
    const blocksQuery = `
      SELECT COUNT(*) as pump_blocks
      FROM incident_actions ia
      JOIN incidents i ON ia.incident_id = i.id AND ia.incident_timestamp = i.timestamp
      WHERE ia.type = 'PUMP_BLOCK'
        AND ia.timestamp >= $1 AND ia.timestamp <= $2
        ${stationFilter}
    `;

    const blocksResult = await this.db.query(blocksQuery, params);

    return {
      totalDetections: parseInt(row.total_detections, 10),
      blacklistMatches: parseInt(row.blacklist_matches, 10),
      pumpBlocks: parseInt(blocksResult.rows[0].pump_blocks, 10),
      manualIncidents: parseInt(row.manual_incidents, 10),
      falsePositives: parseInt(row.false_positives, 10),
    };
  }

  /**
   * Get top flagged plates for a date range
   */
  private async getTopFlaggedPlates(
    startDate: string,
    endDate: string,
    stationIds?: string[],
    limit: number = 10
  ): Promise<TopFlaggedPlate[]> {
    const stationFilter = stationIds && stationIds.length > 0
      ? `AND station_id = ANY($3)`
      : '';
    const params: any[] = [startDate, endDate];
    if (stationIds && stationIds.length > 0) {
      params.push(stationIds);
    }
    params.push(limit);

    const paramIndex = params.length;

    const query = `
      SELECT 
        normalized_plate as plate_number,
        COUNT(*) as count
      FROM incidents
      WHERE timestamp >= $1 AND timestamp <= $2
        ${stationFilter}
        AND blacklist_match = true
      GROUP BY normalized_plate
      ORDER BY count DESC
      LIMIT $${paramIndex}
    `;

    const result = await this.db.query(query, params);

    return result.rows.map((row) => ({
      plateNumber: row.plate_number,
      count: parseInt(row.count, 10),
    }));
  }

  /**
   * Get station breakdown for a date range
   */
  private async getStationBreakdown(
    startDate: string,
    endDate: string,
    stationIds?: string[]
  ): Promise<StationBreakdown[]> {
    const stationFilter = stationIds && stationIds.length > 0
      ? `AND i.station_id = ANY($3)`
      : '';
    const params: any[] = [startDate, endDate];
    if (stationIds && stationIds.length > 0) {
      params.push(stationIds);
    }

    const query = `
      SELECT 
        i.station_id,
        sc.name as station_name,
        COUNT(*) as detections,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM incident_actions ia
            WHERE ia.incident_id = i.id 
              AND ia.incident_timestamp = i.timestamp
              AND ia.type = 'PUMP_BLOCK'
          )
        ) as blocks
      FROM incidents i
      JOIN station_configs sc ON i.station_id = sc.station_id
      WHERE i.timestamp >= $1 AND i.timestamp <= $2
        ${stationFilter}
      GROUP BY i.station_id, sc.name
      ORDER BY detections DESC
    `;

    const result = await this.db.query(query, params);

    return result.rows.map((row) => ({
      stationId: row.station_id,
      stationName: row.station_name,
      detections: parseInt(row.detections, 10),
      blocks: parseInt(row.blocks, 10),
    }));
  }

  /**
   * Get daily aggregation for a date range
   */
  async getDailyAggregation(
    startDate: string,
    endDate: string,
    stationIds?: string[]
  ): Promise<Array<{ date: string; detections: number; blocks: number }>> {
    const stationFilter = stationIds && stationIds.length > 0
      ? `AND i.station_id = ANY($3)`
      : '';
    const params: any[] = [startDate, endDate];
    if (stationIds && stationIds.length > 0) {
      params.push(stationIds);
    }

    const query = `
      SELECT 
        DATE(i.timestamp) as date,
        COUNT(*) as detections,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM incident_actions ia
            WHERE ia.incident_id = i.id 
              AND ia.incident_timestamp = i.timestamp
              AND ia.type = 'PUMP_BLOCK'
          )
        ) as blocks
      FROM incidents i
      WHERE i.timestamp >= $1 AND i.timestamp <= $2
        ${stationFilter}
      GROUP BY DATE(i.timestamp)
      ORDER BY date ASC
    `;

    const result = await this.db.query(query, params);

    return result.rows.map((row) => ({
      date: row.date.toISOString().split('T')[0],
      detections: parseInt(row.detections, 10),
      blocks: parseInt(row.blocks, 10),
    }));
  }

  /**
   * Get weekly aggregation for a date range
   */
  async getWeeklyAggregation(
    startDate: string,
    endDate: string,
    stationIds?: string[]
  ): Promise<Array<{ week: string; detections: number; blocks: number }>> {
    const stationFilter = stationIds && stationIds.length > 0
      ? `AND i.station_id = ANY($3)`
      : '';
    const params: any[] = [startDate, endDate];
    if (stationIds && stationIds.length > 0) {
      params.push(stationIds);
    }

    const query = `
      SELECT 
        DATE_TRUNC('week', i.timestamp) as week,
        COUNT(*) as detections,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM incident_actions ia
            WHERE ia.incident_id = i.id 
              AND ia.incident_timestamp = i.timestamp
              AND ia.type = 'PUMP_BLOCK'
          )
        ) as blocks
      FROM incidents i
      WHERE i.timestamp >= $1 AND i.timestamp <= $2
        ${stationFilter}
      GROUP BY DATE_TRUNC('week', i.timestamp)
      ORDER BY week ASC
    `;

    const result = await this.db.query(query, params);

    return result.rows.map((row) => ({
      week: row.week.toISOString().split('T')[0],
      detections: parseInt(row.detections, 10),
      blocks: parseInt(row.blocks, 10),
    }));
  }

  /**
   * Get monthly aggregation for a date range
   */
  async getMonthlyAggregation(
    startDate: string,
    endDate: string,
    stationIds?: string[]
  ): Promise<Array<{ month: string; detections: number; blocks: number }>> {
    const stationFilter = stationIds && stationIds.length > 0
      ? `AND i.station_id = ANY($3)`
      : '';
    const params: any[] = [startDate, endDate];
    if (stationIds && stationIds.length > 0) {
      params.push(stationIds);
    }

    const query = `
      SELECT 
        DATE_TRUNC('month', i.timestamp) as month,
        COUNT(*) as detections,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM incident_actions ia
            WHERE ia.incident_id = i.id 
              AND ia.incident_timestamp = i.timestamp
              AND ia.type = 'PUMP_BLOCK'
          )
        ) as blocks
      FROM incidents i
      WHERE i.timestamp >= $1 AND i.timestamp <= $2
        ${stationFilter}
      GROUP BY DATE_TRUNC('month', i.timestamp)
      ORDER BY month ASC
    `;

    const result = await this.db.query(query, params);

    return result.rows.map((row) => ({
      month: row.month.toISOString().split('T')[0],
      detections: parseInt(row.detections, 10),
      blocks: parseInt(row.blocks, 10),
    }));
  }
}
