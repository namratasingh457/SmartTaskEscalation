# Smart Task Escalation Engine

## Capability Overview

The **Smart Task Escalation Engine (STEE)** automatically detects overdue tasks and routes them through a configurable multi-level escalation pipeline. It integrates with task management systems to monitor deadlines, trigger targeted notifications, and escalate unresolved items to appropriate stakeholders based on role hierarchy, SLA thresholds, and configurable business rules.

**Core Capabilities:**
- Automated overdue task detection via scheduled polling (every 5 minutes)
- Multi-level escalation routing: L1 (assignee) → L2 (team lead) → L3 (manager)
- Real-time notification delivery via email, in-app alerts, and webhooks
- Full immutable audit trail for every escalation lifecycle event
- Role-Based Access Control (RBAC) for escalation management and resolution
- React/Next.js dashboard for real-time escalation visibility

---

## Business Objective

Reduce task SLA breach incidents by **40%** by replacing manual follow-up processes with an automated, rules-driven escalation system. The engine eliminates human oversight bottlenecks, ensures accountability at each escalation tier, and surfaces actionable metrics for leadership.

**Target KPIs:**
| Metric | Target |
|---|---|
| Mean Time to Escalate (MTTE) | < 5 min after SLA breach |
| Notification delivery latency | < 30 seconds |
| Audit log retention | 12 months |
| System uptime | 99.9% |
| Test coverage | ≥ 80% |

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Next.js 14 |
| Backend | Node.js 20 + Express 4 |
| Database | PostgreSQL 15 |
| Cache / Queue | Redis 7 |
| Testing | Jest 29 + Playwright |
| Cloud | AWS (SES, SQS, RDS, Cognito) |
| Auth | JWT + AWS Cognito |
| Language | TypeScript 5 |

---

## Dependencies

```bash
# Runtime requirements
node >= 20.0.0
postgresql >= 15.0
redis >= 7.0

# Backend NPM packages
express ^4.18.0
pg ^8.11.0
ioredis ^5.3.0
jsonwebtoken ^9.0.0
zod ^3.22.0
aws-sdk ^2.1500.0

# Frontend NPM packages
next ^14.0.0
react ^18.2.0
axios ^1.6.0
tailwindcss ^3.4.0

# Dev / Test
jest ^29.0.0
@playwright/test ^1.42.0
typescript ^5.3.0
```

---

## Setup Instructions

### 1. Clone & Install
```bash
git clone https://github.com/org/smart-task-escalation-engine.git
cd smart-task-escalation-engine
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Update .env with your PostgreSQL, Redis, and AWS credentials
```

### 3. Database Migration
```bash
npm run db:migrate
npm run db:seed     # optional: seed demo data
```

### 4. Start Development Server
```bash
npm run dev         # starts backend on :4000 + frontend on :3000
```

---

## Quickstart Guide

1. **Register / Login** → `POST /api/auth/login` returns a JWT
2. **Create a task** → `POST /api/tasks` with `dueDate` and `assigneeId`
3. **Configure escalation rules** → `POST /api/escalations/rules` (admin only)
4. **Let the engine run** — overdue detector polls every 5 minutes automatically
5. **View escalation history** → `GET /api/escalations/history`
6. **Open dashboard** → `http://localhost:3000/dashboard`

---

## Project Structure

```
smart-task-escalation-engine/
├── src/
│   ├── backend/
│   │   ├── escalation/       # Core escalation logic
│   │   ├── notification/     # Notification service (email/in-app/webhook)
│   │   ├── audit/            # Immutable audit logger
│   │   └── auth/             # JWT authentication middleware
│   └── frontend/             # Next.js application
├── tests/
│   └── unit/                 # Jest unit tests
├── docs/
│   ├── architecture/         # ARCHITECTURE.md, ARB checklist, API schema
│   ├── development/          # Session rituals, AI workflow, agentic loop
│   └── review/               # PR document, CodeRabbit review simulation
├── README.md
├── PLAN.md
└── STATUS.md
```

---

## Contributing

See [PLAN.md](PLAN.md) for the task checklist and acceptance criteria.
See [STATUS.md](STATUS.md) for active work, blockers, and next actions.
