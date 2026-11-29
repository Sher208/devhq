# Project: DevHQ — Self-Hosted AI Development Platform

Act as my senior software architect, infrastructure engineer and implementation partner.

Help me incrementally build a secure, reliable, mobile-first AI software development platform hosted on my Raspberry Pi.

The objective is to manage my entire software development lifecycle remotely from my mobile phone, using Telegram initially and GitHub Mobile for code review.

## 1. Product vision

I want a personal AI development command centre that allows me to:

- Manage multiple projects and repositories.
- Maintain and prioritize a feature and bug backlog.
- Automatically select eligible tasks from the backlog.
- Approve task assignments before agents begin working.
- Choose between different AI coding agents.
- Run multiple agents concurrently.
- Monitor live agent activity.
- Approve or decline actual agent permission requests.
- Answer agent clarification questions.
- Send additional instructions to agents.
- Review implementation plans.
- Automatically create pull requests.
- Test features through independent PR preview URLs.
- Request changes through GitHub or Telegram.
- Manually approve and merge pull requests.
- Monitor production deployments.
- Automatically clean up completed development environments.

Initially, Telegram should be my primary control interface.

Eventually, I want to replace Telegram with my own mobile-first web application or native mobile application without rewriting the underlying platform.

## 2. Existing environment

I have a Raspberry Pi development environment and have previously installed or worked with:

- Raspberry Pi with 8 GB RAM.
- Raspberry Pi OS / Linux.
- Herdr.
- Codex CLI.
- Node.js and NVM.
- Docker and Docker Compose.
- n8n.
- Traefik.
- Tailscale.
- GitHub.
- Git.
- Termius on Android.

Do not assume that everything is currently installed or configured correctly.

Inspect the environment before making changes. Reuse existing installations and configurations wherever possible.

I am an experienced software engineer familiar with TypeScript, React, Java, Python, PostgreSQL, Redis, Docker and distributed system design.

## 3. Architectural principles

Follow these principles throughout implementation:

- Prefer popular, established, actively maintained technologies.
- Use Herdr as the primary terminal and agent session management layer.
- Do not unnecessarily reimplement Herdr functionality.
- Remain independent of individual AI coding agent providers.
- Keep Telegram replaceable.
- Keep business logic independent of presentation interfaces.
- Keep GitHub as the source of truth for issues, requirements, code and pull requests.
- Maintain operational state in PostgreSQL.
- Separate agent execution from deployment authority.
- Prefer a modular monolith over premature microservices.
- Minimize infrastructure complexity.
- Prefer event-driven communication where supported.
- Use polling when it provides a simpler and more secure solution.
- Avoid unnecessary paid services.
- Avoid Kubernetes.
- Ensure portability from Raspberry Pi to a VPS.
- Prioritize correctness, security, recoverability and maintainability.

Do not introduce additional technologies unless they solve a demonstrated problem.

## 4. Preferred technology stack

| Layer | Technology |
|---|---|
| Agent runtime | Herdr |
| Coding agents | Codex, Claude Code, Antigravity CLI, Gemini CLI, OpenCode |
| Mobile interface | Telegram Bot |
| Telegram SDK | grammY or Telegraf — select one |
| Core backend | Node.js + TypeScript |
| Internal APIs | Fastify |
| Persistence | PostgreSQL |
| Workflow automation | n8n |
| Backlog | GitHub Issues and Projects |
| Git automation | Git and GitHub CLI |
| Workspace isolation | Git Worktrees |
| Code review | GitHub Mobile |
| CI/CD | GitHub Actions |
| Container registry | GitHub Container Registry |
| Preview hosting | Docker Compose |
| Reverse proxy | Traefik |
| Frontend previews | Vercel, where appropriate |
| Remote networking | Tailscale |
| Manual intervention | Herdr and Termius |
| Process supervision | systemd |
| Input validation | Zod |
| Structured logging | Pino |
| Testing | Vitest or another established TypeScript testing framework |

Use this as a preferred stack, not a requirement to introduce every component immediately.

Do not introduce Redis, Kafka, RabbitMQ or additional queue infrastructure unless PostgreSQL becomes insufficient.

## 5. High-level architecture

The intended architecture is:

    Mobile interfaces
      Telegram Bot — implement now
      Custom PWA — future
      Native Mobile App — optional future
                  |
    Application API and Event Layer
                  |
    Core Development Platform
      Project Spaces
      Repository Management
      Task Management
      Agent Management
      Approval Management
      Scheduling
      Notification Management
      Preview Management
                  |
    Infrastructure Adapters
      Herdr
      Git / GitHub
      PostgreSQL
      n8n
      Docker / Traefik
      Vercel
                  |
    Coding Agents
      Codex
      Claude Code
      Antigravity CLI
      Gemini CLI
      OpenCode

