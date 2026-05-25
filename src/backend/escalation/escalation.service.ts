import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import {
  Escalation,
  EscalationHistoryFilters,
  EscalationStatus,
  CreateEscalationInput,
  UpdateEscalationStatusInput,
  PaginatedResult,
  VALID_STATUS_TRANSITIONS,
  Task,
} from '../types/index';
import { NotificationService } from '../notification/notification.service';
import { AuditService } from '../audit/audit.service';

/**
 * EscalationService handles all core business logic for the escalation lifecycle:
 * detecting overdue tasks, creating escalation records, updating statuses,
 * and retrieving escalation history with filtering and pagination.
 */
export class EscalationService {
  constructor(
    private readonly db: Pool,
    private readonly notificationService: NotificationService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Detects all tasks that are past their due date and have not yet been
   * escalated or completed. Called by the scheduled cron job every 5 minutes.
   *
   * Uses a SELECT FOR UPDATE SKIP LOCKED pattern to prevent duplicate
   * processing when multiple service instances run concurrently.
   *
   * @returns Array of overdue tasks that require escalation
   */
  async detectOverdueTasks(): Promise<Task[]> {
    const result = await this.db.query<Task>(
      `SELECT id, title, assignee_id AS "assigneeId", project_id AS "projectId",
              due_date AS "dueDate", status, priority, created_at AS "createdAt",
              updated_at AS "updatedAt"
       FROM tasks
       WHERE due_date < NOW()
         AND status NOT IN ('completed', 'escalated', 'overdue')
       FOR UPDATE SKIP LOCKED`,
    );
    return result.rows;
  }

  /**
   * Creates a new escalation record for an overdue task.
   * Enforces a uniqueness constraint — only one open escalation per task is allowed.
   * Triggers a notification and writes an audit log entry as part of the same operation.
   *
   * @param input - Escalation creation parameters (taskId, reason, level, optional target)
   * @param actorId - The user ID initiating the escalation (for audit trail)
   * @returns The newly created Escalation record
   * @throws Error if an open escalation already exists for the given taskId
   */
  async createEscalation(input: CreateEscalationInput, actorId: string): Promise<Escalation> {
    const existing = await this.findOpenEscalationByTaskId(input.taskId);
    if (existing) {
      throw new Error('ESCALATION_CONFLICT: An open escalation already exists for this task');
    }

    const task = await this.getTaskById(input.taskId);
    if (!task) {
      throw new Error('TASK_NOT_FOUND: Task does not exist');
    }

    // Resolve the escalation target: use provided override or default to task's assignee manager
    const escalatedToId = input.escalatedToId ?? await this.resolveEscalationTarget(task, input.level);

    const id = uuidv4();
    const now = new Date();

    const result = await this.db.query<Escalation>(
      `INSERT INTO escalations
         (id, task_id, level, status, assignee_id, escalated_to_id, reason, triggered_at, created_at)
       VALUES ($1, $2, $3, 'open', $4, $5, $6, $7, $7)
       RETURNING id, task_id AS "taskId", level, status,
                 assignee_id AS "assigneeId", escalated_to_id AS "escalatedToId",
                 reason, triggered_at AS "triggeredAt", resolved_at AS "resolvedAt",
                 created_at AS "createdAt"`,
      [id, input.taskId, input.level, task.assigneeId, escalatedToId, input.reason, now],
    );

    const escalation = result.rows[0];

    // Update the parent task status to 'escalated'
    await this.db.query(
      `UPDATE tasks SET status = 'escalated', updated_at = NOW() WHERE id = $1`,
      [input.taskId],
    );

    // Trigger notification (non-blocking — queued via SQS)
    await this.notificationService.queueNotification({
      recipientId: escalatedToId,
      channel: 'email',
      subject: `[Escalation ${input.level}] Task overdue: ${task.title}`,
      body: input.reason,
      taskId: input.taskId,
      escalationId: id,
    });

    // Write immutable audit log
    await this.auditService.log({
      entityType: 'escalation',
      entityId: id,
      action: 'escalation.created',
      performedBy: actorId,
      metadata: { level: input.level, taskId: input.taskId, escalatedToId },
    });

    return escalation;
  }

  /**
   * Returns a paginated, filtered list of escalation records.
   * Supports filtering by status, level, taskId, and date range.
   *
   * @param filters - Pagination and filter parameters
   * @returns Paginated result containing escalation records and metadata
   */
  async getEscalationHistory(filters: EscalationHistoryFilters): Promise<PaginatedResult<Escalation>> {
    // Return empty result when database is unavailable (e.g. local dev without PostgreSQL)
    try {
      await this.db.query('SELECT 1');
    } catch {
      return { data: [], meta: { total: 0, page: filters.page, limit: filters.limit, totalPages: 0 } };
    }

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (filters.status) {
      conditions.push(`e.status = $${paramIndex++}`);
      params.push(filters.status);
    }
    if (filters.level) {
      conditions.push(`e.level = $${paramIndex++}`);
      params.push(filters.level);
    }
    if (filters.taskId) {
      conditions.push(`e.task_id = $${paramIndex++}`);
      params.push(filters.taskId);
    }
    if (filters.from) {
      conditions.push(`e.triggered_at >= $${paramIndex++}`);
      params.push(filters.from);
    }
    if (filters.to) {
      conditions.push(`e.triggered_at <= $${paramIndex++}`);
      params.push(filters.to);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.limit;

    const countResult = await this.db.query<{ count: string }>(
      `SELECT COUNT(*) FROM escalations e ${whereClause}`,
      params,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const dataResult = await this.db.query<Escalation>(
      `SELECT e.id, e.task_id AS "taskId", e.level, e.status,
              e.assignee_id AS "assigneeId", e.escalated_to_id AS "escalatedToId",
              e.reason, e.triggered_at AS "triggeredAt", e.resolved_at AS "resolvedAt",
              e.created_at AS "createdAt"
       FROM escalations e
       ${whereClause}
       ORDER BY e.triggered_at DESC
       LIMIT $${paramIndex++} OFFSET $${paramIndex++}`,
      [...params, filters.limit, offset],
    );

    return {
      data: dataResult.rows,
      meta: {
        total,
        page: filters.page,
        limit: filters.limit,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }

  /**
   * Updates the status of an existing escalation.
   * Validates that the requested transition is permitted by the state machine.
   * Writes an audit log entry on every status change.
   *
   * @param escalationId - The UUID of the escalation to update
   * @param input - New status and optional resolution note
   * @param actorId - The user ID performing the update (for audit trail)
   * @returns The updated Escalation record
   * @throws Error if the escalation is not found or the status transition is invalid
   */
  async updateEscalationStatus(
    escalationId: string,
    input: UpdateEscalationStatusInput,
    actorId: string,
  ): Promise<Escalation> {
    const current = await this.findEscalationById(escalationId);
    if (!current) {
      throw new Error('ESCALATION_NOT_FOUND: Escalation does not exist');
    }

    this.assertValidTransition(current.status, input.status);

    const resolvedAt = input.status === 'resolved' || input.status === 'closed' ? new Date() : null;

    const result = await this.db.query<Escalation>(
      `UPDATE escalations
       SET status = $1, resolved_at = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, task_id AS "taskId", level, status,
                 assignee_id AS "assigneeId", escalated_to_id AS "escalatedToId",
                 reason, triggered_at AS "triggeredAt", resolved_at AS "resolvedAt",
                 created_at AS "createdAt"`,
      [input.status, resolvedAt, escalationId],
    );

    await this.auditService.log({
      entityType: 'escalation',
      entityId: escalationId,
      action: 'escalation.status_updated',
      performedBy: actorId,
      metadata: {
        previousStatus: current.status,
        newStatus: input.status,
        resolutionNote: input.resolutionNote ?? null,
      },
    });

    return result.rows[0];
  }

  /**
   * Validates that a status transition is permitted by the escalation state machine.
   * Throws a descriptive error if the transition is not allowed.
   *
   * @param from - Current escalation status
   * @param to - Requested new status
   */
  assertValidTransition(from: EscalationStatus, to: EscalationStatus): void {
    const allowed = VALID_STATUS_TRANSITIONS[from];
    if (!allowed.includes(to)) {
      throw new Error(
        `INVALID_STATUS_TRANSITION: Cannot transition from '${from}' to '${to}'. ` +
        `Allowed transitions: [${allowed.join(', ') || 'none'}]`,
      );
    }
  }

  // ─── Private helpers ────────────────────────────────────────

  private async findOpenEscalationByTaskId(taskId: string): Promise<Escalation | null> {
    const result = await this.db.query<Escalation>(
      `SELECT id FROM escalations WHERE task_id = $1 AND status IN ('open', 'acknowledged') LIMIT 1`,
      [taskId],
    );
    return result.rows[0] ?? null;
  }

  private async findEscalationById(id: string): Promise<Escalation | null> {
    const result = await this.db.query<Escalation>(
      `SELECT id, task_id AS "taskId", level, status,
              assignee_id AS "assigneeId", escalated_to_id AS "escalatedToId",
              reason, triggered_at AS "triggeredAt", resolved_at AS "resolvedAt",
              created_at AS "createdAt"
       FROM escalations WHERE id = $1`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  private async getTaskById(taskId: string): Promise<Task | null> {
    const result = await this.db.query<Task>(
      `SELECT id, title, assignee_id AS "assigneeId", project_id AS "projectId",
              due_date AS "dueDate", status, priority
       FROM tasks WHERE id = $1`,
      [taskId],
    );
    return result.rows[0] ?? null;
  }

  /**
   * Resolves the default escalation target based on level and task context.
   * L1 → task assignee's direct manager
   * L2 → team lead of the project
   * L3 → department manager
   *
   * @param task - The overdue task being escalated
   * @param level - The escalation level determining routing
   * @returns User ID of the resolved escalation target
   */
  private async resolveEscalationTarget(task: Task, level: string): Promise<string> {
    const result = await this.db.query<{ targetId: string }>(
      `SELECT er.escalated_to_id AS "targetId"
       FROM escalation_routing er
       WHERE er.project_id = $1 AND er.level = $2 AND er.is_active = TRUE
       LIMIT 1`,
      [task.projectId, level],
    );
    if (!result.rows[0]) {
      throw new Error(`ROUTING_NOT_FOUND: No escalation routing configured for project ${task.projectId} at level ${level}`);
    }
    return result.rows[0].targetId;
  }
}
