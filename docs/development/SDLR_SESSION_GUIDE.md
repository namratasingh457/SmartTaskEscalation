# SDLR Development Session Guide
# Smart Task Escalation Engine

> **SDLR** = Software Development Lifecycle Ritual.
> This single document consolidates every step a developer must follow at the start of, during,
> and at the end of a working session — covering context loading, planning file usage,
> MCP server activation, task identification, and AI prompt strategy.

---

## Table of Contents

1. [What is the SDLR?](#1-what-is-the-sdlr)
2. [Context Loading](#2-context-loading)
3. [Planning File Usage](#3-planning-file-usage)
4. [MCP Server Activation](#4-mcp-server-activation)
5. [Task Identification](#5-task-identification)
6. [AI Prompt Strategy](#6-ai-prompt-strategy)
7. [End-of-Session Ritual](#7-end-of-session-ritual)
8. [Full Session Flow Diagram](#8-full-session-flow-diagram)

---

## 1. What is the SDLR?

The SDLR is a **repeatable, structured ritual** applied at the start of every coding session.
Its purpose is to give the AI coding agent (GitHub Copilot / Claude) maximum grounded context
before any code is generated — replacing hallucinated assumptions with real, file-sourced facts.

```
Without SDLR:  AI generates generic, disconnected code that misses project conventions.
With SDLR:     AI generates targeted, type-safe code that matches the codebase exactly.
```

The SDLR operates across three phases:

| Phase | Name | Purpose |
|-------|------|---------|
| **Phase 5** | Architecture | Design + planning documents created |
| **Phase 6** | Code Generation | AI-assisted implementation with MCP context |
| **Phase 7** | Code Review | AI + human review, test coverage, PR |

---

## 2. Context Loading

Context loading is the process of making sure the AI agent has the right files in its working
memory **before** the first prompt is submitted.

### What to load

```
1. README.md          → Project overview, tech stack, quickstart
2. PLAN.md            → Full task list with acceptance criteria
3. STATUS.md          → What is done, what is in progress, blockers
4. src/backend/types/index.ts   → All shared TypeScript types and constants
5. The service file for the module being worked on
6. The corresponding test file (if it exists)
7. docs/architecture/api-schema.yaml  → The OpenAPI contract for the endpoint
```

### Why this order matters

```
README  →  understand the system's purpose and constraints
PLAN    →  know exactly which task is next and what "done" looks like
STATUS  →  avoid re-implementing completed work or hitting known blockers
types   →  ground the AI on the actual data shapes in the codebase
service →  give the AI a pattern reference before asking it to extend it
tests   →  the AI can see what assertions already exist and avoid breaking them
schema  →  constrain request/response shapes to the agreed API contract
```

### Context loading checklist

```
[ ] README.md opened and reviewed
[ ] PLAN.md opened — next unchecked task identified
[ ] STATUS.md opened — no active blockers
[ ] src/backend/types/index.ts open in editor
[ ] Module service file open in editor
[ ] Module test file open in editor
[ ] api-schema.yaml section for the endpoint reviewed
```

---

## 3. Planning File Usage

Three files govern every session. Each has a distinct role:

### `README.md` — Capability Overview

**Purpose:** High-level orientation. Answers "what does this system do and how do I run it?"

**When to read:** At the start of every session, especially after a break of more than a day.

**What it contains:**
- System purpose and key capabilities
- Tech stack summary
- Local setup and quickstart commands
- Environment variable reference

**Rule:** ≤ 800 words. Never add implementation detail here.

---

### `PLAN.md` — Task Checklist

**Purpose:** The single source of truth for what must be built.

**When to read:** Every session, before writing any code.

**Structure:**
```markdown
## Phase 6 — Code Generation

### Task 7: Escalation Creation Module
- [ ] Implement createEscalation() with conflict check
- [ ] Implement detectOverdueTasks() with FOR UPDATE SKIP LOCKED
- [ ] Unit tests: happy path + 2 failure cases
- [ ] Coverage ≥ 80%

Acceptance Criteria: All unit tests pass; no TypeScript errors.
Dependencies: Task 4 (types) and Task 6 (DB schema) must be complete.
```

**Rules:**
- Tasks are checked off `[x]` only when all acceptance criteria are met
- Never skip a task — dependencies must be complete before proceeding
- ≤ 2,000 words total

---

### `STATUS.md` — Current State

**Purpose:** A living snapshot of project health. Updated at the end of every session.

**When to read:** Start of session (to pick up where you left off).

**When to update:** End of session (move items from "In Progress" to "Completed").

**Structure:**
```markdown
## Completed      ← items fully done, tests passing
## In Progress    ← items started but not yet meeting acceptance criteria
## Blockers       ← dependencies or environment issues preventing progress
## Next Actions   ← the 2–3 specific actions for the next session
```

**Rule:** ≤ 400 words. Keep it scannable.

---

## 4. MCP Server Activation

MCP (Model Context Protocol) servers give the AI agent **real-time, grounded access** to your
codebase, database, and infrastructure — replacing guesswork with actual data.

### How MCP activation works

```
1. VS Code / Copilot reads .vscode/mcp.json (workspace) or settings.json (user)
2. VS Code spawns each MCP server as a child process (stdio transport)
3. A JSON-RPC handshake occurs: host sends initialize → server replies with its capabilities
4. The server's tools appear in Copilot's available tool list
5. During a prompt, Copilot calls a tool → server executes → result returned to the model
6. On workspace close, all MCP server processes are terminated
```

### MCP servers used in this project

| Server | Command | What the AI gains |
|--------|---------|-------------------|
| `@modelcontextprotocol/server-filesystem` | `npx ... ./src` | Read/write source files; navigate the codebase without guessing paths |
| `@modelcontextprotocol/server-postgres` | `npx ... postgresql://localhost:5432/stee_dev` | Introspect live DB schema; validate queries against real column names |
| `@modelcontextprotocol/server-github` | `npx ...` | Read issues, PRs, commit history; link code to user stories |
| `@playwright/mcp` | `npx ...` | Drive browser E2E tests; capture screenshots as evidence |
| `@aws-mcp/server` | `npx ...` | Interact with SES, SQS, RDS; verify cloud state without the console |
| `@modelcontextprotocol/server-memory` | `npx ...` | Persist decisions across prompts within a session |

### Activation commands (run before opening Copilot)

```bash
# Filesystem — source file access
npx @modelcontextprotocol/server-filesystem ./src &

# PostgreSQL — live schema introspection
npx @modelcontextprotocol/server-postgres postgresql://localhost:5432/stee_dev &

# GitHub — repo, issues, PR history
npx @modelcontextprotocol/server-github &

# Session memory — retain decisions across prompts
npx @modelcontextprotocol/server-memory &
```

### Activation checklist

```
[ ] filesystem MCP running  (verify: ls ./src returns file list via MCP)
[ ] postgres MCP running    (verify: schema query returns escalations table)
[ ] github MCP running      (verify: current branch is readable)
[ ] memory MCP running      (verify: no stale session notes from last session)
```

### What MCP changes about AI output quality

| Without MCP | With MCP |
|-------------|----------|
| AI guesses table/column names | AI reads real column names from `stee_dev` schema |
| AI invents file paths | AI navigates actual directory tree |
| AI re-asks about types | AI reads `src/backend/types/index.ts` directly |
| AI loses context between prompts | Memory server retains decisions across the session |

---

## 5. Task Identification

Every session targets **exactly one task** from `PLAN.md`. This keeps AI output focused and
prevents partial implementations spread across multiple sessions.

### How to identify the active task

```
1. Open PLAN.md
2. Find the first unchecked task [ ] in the current phase
3. Confirm all listed dependencies are checked [x]
4. Read the acceptance criteria in full
5. Write the task number and title at the top of your prompt
```

### Task anatomy in PLAN.md

```markdown
### Task 8: getEscalationHistory with pagination
- [ ] Implement paginated query with COUNT(*) + OFFSET
- [ ] Support filters: status, level, taskId, from, to
- [ ] Return PaginatedResult<Escalation> matching API schema
- [ ] Unit tests: happy path, status filter, totalPages calculation

Acceptance Criteria: All 3 unit tests pass; branch coverage ≥ 80%.
Dependencies: Task 7 (createEscalation) complete.
```

### Dependency verification

Before starting a task, confirm its dependencies:
```
Task has dependency on Task 7?
  → Open PLAN.md, confirm Task 7 shows [x] on all sub-items
  → Open STATUS.md, confirm Task 7 appears in "Completed"
  → Run: npm test -- --testPathPattern="escalation" to confirm tests pass
```

### Task identification checklist

```
[ ] Task number noted: ____
[ ] Task title noted: ____
[ ] Acceptance criteria written down or copied to prompt
[ ] All dependency tasks confirmed [x] in PLAN.md
[ ] Tests for dependency tasks confirmed passing
```

---

## 6. AI Prompt Strategy

A well-structured prompt produces targeted, correct, first-pass code.
A vague prompt produces generic code that requires heavy revision.

### The four-part prompt structure

Every generation prompt follows this template:

```
CONTEXT:
  "I am working on [task title] in the Smart Task Escalation Engine.
   Stack: Node.js + TypeScript + PostgreSQL (pg library). Modular monolith in src/backend/.
   The MCP filesystem server has indexed ./src — you can read any file directly."

CONSTRAINT:
  "Follow the existing pattern in [reference file, e.g. detectOverdueTasks() in escalation.service.ts].
   Use parameterized pg queries only — no string concatenation.
   Throw typed error strings: [ERROR_CODE]: description."

TASK:
  "Implement [exact function name](input: [TypeName], actorId: string): Promise<[ReturnType]>
   Requirements from PLAN.md Task [N] acceptance criteria:
   1. [requirement 1]
   2. [requirement 2]
   ..."

OUTPUT FORMAT:
  "Return TypeScript function body only.
   Include JSDoc on the method.
   Do not include test file or imports — I will add those separately."
```

### Prompt quality checklist

```
[ ] Prompt names the exact function to implement
[ ] Prompt references a specific file as the pattern (not "follow best practices")
[ ] Prompt lists numbered acceptance criteria from PLAN.md
[ ] Prompt specifies the output format (function body / full class / test file)
[ ] Prompt mentions the pg library and parameterized queries constraint
[ ] Prompt lists the exact typed error strings to throw
```

### Fix prompt structure (when tests fail)

When a test fails after generation, submit a fix prompt:

```
FAILING TEST:
  "[test name]"
  Expected: [expected value]
  Received: [actual value]

CURRENT IMPLEMENTATION (the relevant lines):
  [paste 5–10 lines around the bug]

FIX:
  [describe the single change needed, e.g. "if input.escalatedToId is provided,
   skip the resolveEscalationTarget() call"]

OUTPUT: Return the corrected line(s) only.
```

### Prompt anti-patterns to avoid

| Anti-pattern | Why it fails | Instead |
|---|---|---|
| "Write a service for escalations" | No constraints → generates wrong patterns | Name the exact function and list acceptance criteria |
| "Follow best practices" | Subjective → AI invents its own patterns | Reference the specific file to follow |
| "Generate the whole module" | Too large → hard to review, likely misses edge cases | One function per prompt |
| Pasting the whole codebase | Dilutes focus → AI loses the task | Paste only the relevant 10–20 lines |
| Accepting AI output without review | Silent bugs, missing edge cases | Always run `npm test` before committing |

---

## 7. End-of-Session Ritual

```
[ ] npm test -- --coverage passes (or failures logged in STATUS.md as blockers)
[ ] PLAN.md updated — completed sub-tasks checked [x]
[ ] STATUS.md updated — "In Progress" items moved to "Completed" or "Blockers"
[ ] STATUS.md "Next Actions" updated with the 2–3 specific next steps
[ ] MCP server processes stopped (Ctrl+C or kill the terminal)
[ ] git commit -m "feat(STEE-[N]): [task title]" pushed to feature branch
```

---

## 8. Full Session Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│  SESSION START                                                        │
│                                                                       │
│  1. CONTEXT LOADING                                                   │
│     Open: README → PLAN → STATUS → types → service → tests → schema  │
│                                                                       │
│  2. MCP ACTIVATION                                                    │
│     Start: filesystem | postgres | github | memory                    │
│                                                                       │
│  3. TASK IDENTIFICATION                                               │
│     PLAN.md → first unchecked [ ] task → verify dependencies [x]     │
│                                                                       │
│  4. AI PROMPT (CONTEXT + CONSTRAINT + TASK + OUTPUT FORMAT)          │
│     Submit to GitHub Copilot / Claude                                 │
│              │                                                        │
│              ▼                                                        │
│  5. REVIEW GENERATED CODE                                             │
│     Does it compile? Matches acceptance criteria? Follows patterns?   │
│              │                                                        │
│         ┌───┴────┐                                                    │
│         │        │                                                    │
│        YES       NO → Submit FIX PROMPT → loop back                  │
│         │                                                             │
│         ▼                                                             │
│  6. RUN TESTS                                                         │
│     npm test -- --coverage                                            │
│              │                                                        │
│         ┌───┴────┐                                                    │
│         │        │                                                    │
│       PASS      FAIL → Log in STATUS.md, submit fix prompt, loop     │
│         │                                                             │
│         ▼                                                             │
│  7. END-OF-SESSION RITUAL                                             │
│     Update PLAN.md + STATUS.md → git commit → stop MCP servers       │
│                                                                       │
│  SESSION END                                                          │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Related Documents

| Document | Location | Purpose |
|----------|----------|---------|
| Session Ritual Checklist | `docs/development/SESSION_RITUAL.md` | Quick per-step checklist |
| Agentic Loop Example | `docs/development/AGENTIC_LOOP.md` | End-to-end worked example for one task |
| AI Coding Workflow | `docs/development/AI_CODING_WORKFLOW.md` | Actual prompts and generated output samples |
| Architecture | `docs/architecture/ARCHITECTURE.md` | System design reference |
| API Schema | `docs/architecture/api-schema.yaml` | OpenAPI 3.0.3 contract |