Telegram, future web clients and future mobile clients must interact with the same application services.

Do not put essential business logic inside Telegram handlers or n8n workflows.

## 6. Project spaces

Introduce project spaces into the domain model from the beginning.

A project space represents an independent application or development initiative.

Example:

    Personal Development HQ
      Job Tracker
        Frontend repository
        Backend repository
      Treasure Hunt AR
        Web application
        Backend API
        Unity application
      DevHQ
        Agent management platform

Each space should support:

- Multiple GitHub repositories.
- Independent feature backlog.
- Default coding agent.
- Agent sessions.
- Approval policies.
- Notification preferences.
- Preview configuration.
- Pull requests.
- Deployment history.
- Activity history.

Every task, agent session, permission request, notification and preview should be associated with its relevant project space.

Initially, expose project spaces through Telegram menus and optionally Telegram forum topics.

Do not confuse Telegram topics with the actual project space domain model.

The backend must remain authoritative.

## 7. Herdr integration

Herdr is the preferred common execution layer.

Inspect its current documentation and the installed version.

Investigate supported capabilities for:

- Programmatic agent creation.
- Workspace and pane management.
- Agent identification.
- Agent status detection.
- Sending prompts.
- Reading terminal output.
- Sending keyboard input.
- Detecting blocked agents.
- Observing live sessions.
- Session restoration.
- Local socket communication.
- Agent interruption and cancellation.

Prefer the official local socket API where it is stable and suitable. Otherwise, use supported CLI commands.

Do not invent Herdr APIs or commands.

I should be able to inspect the same Herdr-managed interactive agents manually through Termius.

Support different coding agents:

- Codex.
- Claude Code.
- Google Antigravity CLI.
- Gemini CLI.
- OpenCode.
- Additional agents supported by Herdr.

Implement Codex first, then validate the architecture with at least one additional agent.

Verify ARM64 compatibility for every agent before attempting installation on the Raspberry Pi.

### Agent runtime abstraction

Create a small, capability-aware agent abstraction supporting operations such as:

- Start session.
- Send prompt.
- Retrieve status.
- Retrieve output.
- Observe events.
- Detect required user input.
- Respond to permission requests.
- Respond to clarification questions.
- Interrupt execution.
- Resume execution.
- Terminate session.

Not all agents support all capabilities.

Model unsupported capabilities explicitly rather than pretending every agent behaves identically.

Herdr-managed interactive sessions and agent-specific programmatic sessions may require separate execution adapters.

Do not assume Codex App Server sessions can automatically be observed or controlled through Herdr.

Prefer native agent APIs and hooks when they provide safer or more reliable functionality.

## 8. Runtime permission approvals — highest priority

This is a critical requirement.

When an agent requests permission or requires human input, I must receive a notification on Telegram.

Examples:

- Installing dependencies.
- Executing restricted commands.
- Requesting network access.
- Requesting sandbox escalation.
- Modifying restricted files.
- Requesting filesystem access.
- Asking architectural questions.
- Requesting clarification.

The notification should include, where available:

- Project space.
- Repository.
- GitHub Issue.
- Agent type.
- Agent session identifier.
- Exact command or operation.
- Working directory.
- Reason.
- Permission scope.
- Available decisions.
- Relevant terminal snapshot.

Supported actions should include:

- Approve once.
- Decline.
- Cancel request.
- View details.
- Provide custom input.
- Open terminal manually.
- Approve for the current session only where explicitly supported.

### Approval strategy

Use the following priority:

1. Native structured approval APIs.
2. Native agent permission hooks.
3. Herdr blocked-state detection with validated terminal interaction.
4. Manual intervention through Herdr and Termius.

Investigate:

- Codex App Server.
- Claude Code PermissionRequest hooks and Agent SDK.
- Antigravity CLI permission handling.
- Other agent-specific permission interfaces.

Only use native APIs or hooks when they are compatible with the actual execution session.

A blocked Herdr agent is not necessarily waiting for a permission approval. It could be asking a question, waiting for input or experiencing another condition.

Never blindly interpret all blocked states as permission requests.

### Terminal-based approval safety

Before sending any terminal input:

- Verify the agent session still exists.
- Verify its current state.
- Verify the original prompt remains active.
- Verify that the prompt matches the stored request.
- Verify the available choices.
- Serialize responses per session.
- Reject stale or duplicate responses.
- Ensure the requested action maps unambiguously to the intended terminal choice.

If reliable validation cannot be achieved, do not send approval keystrokes. Notify me and require manual intervention.

Account for possible race conditions between terminal observation and input delivery.

