# Active MCP Servers
# Smart Task Escalation Engine

> MCP (Model Context Protocol) servers give AI coding agents grounded, real-time access to your
> codebase, database, repository, and cloud infrastructure — replacing hallucinated assumptions
> with verified, live data.

---

## Server Registry

### 1. `@modelcontextprotocol/server-filesystem`

| Field | Detail |
|-------|--------|
| **Transport** | stdio (local child process) |
| **Scope** | `./src` directory tree |
| **Activation** | `npx @modelcontextprotocol/server-filesystem ./src` |

**Purpose**
Provides the AI agent with direct read/write access to the project's source files. The agent can
list directories, read any file by path, create new files, and apply edits — without the developer
having to paste code into the chat manually.

**Benefit to AI Coding Agents**
- Navigates the actual directory tree instead of guessing file paths
- Reads existing service files as pattern references before generating new code
- Creates new modules, config files, and test stubs directly in the correct location
- Detects naming conventions (`camelCase` methods, `kebab-case` files) from real files

---

### 2. `@modelcontextprotocol/server-postgres`

| Field | Detail |
|-------|--------|
| **Transport** | stdio (local child process) |
| **Scope** | `postgresql://localhost:5432/stee_dev` |
| **Activation** | `npx @modelcontextprotocol/server-postgres postgresql://localhost:5432/stee_dev` |

**Purpose**
Connects the AI agent to the live PostgreSQL development database. The agent can introspect
table schemas, column names, data types, indexes, and constraints — and validate SQL queries
before they are written into source files.

**Benefit to AI Coding Agents**
- Generates parameterized queries using real column names (e.g. `triggered_at`, not `createdAt`)
- Detects missing indexes and suggests query optimisations grounded in the actual schema
- Validates migration scripts against the live schema before they are applied
- Auto-generates TypeScript types that match the exact DB column types

---

### 3. `@modelcontextprotocol/server-github`

| Field | Detail |
|-------|--------|
| **Transport** | stdio (local child process) |
| **Scope** | `org/smart-task-escalation-engine` repository |
| **Activation** | `npx @modelcontextprotocol/server-github` |

**Purpose**
Gives the AI agent access to the GitHub repository: issues, pull requests, commit history,
branch names, and PR review comments. The agent can link code changes to specific user stories
and read open review feedback without the developer copying it into chat.

**Benefit to AI Coding Agents**
- Links every code change to the corresponding GitHub issue or user story
- Reads PR review comments and applies suggested fixes autonomously
- Checks commit history to avoid re-implementing already-merged work
- Generates commit messages and PR descriptions grounded in actual issue titles

---

### 4. `@playwright/mcp`

| Field | Detail |
|-------|--------|
| **Transport** | stdio (local child process) |
| **Scope** | Chromium browser (headed or headless) |
| **Activation** | `npx @playwright/mcp` |

**Purpose**
Allows the AI agent to drive a real browser during E2E test execution. The agent can navigate
pages, click elements, fill forms, assert visible text, and capture screenshots — all without
the developer manually running the test suite.

**Benefit to AI Coding Agents**
- Executes Playwright E2E test flows and reports pass/fail results in real time
- Captures screenshots at failure points, providing visual evidence of regressions
- Generates new test scripts by observing live application behaviour
- Validates that the Next.js dashboard renders correctly after a code change

---

### 5. `@aws-mcp/server`

| Field | Detail |
|-------|--------|
| **Transport** | stdio (local child process) |
| **Scope** | AWS account (region: `us-east-1`) — SES, SQS, RDS |
| **Activation** | `npx @aws-mcp/server` |

**Purpose**
Connects the AI agent to AWS services used by the escalation engine. The agent can send test
emails via SES, inspect SQS queue depth, query RDS instances, and verify cloud-side state —
without the developer switching to the AWS Console.

**Benefit to AI Coding Agents**
- Verifies that SES sender identities are confirmed before generating email-send code
- Reads live SQS queue attributes to validate notification delivery assumptions
- Checks RDS instance status and connection limits before writing DB pool configuration
- Provisions test resources (e.g. SQS queues) needed for integration test scenarios

---

### 6. `@modelcontextprotocol/server-memory`

| Field | Detail |
|-------|--------|
| **Transport** | stdio (local child process) |
| **Scope** | Current session (cleared on workspace close) |
| **Activation** | `npx @modelcontextprotocol/server-memory` |

**Purpose**
Provides the AI agent with a persistent key-value store scoped to the current session. The agent
can write decisions, file locations, and intermediate results to memory and recall them in later
prompts — preserving context across a multi-step session without re-reading files.

**Benefit to AI Coding Agents**
- Remembers which task is active and its acceptance criteria throughout the session
- Stores the result of a DB schema lookup so it is not re-fetched on every prompt
- Persists architectural decisions (e.g. "use `escalatedToId` override pattern") across prompts
- Avoids contradictory output caused by the agent "forgetting" earlier decisions mid-session

---

## Activation Order

Start MCP servers **before** opening GitHub Copilot or submitting any prompt:

```bash
# 1. Filesystem — must be first so all other prompts can reference real file paths
npx @modelcontextprotocol/server-filesystem ./src &

# 2. PostgreSQL — required for any task involving DB queries or schema changes
npx @modelcontextprotocol/server-postgres postgresql://localhost:5432/stee_dev &

# 3. GitHub — required for tasks linked to issues or PRs
npx @modelcontextprotocol/server-github &

# 4. Memory — always run; retains context for the whole session
npx @modelcontextprotocol/server-memory &

# 5. Playwright — only needed for E2E test tasks
# npx @playwright/mcp &

# 6. AWS — only needed for cloud integration tasks
# npx @aws-mcp/server &
```

---

## Activation Checklist

```
[ ] filesystem MCP running  → verify: agent can list ./src/backend files
[ ] postgres MCP running    → verify: agent can read escalations table schema
[ ] github MCP running      → verify: agent can read current branch name
[ ] memory MCP running      → verify: no stale notes from a previous session
[ ] playwright MCP running  → (E2E tasks only)
[ ] aws MCP running         → (cloud integration tasks only)
```

---

## Impact on AI Output Quality

| Without MCP Servers | With MCP Servers Active |
|---------------------|------------------------|
| Guesses table and column names | Reads exact column names from `stee_dev` schema |
| Invents file paths for imports | Navigates real directory tree via filesystem server |
| Loses task context between prompts | Memory server retains decisions across the session |
| Cannot verify AWS configuration | Reads live SES/SQS state before generating cloud code |
| Cannot run UI tests independently | Playwright server executes browser flows autonomously |
| Must re-read PR comments manually | GitHub server reads review feedback directly |

---

## Related Documents

| Document | Location |
|----------|----------|
| Full SDLR session guide | `docs/development/SDLR_SESSION_GUIDE.md` |
| Session ritual checklist | `docs/development/SESSION_RITUAL.md` |
| Agentic loop worked example | `docs/development/AGENTIC_LOOP.md` |
| Task list and MCP server summary | `PLAN.md` |
