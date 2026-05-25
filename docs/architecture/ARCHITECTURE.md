# Architecture Design — Smart Task Escalation Engine

**Version:** 1.0.0
**Date:** 2026-05-21
**Status:** Approved

---

## 1. System Overview

The Smart Task Escalation Engine (STEE) is a **modular monolith** backend service paired with a **Next.js** frontend. Its primary responsibility is to detect tasks that have exceeded their SLA deadline and automatically route them through a tiered escalation workflow until resolution is confirmed.

The system operates as an event-driven pipeline:

```
Overdue Detector (cron) → Escalation Engine → Notification Service → Audit Logger
                                    ↓
                            Dashboard (Next.js)
```

**Guiding principles:**
- Escalation rules are data-driven and configurable at runtime — no code changes needed to add new rules
- Every state transition is recorded immutably in the audit log
- No notification is fired without a corresponding audit entry (transactional guarantee)

---

## 2. Modular Monolith Structure

The backend is structured as a single deployable Node.js process with clearly bounded modules. Each module owns its own routes, service logic, and database access layer. Modules communicate via in-process function calls — no internal HTTP or message bus between modules.

```
src/backend/
├── escalation/
│   ├── escalation.controller.ts   # Route handlers
│   ├── escalation.service.ts      # Business logic
│   └── escalation.validator.ts    # Zod input schemas
├── notification/
│   └── notification.service.ts    # Email, in-app, webhook delivery
├── audit/
│   └── audit.service.ts           # Immutable event log writes
├── auth/
│   └── auth.middleware.ts         # JWT verification + RBAC
└── types/
    └── index.ts                   # Shared TypeScript interfaces
```

**Future migration path:** Each module boundary maps 1:1 to a potential microservice if scale demands it. The interface contracts (TypeScript types + API schema) remain stable.

---

## 3. Data Flow

### Overdue Task Detection (automated)
```
1. Cron job fires every 5 minutes
2. EscalationService.detectOverdueTasks() queries PostgreSQL for tasks
   WHERE dueDate < NOW() AND status NOT IN ('completed', 'escalated')
3. For each overdue task: EscalationService.createEscalation() is called
4. NotificationService.send() delivers alerts to assignee + team lead
5. AuditService.log() records the escalation creation event
6. Task status updated to 'escalated'
```

### Manual Escalation (user-triggered)
```
1. Authenticated user calls POST /api/escalations
2. auth.middleware validates JWT and checks role permissions
3. escalation.validator validates request body with Zod
4. escalation.service creates escalation record in PostgreSQL
5. notification.service queues notification via AWS SQS
6. audit.service logs the action with actor identity
7. 200 response with escalation object returned
```

---

## 4. Frontend ↔ Backend Interaction

| Concern | Approach |
|---|---|
| Communication protocol | REST over HTTPS |
| Authentication | JWT Bearer token in `Authorization` header |
| Data format | JSON (request + response) |
| Error format | `{ error: string, code: string, details?: object }` |
| API base URL | `/api/v1` |
| State management | React Query (server state) + Zustand (UI state) |
| Real-time updates | Polling every 30s (v1); WebSocket upgrade planned for v2 |

The Next.js frontend calls the backend API using `axios` with an interceptor that automatically attaches the JWT and handles 401 → redirect to login.

---

## 5. Authentication Approach

**Primary:** JSON Web Tokens (JWT) issued by **AWS Cognito**

- Access tokens expire in 1 hour; refresh tokens in 30 days
- `auth.middleware.ts` verifies the JWT signature using Cognito's public JWKS endpoint
- Claims extracted: `sub` (user ID), `cognito:groups` (roles)
- Roles supported: `admin`, `manager`, `team_lead`, `member`

**Authorization (RBAC):**
| Action | Roles Permitted |
|---|---|
| Create escalation | `admin`, `manager`, `team_lead` |
| Update escalation status | `admin`, `manager`, `team_lead` |
| View escalation history | All authenticated users |
| Trigger notification | `admin`, `manager` |
| Manage escalation rules | `admin` only |