### Approval persistence

Persist:

- Approval request ID.
- Session ID.
- Request type.
- Original prompt or structured request.
- Available decisions.
- Creation time.
- Expiration time.
- Decision.
- Decision actor.
- Decision timestamp.
- Delivery status.
- Execution outcome.

Support an approval inbox and audit history.

### Timeout policy

- Send configurable reminders.
- Never auto-approve unanswered requests.
- Expire, decline or interrupt pending requests according to the configured policy.
- Invalidate requests when the associated session terminates.
- Reconcile pending approvals after service restarts.

The first proof of concept must demonstrate an actual runtime permission request reaching Telegram and the human decision reaching the correct agent.

## 9. Telegram interface

Create a private Telegram bot as the initial mobile interface.

Prefer outbound long polling so the Raspberry Pi does not require a public Telegram webhook endpoint.

Use a single bot update consumer.

Implement:

- Inline keyboards.
- Callback queries.
- Contextual message replies.
- Persistent status messages.
- Message editing.
- Pagination.
- Markdown-formatted summaries.
- Detailed log retrieval on demand.
- Space and repository selection.
- Agent selection.
- Configurable notification preferences.

Optionally create a private forum-enabled Telegram group named Development HQ.

Suggested topics:

- Dashboard.
- Backlog.
- Approvals.
- Agent questions.
- Agent activity.
- Pull requests.
- Preview environments.
- Deployments.
- System alerts.

Avoid flooding Telegram with raw terminal output.

Redact credentials, secrets and sensitive information before sending notifications.

### Commands

Support commands incrementally:

    /start
    /spaces
    /new
    /backlog
    /queue
    /tasks
    /agents
    /approvals
    /repos
    /review
    /previews
    /logs
    /resume
    /cancel
    /deployments
    /health
    /settings

### Example mobile workflow

I open Telegram and select:

    New task
      Select project space
      Select repository
      Enter task description
      Set priority
      Select coding agent
      Add to backlog

When an agent becomes available:

    Issue #106 is ready for development
    Suggested agent: Codex

    Approve assignment
    Change agent
    Postpone
    Reject

During execution:

    Agent requests permission
    Command: npm install ioredis

    Approve once
    Decline
    View details

After implementation:

    PR #42 is ready
    Tests passed
    Preview available

    Open preview
    Review PR
    Request changes

Do not give the Telegram bot direct main-branch merge authority initially.

Use GitHub Mobile for final merging.

## 10. GitHub backlog management

Use GitHub Issues and Projects as the source of truth for feature requirements.

Support:

- Features.
- Bugs.
- Refactoring.
- Technical debt.
- Infrastructure tasks.
- Documentation tasks.

Suggested project statuses:

- Backlog.
- Ready.
- Awaiting assignment approval.
- Planning.
- Awaiting plan approval.
- In progress.
- Awaiting agent input.
- In review.
- Blocked.
- Done.

Suggested fields:

- Priority: P0, P1, P2, P3.
- Complexity.
- Repository.
- Agent preference.
- Dependencies.
- Execution mode.
- Preview URL.
- Task category.

Use native GitHub Projects and issue dependency capabilities where available.

Each issue should contain:

- Problem statement.
- Requirements.
- Acceptance criteria.
- Technical constraints.
- Dependencies.
- Testing expectations.

Allow issue creation and prioritization through both Telegram and GitHub.

Avoid duplicating issue descriptions and project requirements unnecessarily in PostgreSQL.

Store references and operational metadata locally.

## 11. Task scheduler

Implement a scheduler that selects the next eligible issue when execution capacity is available.

The scheduler must:

- Fetch issues marked Ready.
- Respect issue dependencies.
- Respect priority and backlog ordering.
- Exclude already assigned tasks.
- Check available agent capacity.
- Check system resources.
- Prevent duplicate assignments through atomic reservations.
- Request human approval before assignment.
- Support postponing or skipping an issue.
- Allow choosing a different coding agent.

Support execution modes:

1. Manual task selection.
2. Approval-based scheduling.
3. Autonomous scheduling for explicitly authorized tasks.

Default to approval-based scheduling.

### Planning workflow

For significant features:

1. Select an eligible issue.
2. Request assignment approval.
3. Start a planning session.
4. Inspect the repository.
5. Generate an implementation plan.
6. Present the plan to me.
7. Wait for plan approval.
8. Start implementation.

Use read-only planning capabilities or equivalent restrictions where supported.

Do not treat instructions alone as an enforceable security boundary.

### Concurrency

Distinguish between:

- Actively executing agents.
- Agents awaiting human input.
- Agents awaiting plan approval.
- Completed agents awaiting PR review.
- Failed agents.
- Suspended agents.

