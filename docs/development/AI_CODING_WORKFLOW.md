# AI Coding Workflow
# Smart Task Escalation Engine — Phase 6

---

## Overview

This document describes the AI-assisted development workflow used to build the escalation engine,
including the exact prompts submitted to GitHub Copilot / Claude, the generated output samples,
and a contrast between well-documented and poorly-documented code.

---

## Module 1 — Escalation Creation Module

### AI Prompt Used
```
Context: Smart Task Escalation Engine. TypeScript + Node.js + PostgreSQL.
Stack follows modular monolith pattern in src/backend/.

Task: Implement EscalationService.createEscalation(input, actorId).
- Check for existing open escalation (conflict check)
- Fetch the task from DB
- Resolve escalation target via routing table
- INSERT escalation record
- UPDATE task status to 'escalated'
- Queue notification via NotificationService.queueNotification()
- Write audit log via AuditService.log()
- Return the created Escalation object

Constraints:
- Use parameterized pg queries only (no string concatenation)
- Throw typed errors: ESCALATION_CONFLICT, TASK_NOT_FOUND, ROUTING_NOT_FOUND
- Add JSDoc to all methods
- Reference pattern: existing detectOverdueTasks() in the same service

Output: TypeScript function body only (no test file).
```

### Generated Output Sample
```typescript
// AI generated this skeleton, developer reviewed and integrated:
async createEscalation(input: CreateEscalationInput, actorId: string): Promise<Escalation> {
  const existing = await this.findOpenEscalationByTaskId(input.taskId);
  if (existing) throw new Error('ESCALATION_CONFLICT: ...');
  // ... (see escalation.service.ts for full implementation)
}
```

### Developer Review Notes
- AI correctly used parameterized queries and typed errors
- AI missed the `FOR UPDATE SKIP LOCKED` pattern on the conflict check — added manually
- AI generated JSDoc that was accurate and sufficient — accepted as-is

---

## Module 2 — Notification Service

### AI Prompt Used
```
Context: Smart Task Escalation Engine. NotificationService in src/backend/notification/.

Task: Implement NotificationService.processNotification(notificationId, payload).
- Route to sendEmail(), sendInAppNotification(), or sendWebhook() based on channel
- On success: UPDATE notifications SET status='sent'
- On failure: UPDATE notifications SET status='failed', re-throw error
- Write audit log in both cases via AuditService.log()

Constraints:
- Use a delivery map (Record<channel, function>) not a switch statement
- Throw UNSUPPORTED_CHANNEL for unknown channels
- Use fetch() for webhook delivery (Node 18+)
- Add JSDoc to all private and public methods

Output: Full TypeScript class body.
```

### Generated Output Sample
```typescript
// AI generated the delivery map pattern as requested:
private async deliverByChannel(payload: NotificationPayload): Promise<void> {
  const deliveryMap: Record<NotificationChannel, () => Promise<void>> = {
    email: () => this.sendEmail(payload),
    in_app: () => this.sendInAppNotification(payload),
    webhook: () => this.sendWebhook(payload),
  };
  const deliver = deliveryMap[payload.channel];
  if (!deliver) throw new Error(`UNSUPPORTED_CHANNEL: ...`);
  await deliver();
}
```

### Developer Review Notes
- Pattern exactly matched the constraint — no changes needed
- AI used `any` type for the fetch response check — replaced with `response.ok` boolean check
- Webhook URL resolution query was missing — added `resolveWebhookUrl()` helper

---

## Module 3 — Audit Logger

### AI Prompt Used
```
Context: Smart Task Escalation Engine. AuditService in src/backend/audit/.

Task: Implement AuditService.log() and AuditService.getRecentActivity().
- log(): INSERT into audit_logs using db clock (NOW()), serialize metadata as JSON
- getRecentActivity(limit): cap at 200 to prevent unbounded memory usage

Constraints:
- audit_logs table has no UPDATE/DELETE permissions — do not add update/delete methods
- Generate a UUID per entry with uuidv4()
- Add JSDoc explaining the tamper-proof design intent

Output: Full TypeScript class.
```

### Generated Output Sample
```typescript
/**
 * AuditService writes immutable audit log entries...
 * The underlying table has no UPDATE or DELETE permissions...
 */
export class AuditService {
  async log(entry: Omit<AuditEntry, 'id' | 'timestamp'>): Promise<string> {
    const id = uuidv4();
    await this.db.query(`INSERT INTO audit_logs ...`, [...]);
    return id;
  }
}
```

### Developer Review Notes
- AI correctly modelled immutability via documentation and lack of mutation methods
- AI initially included an `updateAuditEntry()` method — removed as it violates the design intent
- Cap-at-200 logic was generated correctly

---

## Inline Documentation Contrast

### Well-Documented Function Example

```typescript
/**
 * Resolves the default escalation target based on level and task context.
 * L1 → task assignee's direct manager (from escalation_routing table)
 * L2 → team lead of the project
 * L3 → department manager
 *
 * Uses the escalation_routing table, not hardcoded user IDs, so routing
 * can be reconfigured at runtime without code changes.
 *
 * @param task   - The overdue task being escalated
 * @param level  - The escalation level ('L1', 'L2', or 'L3')
 * @returns      - User ID of the resolved escalation target
 * @throws       - ROUTING_NOT_FOUND if no active routing row exists for this project + level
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
```

**What makes this well-documented:**
- States the "why" (data-driven routing for runtime reconfiguration)
- Documents all three levels and their meaning
- `@param`, `@returns`, `@throws` cover the full contract
- Exception message includes enough context to debug without reading the code

---

### Poorly-Documented Function Example (Anti-Pattern)

```typescript
// bad: no JSDoc, cryptic variable names, magic number, no error context
private async getTarget(t: any, l: string): Promise<string> {
  const r = await this.db.query(`SELECT id FROM er WHERE pid=$1 AND lvl=$2 LIMIT 1`, [t.pid, l]);
  if (!r.rows[0]) throw new Error('not found');
  return r.rows[0].id;
}
```

**Why this is poor:**
- `t`, `l`, `r` provide no semantic meaning
- No JSDoc: caller cannot understand parameters, return value, or exceptions
- Error message `'not found'` cannot be caught by error code — breaks controller error handling
- `t.pid` assumes shape of `t` without type safety

---

## Folder Structure (Generated by AI Workflow)

```
src/backend/
├── escalation/
│   ├── escalation.controller.ts   # Express routes + ZodError handling
│   ├── escalation.service.ts      # Business logic + DB queries
│   └── escalation.validator.ts    # Zod schemas for all request bodies
├── notification/
│   └── notification.service.ts    # SQS queue + SES/in-app/webhook delivery
├── audit/
│   └── audit.service.ts           # Immutable INSERT-only audit logger
├── auth/
│   └── auth.middleware.ts         # JWT verify + requireRole RBAC
└── types/
    └── index.ts                   # Shared interfaces + constants
```