---

## 6. Database Entities

```
tasks
  id            UUID PK
  title         VARCHAR(255) NOT NULL
  assignee_id   UUID FK → users.id
  project_id    UUID FK → projects.id
  due_date      TIMESTAMPTZ NOT NULL
  status        ENUM('open','in_progress','completed','escalated','overdue')
  priority      ENUM('low','medium','high','critical')
  created_at    TIMESTAMPTZ DEFAULT NOW()
  updated_at    TIMESTAMPTZ DEFAULT NOW()

escalations
  id              UUID PK
  task_id         UUID FK → tasks.id
  level           ENUM('L1','L2','L3')
  status          ENUM('open','acknowledged','resolved','closed')
  assignee_id     UUID FK → users.id
  escalated_to_id UUID FK → users.id
  reason          TEXT NOT NULL
  triggered_at    TIMESTAMPTZ DEFAULT NOW()
  resolved_at     TIMESTAMPTZ NULL
  created_at      TIMESTAMPTZ DEFAULT NOW()

notifications
  id              UUID PK
  escalation_id   UUID FK → escalations.id
  recipient_id    UUID FK → users.id
  channel         ENUM('email','in_app','webhook')
  status          ENUM('pending','sent','failed')
  sent_at         TIMESTAMPTZ NULL
  created_at      TIMESTAMPTZ DEFAULT NOW()

audit_logs
  id              UUID PK
  entity_type     VARCHAR(50) NOT NULL   -- 'task' | 'escalation'
  entity_id       UUID NOT NULL
  action          VARCHAR(100) NOT NULL  -- 'escalation.created', 'status.updated'
  performed_by    UUID FK → users.id
  metadata        JSONB
  timestamp       TIMESTAMPTZ DEFAULT NOW()

escalation_rules
  id                      UUID PK
  name                    VARCHAR(255) NOT NULL
  priority                ENUM('low','medium','high','critical')
  overdue_threshold_hours INTEGER NOT NULL
  escalation_level        ENUM('L1','L2','L3')
  notify_roles            TEXT[] NOT NULL
  is_active               BOOLEAN DEFAULT TRUE
  created_at              TIMESTAMPTZ DEFAULT NOW()
```

---

## 7. External Integrations

| System | Usage | SDK/Protocol |
|---|---|---|
| **AWS SES** | Outbound email notifications | `@aws-sdk/client-ses` |
| **AWS SQS** | Async notification queue (decouple send from API response) | `@aws-sdk/client-sqs` |
| **AWS RDS (PostgreSQL)** | Managed database hosting | `pg` driver |
| **AWS Cognito** | User authentication and JWT issuance | JWKS endpoint + `jsonwebtoken` |
| **Redis (ElastiCache)** | Rate limiting, caching escalation rule lookups | `ioredis` |

---

## 8. Build vs Buy Decisions

| Capability | Decision | Rationale |
|---|---|---|
| Authentication | **Buy** — AWS Cognito | MFA, OAuth2, user management out of the box; not a core differentiator |
| Email delivery | **Buy** — AWS SES | Reliability, deliverability, cost ($0.10/1000 emails) vs maintaining an SMTP server |
| Task queue | **Buy** — AWS SQS | Managed, durable, auto-scaling; operational overhead near zero |
| Database | **Buy** — AWS RDS | Automated backups, failover, patching; engineering time better spent on product |
| Escalation logic | **Build** | Proprietary business rules and configurable thresholds are core IP |
| Notification routing | **Build** | Multi-channel logic with custom retry behavior not available in off-the-shelf tools |
| Audit logging | **Build** | Compliance requirements demand custom immutability guarantees |
| Frontend dashboard | **Build** | UX is a competitive differentiator; no SaaS tool maps 1:1 to our domain model |