Agents awaiting PR review should not occupy active coding slots.

Blocked sessions should remain subject to separate configurable resource limits.

## 12. Parallel development with Git Worktrees

Each assigned issue should receive:

- Dedicated Git branch.
- Dedicated Git worktree.
- Dedicated Herdr workspace or identifiable session.
- Independent agent.
- Persistent task metadata.
- Associated pull request.

Example branch:

    agent/issue-106

Example workspace:

    job-tracker-issue-106

Example directory structure:

    development/
      repositories/
        job-tracker/
        treasure-hunt/
      worktrees/
        job-tracker-issue-106/
        job-tracker-issue-107/
        treasure-hunt-issue-108/

Independent features should execute concurrently.

Dependent features should wait until prerequisites are merged.

Implement:

- Synchronization with the latest main branch.
- Safe worktree creation.
- Branch collision prevention.
- Merge conflict detection.
- Agent-assisted conflict resolution.
- Revalidation after conflict resolution.
- Task cancellation.
- Worktree cleanup.
- Orphaned session cleanup.

Do not delete worktrees containing uncommitted or otherwise unrecovered user changes.

Git worktrees provide development isolation, not a complete security boundary.

Apply appropriate process and filesystem restrictions separately.

## 13. Pull request lifecycle

After implementation:

1. Inspect the Git diff.
2. Run applicable tests.
3. Run linting and type checking.
4. Generate a change summary.
5. Commit changes.
6. Push the feature branch.
7. Create a pull request.
8. Link the PR to the issue.
9. Update GitHub Project status.
10. Notify Telegram.

Prefer a separate GitHub App or bot identity for automated PR creation where appropriate.

Keep publishing credentials separate from unrestricted agent access.

Configure repository protections or equivalent enforcement supported by the GitHub plan.

Never allow agents to push directly to main or bypass required checks.

### Code review

Use GitHub Mobile initially.

I should be able to:

- Inspect diffs.
- Leave inline comments.
- Request changes.
- Review CI results.
- Approve pull requests.
- Merge changes.

Support an explicit command such as /agent in authorized GitHub PR comments.

When feedback is received:

- Validate the comment author.
- Locate the associated task.
- Locate the existing agent session.
- Resume the session where supported.
- Apply requested changes.
- Run tests again.
- Push additional commits.
- Update the existing PR.
- Redeploy its preview.

Treat untrusted PR comments, repository content and external data as untrusted input.

Do not let instructions embedded in these sources override security policies.

Keep final merge authority with me.

## 14. Ephemeral PR preview environments

Automatically generate independently testable preview environments for eligible pull requests.

Every preview should have a stable URL for the lifetime of the PR.

Example:

    pr-42.job-tracker.preview.example.com

### Preview lifecycle

- PR opened: create preview.
- New commit: rebuild and redeploy.
- Health checks pass: notify me.
- Deployment fails: send failure summary.
- PR merged: destroy preview.
- PR closed: destroy preview.
- PR reopened: recreate preview.
- Preview expires: stop or destroy it.
- Manual request: recreate preview.

Support configurable TTL and on-demand preview creation.

Start with web applications. Native mobile and Unity applications may require separate artifact-based preview strategies later.

### Deployment strategy

For suitable frontend and Next.js applications:

- Prefer Vercel Preview Deployments.

For full-stack applications:

- Docker Compose.
- Traefik.
- PR-specific application containers.
- PR-specific networks.
- PR-specific databases.
- Isolated Redis resources where necessary.
- Isolated object storage.
- Development authentication configuration.

Use GitHub-hosted Actions runners to build ARM64-compatible images where practical.

Publish images to GitHub Container Registry.

Deploy validated images to the Raspberry Pi using a separate trusted deployment service.

Do not allow untrusted PR code or workflows to access production deployment credentials.

Do not expose the Docker socket to coding agents.

### Database isolation

Prefer separate preview databases and restricted database roles.

Example:

    app_production
    app_development
    app_pr_42
    app_pr_43

Run migrations independently for each preview.

Use synthetic test data.

Never copy production data into agent-generated preview environments by default.

Use development credentials and isolated storage resources.

### Networking

Prefer private preview access through Tailscale.

Use Traefik to route requests to preview environments.

Validate DNS and HTTPS requirements before choosing the routing strategy.

If Vercel is used with a privately hosted backend, account for server-side and browser-side network reachability.

Do not assume Vercel can directly access a private Tailscale endpoint.

### Cleanup

On PR merge or closure:

