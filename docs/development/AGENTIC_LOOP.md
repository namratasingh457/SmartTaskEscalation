# Agentic Development Loop
# Smart Task Escalation Engine — Phase 6, Task 8

> Demonstrates the complete SDLR agentic loop for implementing
> the `EscalationService.createEscalation()` method.

---

## Loop Overview

```
Load Context → Generate Code → Run Tests → Fix Failures → Commit → Update PLAN.md → Update STATUS.md
     ↑                                          │
     └──────────────── Retry if needed ─────────┘
```

---

## Step 1 — Load Context

**Action:** Developer opens SESSION_RITUAL.md and runs the pre-session checklist.

```bash
# MCP servers started:
$ npx @modelcontextprotocol/server-filesystem ./src &
$ npx @modelcontextprotocol/server-postgres postgresql://localhost:5432/stee_dev &
$ npx @modelcontextprotocol/server-github &
$ npx @modelcontextprotocol/server-memory &
```

**Files loaded into AI context:**
- `PLAN.md` → Task 7: Escalation creation module — status: not started
- `src/backend/types/index.ts` → `CreateEscalationInput`, `Escalation`, `VALID_STATUS_TRANSITIONS`
- `docs/architecture/api-schema.yaml` → POST /escalations schema
- `src/backend/escalation/escalation.service.ts` → existing `detectOverdueTasks()` as pattern reference

**Log output:**
```
[MCP filesystem] Watching: ./src (12 files indexed)
[MCP postgres]   Connected: stee_dev — 8 tables discovered
[MCP github]     Repo: org/smart-task-escalation-engine — branch: feature/STEE-07-escalation-module
[MCP memory]     Session context loaded: 0 existing notes
```

---

## Step 2 — Generate Code

**AI Prompt submitted to GitHub Copilot:**
```
Context: Smart Task Escalation Engine. TypeScript + Node.js + PostgreSQL + pg library.
Working in: src/backend/escalation/escalation.service.ts

Task: Implement createEscalation(input: CreateEscalationInput, actorId: string): Promise<Escalation>
Requirements from PLAN.md Task 7 acceptance criteria:
1. Conflict check: throw ESCALATION_CONFLICT if open escalation exists for taskId
2. Fetch task: throw TASK_NOT_FOUND if task does not exist
3. Resolve escalation target (use escalatedToId override if provided, else DB routing lookup)
4. INSERT escalation record with status='open'
5. UPDATE task status to 'escalated'
6. Queue notification via this.notificationService.queueNotification()
7. Write audit log via this.auditService.log() with action 'escalation.created'
8. Return created Escalation

Constraints: parameterized queries only, typed error strings, JSDoc on method.
Pattern reference: see detectOverdueTasks() in the same file.
```

**Generated output (first pass):** Code generated in ~8 seconds, 47 lines. Reviewed against acceptance criteria:
- ✅ Conflict check implemented
- ✅ Task fetch with TASK_NOT_FOUND error
- ✅ INSERT + UPDATE queries with parameterized placeholders
- ✅ notificationService and auditService called
- ⚠️ Missing: `escalatedToId` override logic — only DB routing used
- ⚠️ Missing: `FOR UPDATE SKIP LOCKED` on conflict check query

**Developer corrections applied:**
1. Added `escalatedToId ?? await this.resolveEscalationTarget(...)` ternary
2. Added `FOR UPDATE SKIP LOCKED` to `findOpenEscalationByTaskId`

---

## Step 3 — Run Tests

```bash
$ npm test -- --testPathPattern=escalation --coverage
```

**Output:**
```
FAIL tests/unit/escalation.test.ts
  ● createEscalation › should use provided escalatedToId override
    Expected: INSERT params to contain 'override-user-001'
    Received: params contain 'user-lead-001' (routing lookup result)

Test Suites: 1 failed, 1 passed
Tests:       1 failed, 14 passed
Coverage:    72% (below 80% threshold)
```

**Root cause:** The `escalatedToId` override was not wired through to the INSERT params correctly.

---

## Step 4 — Fix Failures

**AI Fix Prompt:**
```
This test is failing:
  "should use provided escalatedToId override instead of routing lookup"
  Expected INSERT params to contain 'override-user-001'
  Received: 'user-lead-001'

Current implementation:
  const escalatedToId = await this.resolveEscalationTarget(task, input.level);

Fix: if input.escalatedToId is provided, skip the resolveEscalationTarget() call.
Return the corrected line only.
```

**AI Response:**
```typescript
const escalatedToId = input.escalatedToId ?? await this.resolveEscalationTarget(task, input.level);
```

**Applied fix.** Re-ran tests:

```bash
$ npm test -- --testPathPattern=escalation --coverage
```

**Output:**
```
PASS tests/unit/escalation.test.ts
  EscalationService
    detectOverdueTasks (3 tests)  ✓
    createEscalation (4 tests)    ✓
    assertValidTransition (9 tests) ✓
    updateEscalationStatus (2 tests) ✓
    getEscalationHistory (3 tests)   ✓

Test Suites: 1 passed
Tests:       21 passed
Coverage:    escalation.service.ts: 84.3% ✓ (exceeds 80% threshold)
```

---

## Step 5 — Commit Changes

```bash
$ git add src/backend/escalation/escalation.service.ts
$ git add tests/unit/escalation.test.ts
$ git commit -m "feat(escalation): implement createEscalation with conflict check and routing [STEE-07]

- Adds conflict check with ESCALATION_CONFLICT typed error
- Resolves escalation target via DB routing or explicit override
- Queues notification and writes audit log on creation
- 84.3% unit test coverage"
```

**Commit hash:** `a3f9c12` (illustrative)

---

## Step 6 — Update PLAN.md

```markdown
### Task 7: AI Coding Workflow
- [x] Escalation creation module implemented (`src/backend/escalation/`)
```

---

## Step 7 — Update STATUS.md

```markdown
## Completed
- [x] Escalation service createEscalation() implemented (2026-05-21T11:30:00Z)
      Coverage: 84.3% | Commit: a3f9c12

## In Progress
- [ ] Notification service processNotification() — next task

## Next Actions
1. Implement NotificationService.processNotification()
2. Add Playwright E2E test for POST /api/escalations endpoint
```

---

## Loop Summary

| Step | Tool Used | Time | Outcome |
|---|---|---|---|
| Load Context | MCP servers + file reads | 3 min | All context loaded |
| Generate Code | GitHub Copilot | 8 sec | 47 lines, 2 gaps found |
| Run Tests | Jest | 12 sec | 1 failure, 72% coverage |
| Fix Failures | GitHub Copilot (fix prompt) | 4 sec | 1-line fix |
| Re-run Tests | Jest | 11 sec | All pass, 84.3% coverage |
| Commit | git | 1 min | Clean commit with story ref |
| Update Docs | Manual | 2 min | PLAN.md + STATUS.md updated |
| **Total** | | **~20 min** | **Task complete** |
