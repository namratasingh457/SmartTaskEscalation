import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { AuditEntry } from '../types/index';

/**
 * AuditService writes immutable audit log entries for all significant
 * state changes in the system. The underlying table has no UPDATE or DELETE
 * permissions granted to the application database user, ensuring tamper-proof logs.
 *
 * All timestamps use the database server clock (NOW()) to prevent drift
 * from application server time differences.
 */
export class AuditService {
  constructor(private readonly db: Pool) {}

  /**
   * Persists an audit log entry for an entity lifecycle event.
   * Should be called after every state mutation (escalation created,
   * status updated, notification sent/failed, etc.).
   *
   * @param entry - Audit entry data (entityType, entityId, action, actor, metadata)
   * @returns The ID of the created audit log entry
   */
  async log(
    entry: Omit<AuditEntry, 'id' | 'timestamp'>,
  ): Promise<string> {
    const id = uuidv4();

    await this.db.query(
      `INSERT INTO audit_logs (id, entity_type, entity_id, action, performed_by, metadata, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [
        id,
        entry.entityType,
        entry.entityId,
        entry.action,
        entry.performedBy,
        JSON.stringify(entry.metadata),
      ],
    );

    return id;
  }

  /**
   * Retrieves the full audit trail for a specific entity.
   * Results are ordered chronologically (oldest first) to reconstruct
   * the entity's complete history.
   *
   * @param entityType - The type of entity ('task', 'escalation', 'notification')
   * @param entityId - The UUID of the entity
   * @returns Array of audit entries in chronological order
   */
  async getAuditTrail(
    entityType: AuditEntry['entityType'],
    entityId: string,
  ): Promise<AuditEntry[]> {
    const result = await this.db.query<AuditEntry>(
      `SELECT id, entity_type AS "entityType", entity_id AS "entityId",
              action, performed_by AS "performedBy", metadata, timestamp
       FROM audit_logs
       WHERE entity_type = $1 AND entity_id = $2
       ORDER BY timestamp ASC`,
      [entityType, entityId],
    );
    return result.rows;
  }

  /**
   * Retrieves recent audit entries across all entities, useful for
   * admin-level activity monitoring dashboards.
   *
   * @param limit - Maximum number of entries to return (default: 50, max: 200)
   * @returns Recent audit entries ordered by timestamp descending
   */
  async getRecentActivity(limit = 50): Promise<AuditEntry[]> {
    // Cap at 200 to prevent unbounded memory usage on large audit tables
    const safeLimit = Math.min(limit, 200);

    const result = await this.db.query<AuditEntry>(
      `SELECT id, entity_type AS "entityType", entity_id AS "entityId",
              action, performed_by AS "performedBy", metadata, timestamp
       FROM audit_logs
       ORDER BY timestamp DESC
       LIMIT $1`,
      [safeLimit],
    );
    return result.rows;
  }
}