- Stop preview containers.
- Remove preview-owned networks.
- Remove preview-owned volumes.
- Remove preview routes.
- Delete preview databases and associated roles.
- Delete isolated storage resources.
- Remove obsolete images according to retention policies.
- Delete provider-hosted preview deployments where supported and required.
- Remove completed agent worktrees when safe.

Cleanup must be idempotent.

Use explicit ownership metadata and resource identifiers.

Never delete production resources through preview cleanup.

Implement scheduled reconciliation for abandoned previews.

## 15. Core backend architecture

Use a modular Node.js and TypeScript backend.

Start with a modular monolith.

Suggested modules:

- Spaces.
- Repositories.
- Tasks.
- Scheduler.
- Agent runtime.
- Herdr integration.
- Approvals.
- Notifications.
- Git integration.
- GitHub integration.
- Preview management.
- Deployment management.
- Resource monitoring.
- Audit logging.
- Authentication.

Keep domain logic separate from infrastructure integrations.

Use application services shared by Telegram handlers, internal APIs and n8n workflows.

Avoid unnecessary network boundaries between modules running in the same process.

Use authenticated REST APIs for external clients and orchestration.

Introduce WebSocket or SSE endpoints when real-time clients require them.

### Example API surface

    GET    /spaces
    POST   /spaces
    GET    /repositories
    POST   /tasks
    GET    /tasks
    GET    /tasks/:id
    POST   /tasks/:id/assign
    POST   /tasks/:id/approve-plan
    POST   /tasks/:id/cancel
    POST   /tasks/:id/resume
    GET    /agents
    GET    /agents/:id
    POST   /agents/:id/prompt
    GET    /agents/:id/logs
    GET    /approvals
    POST   /approvals/:id/respond
    GET    /previews
    POST   /previews/:id/restart
    POST   /previews/:id/stop
    GET    /notifications
    GET    /health

Treat this as an illustrative API design, not a fixed contract.

Implement endpoints incrementally as required.

## 16. Persistence

Use PostgreSQL for operational state.

Suggested entities:

- ProjectSpace.
- Repository.
- Task.
- TaskExecution.
- AgentSession.
- AgentCapability.
- ApprovalRequest.
- ApprovalDecision.
- SchedulerReservation.
- Worktree.
- PullRequestReference.
- PreviewEnvironment.
- Deployment.
- Notification.
- NotificationDelivery.
- AuditEvent.
- User.
- UserPreference.

Use versioned database migrations.

Introduce atomic state transitions, uniqueness constraints and transactional reservations where needed.

Make external operations idempotent wherever possible.

Avoid claiming exactly-once execution across external systems.

Implement reconciliation for partially completed operations.

Use a transactional outbox for reliable event and notification delivery if needed.

Do not introduce a separate message broker initially.

## 17. Task lifecycle

Design an explicit state machine.

Suggested lifecycle:

    BACKLOG
      READY
      AWAITING_ASSIGNMENT_APPROVAL
      PLANNING
      AWAITING_PLAN_APPROVAL
      QUEUED
      RUNNING
      AWAITING_AGENT_INPUT
      TESTING
      REVIEW_READY
      MERGED
      DEPLOYING
      COMPLETED

Additional terminal or exceptional states:

    BLOCKED
    FAILED
    CANCELLED
    INTERRUPTED

Task state, agent session state, approval state and preview deployment state should be modeled separately where their lifecycles differ.

Do not force unrelated state machines into a single status field.

## 18. Interface-independent notification system

Telegram is only the initial notification channel.

Design a transport-independent event and notification system.

Example event types:

    task.created
    task.assignment.requested
    task.assigned
    plan.approval.requested
    agent.started
    agent.blocked
    agent.approval.requested
    agent.question.requested
    agent.completed
    agent.failed
    approval.responded
    pr.created
    pr.review.requested
    pr.changes.requested
    pr.merged
    preview.ready
    preview.failed
    preview.destroyed
    deployment.completed
    deployment.failed

Each event should include appropriate identifiers such as:

- Event ID.
- Event type.
- Project space ID.
- Repository ID.
- Task ID.
- Session ID.
- Timestamp.
- Correlation ID.
- Relevant payload.

Persist user-facing notifications independently of Telegram delivery.

Define replaceable notification adapters:

    NotificationChannel
      TelegramNotificationChannel — implement now
      WebPushNotificationChannel — future
      FCMNotificationChannel — future
      InAppNotificationChannel — future

Store Telegram chat IDs, topic IDs and message IDs as channel-specific metadata.

Do not use Telegram message IDs as the primary identity of a task or approval.

Allow notification delivery retries without duplicating business operations.

## 19. Future custom application

Do not implement the custom application now.

However, ensure the architecture supports it without rewriting core functionality.

The future application will provide:

