// ─────────────────────────────────────────────────────────────
// Shared TypeScript types for Smart Task Escalation Engine
// ─────────────────────────────────────────────────────────────

export type TaskStatus = 'open' | 'in_progress' | 'completed' | 'escalated' | 'overdue';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type EscalationLevel = 'L1' | 'L2' | 'L3';
export type EscalationStatus = 'open' | 'acknowledged' | 'resolved' | 'closed';
export type NotificationChannel = 'email' | 'in_app' | 'webhook';
export type NotificationStatus = 'pending' | 'sent' | 'failed';
export type UserRole = 'admin' | 'manager' | 'team_lead' | 'member';

export interface Task {
  id: string;
  title: string;
  assigneeId: string;
  projectId: string;
  dueDate: Date;
  status: TaskStatus;
  priority: Priority;
  createdAt: Date;
  updatedAt: Date;
}

export interface Escalation {
  id: string;
  taskId: string;
  level: EscalationLevel;
  status: EscalationStatus;
  assigneeId: string;
  escalatedToId: string;
  reason: string;
  triggeredAt: Date;
  resolvedAt: Date | null;
  createdAt: Date;
}

export interface EscalationRule {
  id: string;
  name: string;
  priority: Priority;
  overdueThresholdHours: number;
  escalationLevel: EscalationLevel;
  notifyRoles: UserRole[];
  isActive: boolean;
  createdAt: Date;
}

export interface Notification {
  id: string;
  escalationId: string;
  recipientId: string;
  channel: NotificationChannel;
  status: NotificationStatus;
  sentAt: Date | null;
  createdAt: Date;
}

export interface NotificationPayload {
  recipientId: string;
  channel: NotificationChannel;
  subject: string;
  body: string;
  taskId: string;
  escalationId: string;
}

export interface AuditEntry {
  id: string;
  entityType: 'task' | 'escalation' | 'notification';
  entityId: string;
  action: string;
  performedBy: string;
  metadata: Record<string, unknown>;
  timestamp: Date;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  roles: UserRole[];
}

export interface CreateEscalationInput {
  taskId: string;
  reason: string;
  level: EscalationLevel;
  escalatedToId?: string;
}

export interface UpdateEscalationStatusInput {
  status: EscalationStatus;
  resolutionNote?: string;
}

export interface EscalationHistoryFilters {
  status?: EscalationStatus;
  level?: EscalationLevel;
  taskId?: string;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/**
 * Valid escalation status transitions.
 * Represents the allowed next states from a given current state.
 */
export const VALID_STATUS_TRANSITIONS: Record<EscalationStatus, EscalationStatus[]> = {
  open: ['acknowledged', 'closed'],
  acknowledged: ['resolved', 'closed'],
  resolved: ['closed'],
  closed: [],
};

/**
 * Roles permitted to create or update escalations.
 */
export const ESCALATION_WRITE_ROLES: UserRole[] = ['admin', 'manager', 'team_lead'];

/**
 * Roles permitted to trigger manual notifications.
 */
export const NOTIFICATION_TRIGGER_ROLES: UserRole[] = ['admin', 'manager'];
