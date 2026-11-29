# Product requirements

DevHQ gives one owner mobile control over several development projects on an 8 GB Raspberry Pi. Deliver Telegram control first, GitHub Mobile review and human merging, and private preview testing. The [original brief](../plan.md) records the initial examples and context. Use the [roadmap](roadmap.md) for sequencing, [architecture](architecture.md) for design and [security](security.md) for mandatory constraints.

## Project spaces and backlog

- A space represents one project with several repositories, its own backlog, default agent, approval policies, notification preferences, preview configuration, sessions, pull requests, deployments and activity history. Associate tasks, sessions, permission requests, notifications and previews with the space. Telegram topics may mirror spaces. Backend identities are authoritative.
- GitHub Issues and Projects are the source of truth. Support features, bugs, refactors, debt, infrastructure and documentation. Each issue has a problem, requirements, acceptance criteria, technical constraints, dependencies and testing expectations.
- Create and prioritize issues from Telegram or GitHub. Support Ready selection, priority P0–P3, backlog order, complexity, repository, agent preference, dependencies, execution mode, preview URL and category. Support status mapping for Backlog, Ready, Awaiting assignment approval, Planning, Awaiting plan approval, In progress, Awaiting agent input, In review, Blocked and Done. Prefer native GitHub fields and dependencies where supported. Persist operational metadata and references locally.

## Agent execution and approvals

- Start with Codex through Herdr. Validate programmatic creation, workspace/pane/session identification, prompting, output, status, blocked-state detection, keyboard input, observation, restoration, socket access, interrupt and cancellation. Preserve access through Herdr and Termius.
- Support capability-aware adapters for Codex, Claude Code, Antigravity CLI, Gemini CLI, OpenCode and other supported providers incrementally. Verify ARM64 before installation. Explicitly represent missing capabilities for start, prompt, status, output, events, input detection, permission response, clarification response, interrupt, resume and terminate.
- Notify on actual runtime permissions such as installs, restricted execution, network or sandbox escalation, filesystem access, and on separate clarification requests. Show space, repository, issue, agent/session, exact operation, working directory, reason, scope, offered decisions and redacted terminal context where available.
- Provide approve once, decline, cancel request, details, custom input, manual terminal access and session-only approval where explicitly supported. Persist request ID, session ID, type, original structured request or prompt, choices, creation and expiration, decision, actor, decision time, delivery status and execution outcome. Provide a pending inbox and audit history.
- Send configurable reminders. On timeout expire, decline or interrupt according to policy. Invalidate on termination and reconcile after restart. See [approval safety](security.md#runtime-approvals).
- First milestone is a controlled Herdr Codex task with a genuine request delivered to Telegram, an owner decision validated against the live request and delivered to the correct agent, and an observable outcome plus recorded decision. Repeat with a second supported agent before scheduling, parallel work or previews. See the [approval milestone](roadmap.md#first-milestone).

## Mobile interface and notifications

- Operate a private bot with one outbound long-polling consumer. Support inline keyboards, callbacks, contextual replies, persistent editable status, pagination, Markdown summaries and on-demand detailed logs. Enable space, repository and agent selection and notification preferences.
- Add commands incrementally: `/start`, `/spaces`, `/new`, `/backlog`, `/queue`, `/tasks`, `/agents`, `/approvals`, `/repos`, `/review`, `/previews`, `/logs`, `/resume`, `/cancel`, `/deployments`, `/health`, `/settings`.
- Optional private forum topics cover dashboard, backlog, approvals, questions, activity, PRs, previews, deployments and alerts. Summarize progress and suppress raw-output flooding. Redact sensitive content.
- Persist notifications independently from Telegram. Support retriable delivery and future in-app, Web Push and FCM channels. Use space, repository, task, session and correlation IDs in events as applicable. See [event design](architecture.md#events-and-notifications).
- Mobile flow spans issue creation, priority and agent choice, assignment approval/change/postpone/reject, runtime approval, PR link/check results and opening the preview or requesting changes.

## Scheduling and workspaces

- Select Ready issues with satisfied dependencies in priority/backlog order. Exclude already assigned work, check agent and host capacity, atomically reserve assignments and support alternate agents, postpone and skip.
- Support manual selection, approval-based scheduling by default and autonomous scheduling for explicitly authorized tasks. For significant work use restricted planning, present a plan and require plan approval before implementation.
- Separate active execution, pending human input, pending plan approval, PR review, failed and suspended sessions. Review-ready work releases active slots. Blocked sessions have separate configurable resource limits.
- Use a dedicated branch, worktree, session, agent, metadata and eventual PR per issue. Start from current main, detect branch collisions and merge conflicts, revalidate after conflict resolution, support cancellation and clean up safe worktrees and orphaned sessions. Dependent work waits for prerequisites to merge.

## Pull requests and deployments

- Inspect diff, run tests/lint/type checks, summarize, commit and push the feature branch, open and link the PR, update project status and notify Telegram. Use GitHub Mobile to inspect diffs/checks, leave inline feedback, request changes, approve and merge.
- Accept explicit authorized GitHub review directives such as `/agent` and Telegram change requests. Locate the existing task/session, resume where supported, apply feedback, re-test, push to the existing PR and redeploy its preview. Final merge remains with the owner. Report production deployment status.

## Previews

- Assign a stable URL for each eligible PR. Create on open, rebuild/redeploy on commits, report health/failures, destroy on close or merge, recreate on reopen and support on-demand recreate and configurable TTL.
- Start with web apps. Prefer Vercel for suitable frontends and per-PR Compose stacks behind Traefik for full-stack apps. Use hosted Actions for ARM64 artifacts published to GHCR where practical. A trusted deployment service consumes validated images.
- Isolate app containers, networks, databases and restricted roles, object storage and Redis resources only where necessary. Use independent migrations, synthetic data and development authentication.
- Prefer private Tailscale access. Validate DNS, HTTPS and both browser/server reachability when combining Vercel with private services.
- Remove only owned containers, routes, networks, volumes, databases, roles and storage. Apply image retention and provider deployment deletion where supported and required. Clean up safe completed worktrees and reconcile abandoned previews. Native and Unity artifact previews are deferred.

## Operations and future clients

- Inventory the actual Pi first and reuse working installations. Candidate tooling includes Pi OS/Linux, Node/NVM, Herdr, Docker/Compose, n8n, Traefik, Tailscale, GitHub/Git and Termius. Verify versions, ARM64 and supported contracts.
- Start with provisional limits of two active agents, one heavy build, two previews, 60-minute approval timeout and 48-hour preview TTL. Monitor CPU, RAM, disk, temperature, container usage, runtime, queue, blocked sessions and preview count. Use container limits, remote inference and hosted CI. Tune from measurements.
- Recover from host/power/app/Herdr restarts, terminated sessions, network/API failure, duplicate callbacks/events, expiry, partial worktree/PR/preview operations and diverging GitHub state. Use durable reconciliation, bounded retries, actionable failures and manual recovery.
- n8n may trigger sync, scheduling, reminders, digests, GitHub/preview/deployment notifications, monitoring and garbage collection through authenticated core APIs. Core owns lifecycle, reservations, approvals, state and security.
- A future custom client adds per-space dashboards, conversations/live activity, approval inbox, push/history, Kanban, terminal, diffs, PRs, previews, deployments and multiple hosts. Use shared APIs for task/space/agent/log/approval/preview/event/notification operations. React PWA and optional later native client are deferred. See [Phase 11](phases/11-custom-client.md).