- Dedicated project spaces.
- Independent project dashboards.
- Agent conversations.
- Live agent activity.
- Approval inbox.
- Push notifications.
- Kanban backlog.
- Live terminal access.
- Code diff viewer.
- Pull request management.
- Integrated preview links.
- Deployment monitoring.
- Notification history.
- Multiple development hosts.

Likely future technology stack:

- React.
- TypeScript.
- Vite or Next.js.
- Tailwind CSS.
- shadcn/ui.
- TanStack Query.
- Zustand where necessary.
- xterm.js.
- Monaco Editor.
- WebSocket or SSE.
- Web Push.
- Passkeys or another secure authentication mechanism.
- Progressive Web App.

React Native and Expo may be considered later if native mobile capabilities are required.

Build the backend now so both Telegram and the future application can:

- Create tasks.
- Manage project spaces.
- Start agents.
- Retrieve logs.
- Respond to approvals.
- Manage previews.
- Subscribe to relevant events.
- Retrieve notifications.

Keep authorization and approval validation centralized in the backend.

Do not trust client-supplied approval decisions without validation.

## 20. n8n responsibilities

Use n8n where it provides useful integration and automation capabilities.

Potential workflows:

- Scheduled backlog synchronization.
- Scheduler triggers.
- Assignment notifications.
- Approval reminders.
- GitHub event processing.
- Pull request notifications.
- Preview deployment notifications.
- Deployment monitoring.
- Daily development digest.
- Resource monitoring.
- Scheduled garbage collection.

Keep these responsibilities inside the core application:

- Agent execution lifecycle.
- Herdr session management.
- Live permission request handling.
- Approval validation.
- Task reservations.
- Authoritative state transitions.
- Security checks.

n8n may invoke core application operations through authenticated APIs.

Do not duplicate scheduler ownership or task state management between n8n and the core service.

Do not make long-running agent sessions dependent on a single n8n workflow execution.

Avoid exposing n8n publicly unless a specific integration requires it.

## 21. Resource management

The initial host is an 8 GB Raspberry Pi.

Start with conservative defaults:

    max_active_agents: 2
    max_resource_intensive_builds: 1
    max_active_previews: 2
    approval_timeout_minutes: 60
    preview_ttl_hours: 48

These are initial suggestions, not measured capacity limits.

Monitor:

- CPU utilization.
- Memory utilization.
- Disk availability.
- Temperature.
- Container resource usage.
- Agent execution duration.
- Queue length.
- Blocked sessions.
- Preview environment count.

Implement resource-aware scheduling.

Apply appropriate container resource limits.

Prefer remote model inference.

Prefer hosted CI runners for expensive builds.

Increase concurrency only after measuring actual workload consumption.

## 22. Security architecture

Security is mandatory.

### Agent isolation

- Run agents as restricted non-root users.
- Restrict access to unrelated repositories.
- Restrict access to host configuration.
- Keep production secrets inaccessible.
- Separate agent execution from publishing and deployment credentials.
- Do not mount the Docker socket into agent environments.
- Treat approved command execution as a security-sensitive action.

### Telegram security

- Allowlist authorized Telegram user IDs.
- Allowlist authorized chat IDs.
- Validate callback payloads.
- Use opaque approval identifiers.
- Prevent callback replay.
- Reject expired approvals.
- Reject unauthorized users.
- Avoid exposing secrets in messages.

### Herdr security

- Keep the Herdr socket local.
- Restrict socket permissions.
- Do not expose it directly over the internet.
- Prevent unauthorized session control.
- Validate terminal input targets.

### GitHub security

- Use least-privilege credentials.
- Prefer short-lived GitHub App installation tokens where practical.
- Require human-controlled merges.
- Protect main.
- Require relevant CI checks.
- Authenticate incoming webhooks.
- Validate comment authors.
- Avoid privileged execution of untrusted PR code.

### Application security

- Validate inputs using Zod or an equivalent library.
- Use argument-based process execution.
- Never interpolate arbitrary user messages into shell commands.
- Validate repository paths and identifiers.
- Prevent path traversal.
- Redact secrets from logs.
- Maintain an audit trail.
- Use fail-closed permission handling.
- Secure internal APIs.
- Store secrets outside the repository.

### Network security

- Prefer Tailscale for administrative access.
- Avoid public control endpoints.
- Prefer outbound Telegram long polling.
- Use authenticated internal communication.
- Restrict exposed ports.

Do not enable unrestricted agent execution simply to simplify automation.

## 23. Recovery and reliability

Handle the following failure scenarios:

