// Audit logging for blacklist operations
import { DatabaseClient } from '@fuelshield/shared';

export interface AuditLogEntry {
  userId: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, any>;
  reason?: string;
  ipAddress: string;
}

export class AuditLogger {
  constructor(private pool: DatabaseClient) {}

  async log(entry: AuditLogEntry): Promise<void> {
    const query = `
      INSERT INTO audit_logs (
        user_id,
        user_role,
        action,
        entity_type,
        entity_id,
        changes,
        reason,
        ip_address
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `;

    const values = [
      entry.userId,
      entry.userRole,
      entry.action,
      entry.entityType,
      entry.entityId,
      entry.changes || null,
      entry.reason || null,
      entry.ipAddress,
    ];

    await this.pool.query(query, values);
  }

  async logBlacklistAdd(
    userId: string,
    userRole: string,
    entryId: string,
    plateNumber: string,
    ipAddress: string
  ): Promise<void> {
    await this.log({
      userId,
      userRole,
      action: 'BLACKLIST_ADD',
      entityType: 'BlacklistEntry',
      entityId: entryId,
      changes: { plateNumber },
      ipAddress,
    });
  }

  async logBlacklistUpdate(
    userId: string,
    userRole: string,
    entryId: string,
    changes: Record<string, any>,
    ipAddress: string
  ): Promise<void> {
    await this.log({
      userId,
      userRole,
      action: 'BLACKLIST_UPDATE',
      entityType: 'BlacklistEntry',
      entityId: entryId,
      changes,
      ipAddress,
    });
  }

  async logBlacklistDelete(
    userId: string,
    userRole: string,
    entryId: string,
    reason: string,
    ipAddress: string
  ): Promise<void> {
    await this.log({
      userId,
      userRole,
      action: 'BLACKLIST_DELETE',
      entityType: 'BlacklistEntry',
      entityId: entryId,
      reason,
      ipAddress,
    });
  }
}
