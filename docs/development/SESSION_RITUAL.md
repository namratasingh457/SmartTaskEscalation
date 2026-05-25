# Development Session Ritual
# Smart Task Escalation Engine

> A repeatable checklist every developer runs at the start of each coding session.
> Completing these steps ensures AI coding agents have full context before generating code.

---

## Pre-Session Checklist

### Step 1 — Load Planning Context
```
[ ] Open README.md    → Review capability overview and stack
[ ] Open PLAN.md      → Identify the next unchecked task
[ ] Open STATUS.md    → Check blockers and in-progress work
```
**Why:** AI agents generate higher-quality code when they have project context loaded in their working memory. Starting without this produces generic, disconnected output.

---

### Step 2 — Activate MCP Servers

Start the following MCP servers before opening your AI coding tool:

```bash
# 1. Filesystem access (read/write source files)
npx @modelcontextprotocol/server-filesystem ./src

# 2. PostgreSQL access (schema introspection + query validation)
npx @modelcontextprotocol/server-postgres postgresql://localhost:5432/stee_dev

# 3. GitHub access (link to issues, PRs, commit history)
npx @modelcontextprotocol/server-github

# 4. Context memory (persist decisions across prompts)
npx @modelcontextprotocol/server-memory
```

```
[ ] filesystem MCP running
[ ] postgres MCP running
[ ] github MCP running
[ ] memory MCP running
```

**Why:** MCP servers give AI agents grounded, real-time access to your codebase, database schema, and repo history — replacing hallucinated assumptions with facts.

---

### Step 3 — Identify the Active Task

From PLAN.md, locate the **first unchecked task**. Note:
- Task number and title
- Acceptance criteria
- Dependencies (which tasks must be complete first)

```
[ ] Task number identified: ____
[ ] Acceptance criteria reviewed
[ ] Dependencies confirmed complete
```

---

### Step 4 — Load Relevant File Context

Before prompting the AI, open and read:
```
[ ] The TypeScript type definitions (src/backend/types/index.ts)
[ ] The service file for the module being worked on
[ ] The corresponding test file (if it already exists)
[ ] The API schema section for the endpoint being implemented
```

---

### Step 5 — Construct Your AI Prompt

Follow this structure for every generation prompt:

```
Context:    "I am working on [task title] in the Smart Task Escalation Engine.
             Stack: Node.js + TypeScript + PostgreSQL."

Constraint: "Follow the existing pattern in [reference file]."

Task:       "Generate [specific function/module] that [behaviour]."

Output:     "Return TypeScript with JSDoc, Arrange-Act-Assert tests,
             and Zod validation where applicable."
```

```
[ ] Prompt includes Context section
[ ] Prompt includes Constraint (reference file)
[ ] Prompt specifies exact output format
[ ] Prompt references acceptance criteria from PLAN.md
```

---

### Step 6 — Review Generated Output

Before committing any AI-generated code:
```
[ ] Does it compile without TypeScript errors?
[ ] Does it match the acceptance criteria in PLAN.md?
[ ] Are there unit tests covering the happy path and at least 2 failure cases?
[ ] Is there inline JSDoc on all exported functions?
[ ] Does it follow the existing code style (no raw SQL string concatenation, Zod for validation)?
[ ] Are there any hardcoded secrets or credentials?
```

---

### Step 7 — Run Tests

```bash
npm test -- --coverage
```

```
[ ] All tests pass
[ ] Coverage ≥ 80%
[ ] No new TypeScript errors (npm run type-check)
```

---

### Step 8 — Update Planning Files

After completing a task:
```
[ ] Mark task as [x] in PLAN.md
[ ] Move task to "Completed" section in STATUS.md
[ ] Update STATUS.md "In Progress" and "Next Actions" sections
[ ] Commit: git commit -m "feat(escalation): implement [task name] [STEE-XX]"
```

---

## Session Wrap-Up

```
[ ] All changes committed with descriptive message
[ ] PLAN.md and STATUS.md pushed to remote
[ ] MCP servers stopped (Ctrl+C each)
[ ] Notes about decisions or blockers added to STATUS.md
```

---

## Quick Reference: AI Prompt Templates

### Generate a service method
```
Implement the `[methodName]` method in EscalationService (TypeScript).
It should [describe behaviour]. Use parameterized pg queries.
Reference: src/backend/escalation/escalation.service.ts.
Include JSDoc and return type annotations.
```

### Generate unit tests
```
Write Jest unit tests for `[methodName]` in [service].
Structure: Arrange-Act-Assert. Cover: happy path, not-found case, validation failure.
Mock the database using jest.fn(). No real DB connections.
```

### Fix a failing test
```
This test is failing: [paste test name and error].
Source: [paste function code].
Identify the bug and provide the corrected function only.
```