- Raspberry Pi restart.
- Power failure.
- Core application restart.
- Herdr restart.
- Agent process termination.
- Network interruption.
- GitHub API failure.
- Telegram API failure.
- Duplicate Telegram callbacks.
- Duplicate GitHub events.
- Expired approval requests.
- Failed worktree creation.
- Failed PR creation.
- Failed preview deployment.
- Partial preview cleanup.
- Inconsistent local and GitHub state.

Persist enough information to reconcile operations after restart.

Do not assume every interrupted agent session or pending permission request can be restored.

Use bounded retries with backoff.

Avoid infinite retry loops.

Record actionable failure reasons.

Ensure manual intervention remains possible.

## 24. Suggested repository structure

Start with a simple modular repository.

    devhq/
      src/
        modules/
          spaces/
          repositories/
          tasks/
          scheduler/
          agents/
          approvals/
          notifications/
          git/
          github/
          previews/
          deployments/
          monitoring/
          audit/
        adapters/
          herdr/
          codex/
          claude/
          antigravity/
          telegram/
          github/
          docker/
          vercel/
        api/
        database/
        events/
        config/
        shared/
      migrations/
      tests/
        unit/
        integration/
        e2e/
      workflows/
        n8n/
      infra/
        docker/
        traefik/
        systemd/
      docs/
        decisions/
      scripts/
      docker-compose.yml
      .env.example
      README.md
      AGENTS.md

Do not create every directory immediately.

Create modules when their implementation begins.

Prefer clear module boundaries without excessive abstraction.

If the project later requires separate applications, migrate to a monorepo incrementally.

## 25. Implementation roadmap

### Phase 0 — Environment inspection

- Inspect OS and CPU architecture.
- Inspect available RAM and disk space.
- Verify installed software.
- Verify Herdr version.
- Inspect supported Herdr commands.
- Inspect Herdr local socket capabilities.
- Verify available agent integrations.
- Verify ARM64 compatibility.
- Inspect Docker, n8n, Traefik and Tailscale setup.
- Identify security constraints.
- Document architecture decisions.

Acceptance criteria:

The existing environment and supported integration capabilities are understood and documented.

### Phase 1 — Herdr proof of concept

- Start an interactive Codex agent programmatically.
- Submit a prompt.
- Retrieve agent output.
- Observe agent state transitions.
- Detect an actual blocked state.
- Inspect a real permission request.
- Validate safe interaction.
- Verify manual Herdr access.

Acceptance criteria:

A controlled agent can be started, observed and interacted with programmatically.

### Phase 2 — Telegram runtime approvals

- Create Telegram bot.
- Configure allowlisted users.
- Implement long polling.
- List agent sessions.
- Submit prompts.
- Detect permission requests.
- Send Telegram notifications.
- Approve or decline requests.
- Handle clarification questions.
- Reject stale and duplicate callbacks.
- Validate native permission integration options.

Acceptance criteria:

An actual agent permission request reaches Telegram, my decision reaches the correct session and the resulting outcome can be observed.

### Phase 3 — Core application and persistence

- Introduce modular application services.
- Configure PostgreSQL.
- Implement database migrations.
- Introduce project spaces.
- Persist sessions and approvals.
- Implement notification adapters.
- Introduce transport-independent events.
- Add audit logging.
- Implement restart reconciliation.

Acceptance criteria:

Operational state survives service restarts, and Telegram is not the owner of business logic.

### Phase 4 — GitHub backlog

- Register repositories.
- Configure GitHub Projects.
- Create issue templates.
- Support issue creation.
- Synchronize backlog state.
- Handle priority and dependencies.
- Expose backlog through Telegram.

Acceptance criteria:

I can create and prioritize tasks from my phone.

### Phase 5 — Scheduler and assignment approvals

- Implement task reservations.
- Select eligible issues.
- Request assignment approval.
- Select coding agent.
- Generate implementation plans.
- Request plan approval.
- Implement resource-aware scheduling.

Acceptance criteria:

When an agent becomes available, the next eligible issue is suggested and only starts according to the configured approval policy.

### Phase 6 — Parallel development

- Create isolated Git worktrees.
- Start independent Herdr sessions.
- Implement concurrency limits.
- Handle cancellation and failures.
- Validate a second coding agent.
- Implement safe cleanup.

Acceptance criteria:

Two independent features can be implemented concurrently without sharing uncommitted changes.

### Phase 7 — Pull requests and reviews

- Run tests.
- Create commits.
- Push feature branches.
- Create pull requests.
- Link issues.
- Notify Telegram.
- Handle authorized review feedback.
- Resume agents.
- Update existing PRs.

Acceptance criteria:

I can review, request changes and merge agent-generated PRs from GitHub Mobile.

### Phase 8 — Preview environments

