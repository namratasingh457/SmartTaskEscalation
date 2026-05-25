# PLAN.md — Smart Task Escalation Engine

## Implementation Plan

> **SDLR Phase:** 5 (Architecture) → 6 (Code Generation) → 7 (Code Review)
> **Stack:** React + Next.js | Node.js | PostgreSQL | Playwright | AWS

---

## Active MCP Servers

| MCP Server | Purpose | Benefit to AI Coding Agents |
|---|---|---|
| `@modelcontextprotocol/server-postgres` | Query PostgreSQL schema, run migrations | Agents auto-generate type-safe DB queries and migration scripts |
| `@modelcontextprotocol/server-filesystem` | Read/write project source files | Agents navigate codebase, create modules, and update configs autonomously |
| `@modelcontextprotocol/server-github` | Access repo, PRs, issues, commits | Agents link code changes to user stories, read PR comments, trigger reviews |
| `@playwright/mcp` | Drive browser-based E2E tests | Agents execute UI test flows and capture screenshots for evidence |
| `@aws-mcp/server` | Interact with AWS services (SES, SQS, RDS) | Agents provision infrastructure, send test notifications, verify cloud state |
| `@modelcontextprotocol/server-memory` | Store and recall session context | Agents retain task state, avoid re-reading files, and persist decisions |

---

## Phase 5 — Architecture

### Task 1: Architecture Design Document
- [x] System overview written
- [x] Modular monolith structure documented
- [x] Data flow diagram described
- [x] Frontend ↔ Backend interaction defined
- [x] Authentication approach (JWT + Cognito) documented
- [x] Database entities listed
- [x] External integrations catalogued (AWS SES, SQS)
- [x] Build vs Buy decisions justified

**Acceptance Criteria:** `docs/architecture/ARCHITECTURE.md` exists with all 8 mandatory sections.

---

### Task 2: Planning Files
- [x] `README.md` — capability overview, setup, quickstart (≤ 800 words)
- [x] `PLAN.md` — task checklist, acceptance criteria, MCP servers (≤ 2,000 words)
- [x] `STATUS.md` — completed, in-progress, blockers, next actions (≤ 400 words)

**Acceptance Criteria:** All three files exist, word counts respected, structure matches SDLR standards.

---

### Task 3: MCP Server Selection
- [x] MCP servers identified for all stack layers
- [x] Purpose documented per server
- [x] Benefit to AI coding agents explained
- [x] Active MCP Servers section added to PLAN.md

**Acceptance Criteria:** Minimum 5 MCP servers listed with justification.

---

### Task 4: ARB Checklist
- [x] Security considerations validated
- [x] Scalability reviewed
- [x] API consistency checked
- [x] Documentation completeness confirmed
- [x] Build vs Buy rationale documented
- [x] MCP coverage assessed
- [x] Planning file completeness verified

**Acceptance Criteria:** `docs/architecture/ARB_CHECKLIST.md` with all 7 categories, each item marked pass/fail/risk.

---

### Task 5: API Schema Design
- [x] `POST /api/escalations` — create escalation
- [x] `GET /api/escalations/history` — fetch escalation history
- [x] `PATCH /api/escalations/:id/status` — update escalation status
- [x] `POST /api/escalations/:id/notify` — trigger notification

**Acceptance Criteria:** `docs/architecture/api-schema.yaml` is valid OpenAPI 3.0.3 with request/response schemas for all 4 endpoints.

---

## Phase 6 — Agentic Code Generation

### Task 6: Development Session Ritual
- [x] Context loading steps documented
- [x] Planning file usage described
- [x] MCP activation sequence defined
- [x] Task identification process described
- [x] AI prompt strategy recorded
- [x] Repeatable session checklist created

**Acceptance Criteria:** `docs/development/SESSION_RITUAL.md` exists with a numbered checklist reproducible by any developer.

---

### Task 7: AI Coding Workflow
- [x] Escalation creation module implemented (`src/backend/escalation/`)
- [x] Notification service implemented (`src/backend/notification/`)
- [x] Escalation audit logger implemented (`src/backend/audit/`)
- [x] Folder structure matches architecture design
- [x] AI prompts used documented in `docs/development/AI_CODING_WORKFLOW.md`
- [x] Generated output samples included

**Acceptance Criteria:** All three modules exist with TypeScript source, exported functions, and inline documentation.

---

### Task 8: Agentic Development Loop
- [x] Load Context step demonstrated
- [x] Generate Code step demonstrated
- [x] Run Tests step demonstrated
- [x] Fix Failures step demonstrated
- [x] Commit Changes step demonstrated
- [x] PLAN.md update step demonstrated
- [x] STATUS.md update step demonstrated

**Acceptance Criteria:** `docs/development/AGENTIC_LOOP.md` contains logs/screenshots for each of the 7 loop steps.

---

### Task 9: Unit Tests
- [x] Escalation validation tests (`tests/unit/escalation.test.ts`)
- [x] Role permission logic tests (`tests/unit/auth.test.ts`)
- [x] Notification trigger logic tests (`tests/unit/notification.test.ts`)
- [x] Audit logging tests (`tests/unit/audit.test.ts`)
- [x] 80%+ test coverage enforced
- [x] Arrange → Act → Assert pattern used throughout
- [x] All tests deterministic (no random/time-dependent data without mocking)

**Acceptance Criteria:** `npm test` passes with ≥ 80% coverage report. Zero flaky tests.

---

### Task 10: Inline Documentation
- [x] Complex functions annotated with JSDoc
- [x] API integrations explained with parameter descriptions
- [x] Non-obvious logic includes "why" comments
- [x] Data transformation flows documented
- [x] Well-documented vs poorly-documented contrast shown in `docs/development/AI_CODING_WORKFLOW.md`

**Acceptance Criteria:** All exported functions in `src/backend/` have JSDoc. `AI_CODING_WORKFLOW.md` includes contrast example.

---

## Phase 7 — Automated Code Review

### Task 11: Pull Request Document
- [x] PR title defined
- [x] Linked user stories listed
- [x] Scope summary written
- [x] Testing notes included
- [x] Known limitations documented
- [x] PR scoped to single feature set

**Acceptance Criteria:** `docs/review/PR_DOCUMENT.md` exists and follows SDLR PR standards.

---

### Task 12: CodeRabbit Review Simulation
- [x] Security issue simulated + resolved
- [x] Missing edge case simulated + resolved
- [x] Duplicate code simulated + resolved
- [x] Missing tests simulated + resolved
- [x] Performance concern simulated + resolved
- [x] Each comment has: developer response + resolution action + justification

**Acceptance Criteria:** `docs/review/CODERABBIT_REVIEW.md` contains 5 review threads with full resolution documentation.

---

## Dependency Map

```
Task 1 → Task 4 (architecture drives implementation)
Task 2 → All tasks (planning files updated continuously)
Task 3 → Task 6 (MCP servers activated in dev session)
Task 5 → Task 7 (API schema guides controller implementation)
Task 7 → Task 9 (source code enables unit tests)
Task 9 → Task 11 (test results referenced in PR)
Task 11 → Task 12 (PR document reviewed by CodeRabbit)
```
