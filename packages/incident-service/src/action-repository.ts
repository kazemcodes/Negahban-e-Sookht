// Incident Action Repository - Database operations for incident actions
import { DatabaseClient } from '@fuelshield/shared';
import { IncidentAction, IncidentActionType } from '@fuelshield/shared';

export interface CreateIncidentActionData {
  incidentId: string;
  incidentTimestamp: string;
  type: IncidentActionType;
  performedBy: string;
  reason?: string;
  metadata?: Record<string, any>;
}

export class IncidentActionRepository {
  constructor(private db: DatabaseClient) {}

  async create(data: CreateIncidentActionData): Promise<IncidentAction> {
    const query = `
      INSERT INTO incident_actions (
        incident_id,
        incident_timestamp,
        type,
        performed_by,
        reason,
        metadata
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [
      data.incidentId,
      data.incidentTimestamp,
      data.type,
      data.performedBy,
      data.reason || null,
      data.metadata || {},
    ];

    const result = await this.db.query(query, values);
    return this.mapRowToAction(result.rows[0]);
  }

  async findByIncidentId(
    incidentId: string,
    incidentTimestamp: string
  ): Promise<IncidentAction[]> {
    const query = `
      SELECT * FROM incident_actions
      WHERE incident_id = $1 AND incident_timestamp = $2
      ORDER BY timestamp ASC
    `;

    const result = await this.db.query(query, [incidentId, incidentTimestamp]);
    return result.rows.map((row) => this.mapRowToAction(row));
  }

  async findByType(
    type: IncidentActionType,
    limit: number = 100
  ): Promise<IncidentAction[]> {
    const query = `
      SELECT * FROM incident_actions
      WHERE type = $1
      ORDER BY timestamp DESC
      LIMIT $2
    `;

    const result = await this.db.query(query, [type, limit]);
    return result.rows.map((row) => this.mapRowToAction(row));
  }

  async getActionStats(
    stationId: string,
    startDate: string,
    endDate: string
  ): Promise<Record<IncidentActionType, number>> {
    const query = `
      SELECT ia.type, COUNT(*) as count
      FROM incident_actions ia
      JOIN incidents i ON ia.incident_id = i.id AND ia.incident_timestamp = i.timestamp
      WHERE i.station_id = $1
        AND ia.timestamp >= $2
        AND ia.timestamp <= $3
      GROUP BY ia.type
    `;

    const result = await this.db.query(query, [stationId, startDate, endDate]);

    const stats: Record<string, number> = {
      PUMP_BLOCK: 0,
      PUMP_OVERRIDE: 0,
      ALERT_SENT: 0,
      BLACKLIST_ADD: 0,
      VERIFICATION: 0,
    };

    result.rows.forEach((row) => {
      stats[row.type] = parseInt(row.count, 10);
    });

    return stats as Record<IncidentActionType, number>;
  }

  private mapRowToAction(row: any): IncidentAction {
    return {
      id: row.id,
      incidentId: row.incident_id,
      type: row.type as IncidentActionType,
      performedBy: row.performed_by,
      timestamp: row.timestamp.toISOString(),
      reason: row.reason || undefined,
      metadata: row.metadata || {},
    };
  }
}