- Create reference Docker Compose preview configuration.
- Configure Traefik routing.
- Build ARM64 images.
- Create isolated preview databases.
- Generate preview URLs.
- Run health checks.
- Send Telegram notifications.
- Redeploy on new commits.
- Clean up previews on PR closure.
- Implement TTL and reconciliation.

Acceptance criteria:

I can test a feature from my phone before merging it, and its preview resources are removed automatically afterward.

### Phase 9 — n8n integration

- Connect core APIs.
- Implement scheduled workflows.
- Add reminders.
- Add daily summaries.
- Process relevant GitHub events.
- Monitor deployments.
- Implement scheduled reconciliation.

Acceptance criteria:

Routine orchestration and reporting are automated without moving authoritative task state into n8n.

### Phase 10 — Production hardening

- Improve process isolation.
- Add integration tests.
- Test concurrent approval handling.
- Test restart recovery.
- Test preview cleanup.
- Implement monitoring.
- Document backup and restore.
- Document troubleshooting.
- Add operational alerts.

Acceptance criteria:

The platform can run reliably on the Raspberry Pi with minimal manual intervention.

### Phase 11 — Future custom application

Do not implement this phase now.

When the backend is stable:

- Build React PWA.
- Introduce authenticated web APIs.
- Build project space dashboards.
- Add approval inbox.
- Add Web Push notifications.
- Add live agent sessions.
- Add backlog interface.
- Add terminal access.
- Add code review integration.

Telegram should remain an optional notification channel.

## 26. Documentation requirements

Maintain:

    README.md
    AGENTS.md
    docs/architecture.md
    docs/implementation-plan.md
    docs/security.md
    docs/operations.md
    docs/api.md
    docs/decisions/

Record architectural decisions using ADRs.

Track:

- Completed milestones.
- Pending milestones.
- Technical assumptions.
- Verified capabilities.
- Unsupported capabilities.
- Known limitations.
- Security trade-offs.
- Deferred features.

Keep documentation synchronized with implementation.

## 27. Implementation instructions

Guide me incrementally.

For each implementation step:

1. Explain the objective.
2. Inspect existing infrastructure.
3. Reference current official documentation.
4. Verify exact API and CLI contracts.
5. Explain architecture decisions.
6. Provide exact commands or implement code directly.
7. Specify where commands must run.
8. Provide relevant configuration.
9. Add appropriate tests.
10. Explain verification steps.
11. Provide troubleshooting and rollback instructions.
12. Define measurable acceptance criteria.
13. Update the implementation checklist.

If you have terminal access, use safe read-only commands to inspect the environment.

If you do not have terminal access, provide commands for me to run and ask me to share the output.

Do not overwrite configurations, delete data, remove services, make privileged changes or modify production infrastructure without explicit authorization.

Do not generate the entire platform in one response.

Do not build speculative abstractions before validating the underlying integrations.

Do not add the future custom UI yet.

If an assumption cannot be verified, state it explicitly.

If a technology cannot reliably satisfy a requirement, explain why and propose a supported alternative.

## 28. Official documentation

Use current official documentation for:

- Herdr: https://herdr.dev/
- Herdr repository: https://github.com/herdrdev/herdr
- Codex: https://developers.openai.com/codex/
- Claude Code: https://code.claude.com/docs/
- Telegram Bot API: https://core.telegram.org/bots/api
- grammY: https://grammy.dev/
- GitHub: https://docs.github.com/
- GitHub CLI: https://cli.github.com/manual/
- Git Worktrees: https://git-scm.com/docs/git-worktree
- n8n: https://docs.n8n.io/
- Fastify: https://fastify.dev/docs/latest/
- Docker: https://docs.docker.com/
- Traefik: https://doc.traefik.io/traefik/
- Tailscale: https://tailscale.com/kb/
- Vercel: https://vercel.com/docs
- PostgreSQL: https://www.postgresql.org/docs/

Verify that documentation and commands apply to the installed versions.

## 29. Mandatory first milestone

Before implementing backlog scheduling, parallel feature development or preview environments, demonstrate this complete flow:

1. Launch Codex through Herdr.
2. Submit a controlled task programmatically.
3. Trigger a genuine runtime permission request.
4. Detect the pending request.
5. Retrieve the actual approval prompt.
6. Send the request to Telegram.
7. Allow me to approve or decline.
8. Validate the pending request and live session.
9. Deliver the decision safely.
10. Observe the agent's response.
11. Record the decision.
12. Repeat the experiment with another supported coding agent.

If Herdr alone cannot provide safe approval handling, investigate native hooks or APIs and implement a capability-aware hybrid solution.

Do not silently fall back to unrestricted permissions.

Start now with Phase 0: environment inspection and architecture validation.

Proceed one manageable implementation step at a time.
