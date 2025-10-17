// Blacklist Repository - Database operations
import { DatabaseClient } from '@fuelshield/shared';
import {
  BlacklistEntry,
  BlacklistStatus,
  CreateBlacklistEntryRequest,
  UpdateBlacklistEntryRequest,
  GetBlacklistQuery,
} from '@fuelshield/shared';

export class BlacklistRepository {
  constructor(private pool: DatabaseClient) {}

  async create(
    data: CreateBlacklistEntryRequest,
    addedBy: string
  ): Promise<BlacklistEntry> {
    const query = `
      INSERT INTO blacklist (
        plate_number,
        reason,
        evidence_images,
        added_by,
        expires_at,
        status,
        metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [
      data.plateNumber,
      data.reason,
      data.evidenceImages || [],
      addedBy,
      data.expiresAt || null,
      'ACTIVE' as BlacklistStatus,
      data.metadata || {},
    ];

    const result = await this.pool.query(query, values);
    return this.mapRowToEntry(result.rows[0]);
  }

  async findById(id: string): Promise<BlacklistEntry | null> {
    const query = 'SELECT * FROM blacklist WHERE id = $1';
    const result = await this.pool.query(query, [id]);

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapRowToEntry(result.rows[0]);
  }

  async findByPlateNumber(plateNumber: string): Promise<BlacklistEntry | null> {
    const query = 'SELECT * FROM blacklist WHERE plate_number = $1 AND status = $2';
    const result = await this.pool.query(query, [plateNumber, 'ACTIVE']);

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapRowToEntry(result.rows[0]);
  }

  async findAll(params: GetBlacklistQuery): Promise<{
    entries: BlacklistEntry[];
    total: number;
  }> {
    const { page = 1, limit = 50, status, search } = params;
    const offset = (page - 1) * limit;

    let whereConditions: string[] = [];
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (status) {
      whereConditions.push(`status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex++;
    }

    if (search) {
      whereConditions.push(`plate_number ILIKE $${paramIndex}`);
      queryParams.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause =
      whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `SELECT COUNT(*) FROM blacklist ${whereClause}`;
    const countResult = await this.pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    const dataQuery = `
      SELECT * FROM blacklist
      ${whereClause}
      ORDER BY added_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    queryParams.push(limit, offset);

    const dataResult = await this.pool.query(dataQuery, queryParams);
    const entries = dataResult.rows.map((row) => this.mapRowToEntry(row));

    return { entries, total };
  }

  async update(
    id: string,
    data: UpdateBlacklistEntryRequest
  ): Promise<BlacklistEntry | null> {
    const existing = await this.findById(id);
    if (!existing) {
      return null;
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.reason !== undefined) {
      updates.push(`reason = $${paramIndex}`);
      values.push(data.reason);
      paramIndex++;
    }

    if (data.evidenceImages !== undefined) {
      updates.push(`evidence_images = $${paramIndex}`);
      values.push(data.evidenceImages);
      paramIndex++;
    }

    if (data.expiresAt !== undefined) {
      updates.push(`expires_at = $${paramIndex}`);
      values.push(data.expiresAt);
      paramIndex++;
    }

    if (data.status !== undefined) {
      updates.push(`status = $${paramIndex}`);
      values.push(data.status);
      paramIndex++;
    }

    if (data.metadata !== undefined) {
      updates.push(`metadata = $${paramIndex}`);
      values.push(data.metadata);
      paramIndex++;
    }

    if (updates.length === 0) {
      return existing;
    }

    const query = `
      UPDATE blacklist
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;
    values.push(id);

    const result = await this.pool.query(query, values);
    return this.mapRowToEntry(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const query = 'UPDATE blacklist SET status = $1 WHERE id = $2 RETURNING id';
    const result = await this.pool.query(query, ['REMOVED', id]);
    return result.rowCount !== null && result.rowCount > 0;
  }

  private mapRowToEntry(row: any): BlacklistEntry {
    return {
      id: row.id,
      plateNumber: row.plate_number,
      reason: row.reason,
      evidenceImages: row.evidence_images || [],
      addedBy: row.added_by,
      addedAt: row.added_at.toISOString(),
      expiresAt: row.expires_at ? row.expires_at.toISOString() : undefined,
      status: row.status as BlacklistStatus,
      metadata: row.metadata || {},
    };
  }
}
