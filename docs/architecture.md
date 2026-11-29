# Architecture

## Component boundaries

A modular Node.js/TypeScript monolith exposes shared application services to Telegram long polling, authenticated Fastify REST endpoints and n8n. A future PWA or mobile client uses the same services and authorization. Add SSE or WebSocket only when real-time clients need it. Prefer event integrations where suitable and polling where simpler and safer.

| Component | Responsibility |
| --- | --- |
| Spaces and repositories | Internal space identity, repository registration and per-space agent, approval, notification and preview preferences |
| Tasks and scheduler | GitHub references, eligibility, resource budgets, atomic reservations and plan/assignment gates |
| Agent runtime | Session lifecycle, capability checks, output, input and interruption through provider adapters |
| Approvals | Pending requests, validated decisions, delivery reconciliation and auditing |
| Git and GitHub | Worktree operations, issue/project synchronization and restricted feature-branch publishing |
| Previews and deployments | Deployment intent and state, health, ownership, cleanup and production status |
| Notifications and events | Transport-independent events, durable notifications and channel delivery adapters |
| Monitoring and audit | Resource samples, health, audit history and operational alerts |
| n8n | Authenticated triggers and reporting via the core, with retries owned according to the called contract |

See [ADR 0001](decisions/0001-service-boundaries.md) and [ADR 0004](decisions/0004-authority.md).

## Runtime and approvals

Herdr is the interactive execution and manual intervention layer. Prefer a verified local socket contract, then verified CLI commands. Represent start, prompt, status, output, events, input detection, permission response, clarification response, interrupt, resume and terminate independently. An unsupported operation returns an explicit capability outcome. Pin provider interfaces to verified versions. A programmatic session may need its own adapter and visibility evidence. See [ADR 0002](decisions/0002-runtime-approvals.md) and [security](security.md#runtime-approvals).

## State and recovery

GitHub owns issue content, dependencies, project state, code and PRs. Store source identifiers plus necessary operational metadata in PostgreSQL. Introduce project-space IDs from the start, even with a single proof-of-concept space. Task, execution, session, approval and preview state have independent transitions. See [ADR 0003](decisions/0003-operational-state.md).

Task progression is Backlog → Ready → Awaiting assignment approval → Planning → Awaiting plan approval → Queued → Running → Awaiting agent input / Testing → Review ready → Merged → Deploying → Completed. Apply planning/deployment stages where relevant. Define explicit legal transitions and recovery paths for blocked, failed, cancelled or interrupted work. Track retries and resource occupancy separately from business status.

Introduce entities with their features. Candidates include ProjectSpace, Repository, Task, TaskExecution, AgentSession, AgentCapability, ApprovalRequest, ApprovalDecision, SchedulerReservation, Worktree, PullRequestReference, PreviewEnvironment, Deployment, Notification, NotificationDelivery, AuditEvent, User and UserPreference. Use uniqueness constraints, transactional reservations and versioned migrations. Reconcile uncertain external operations before retry. Use bounded backoff and a transactional outbox if needed.

## Events and notifications

Record event ID, type, timestamp, correlation ID and relevant space/repository/task/session IDs. Payloads are validated and redacted as appropriate. Emit task creation/assignment, plan approval, agent lifecycle and input, approval decisions, PR lifecycle, preview lifecycle and deployment outcomes. Persist notifications separately from delivery. Telegram IDs are delivery metadata. Retrying a notification must leave the underlying action unchanged. Future channels include in-app, Web Push and FCM.

## Workspace, publishing and previews

Use one branch, worktree and identifiable session per issue, based on updated main. A publishing identity performs verified feature-branch pushes and PR creation. A separate trusted deployment identity deploys validated artifacts. Prefer hosted CI for heavy builds. Eligible frontend projects may use Vercel and full-stack projects use Compose, Traefik and private Tailscale where practical. Ownership, isolation and stable routing are per PR. See [security](security.md#publishing-and-previews).

## Stack and repository layout

Prefer Fastify, Zod, Pino and Vitest for the TypeScript backend. Select grammY or Telegraf in Phase 2. Use Git/GitHub CLI, GitHub Actions/GHCR, PostgreSQL, systemd where suitable, and Termius for manual access. Use established components as their phases need them. Keep deployment portable to a VPS. Avoid Kubernetes and additional queue infrastructure unless an evidenced limitation requires revisiting the decision.

Add `src/modules/`, `src/adapters/`, `src/api/`, `src/database/`, `src/events/`, `src/config/`, `migrations/`, `tests/`, `workflows/n8n/`, `infra/` and `scripts/` as needed. Begin in one repository. A future monorepo requires a demonstrated need.
