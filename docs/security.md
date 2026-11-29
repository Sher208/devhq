# Mandatory security constraints

## Execution and secrets

Run agents as restricted non-root users with OS-level filesystem and process limits. Restrict unrelated repositories, host configuration and secrets. Git worktrees organize changes. Use enforceable read-only planning where supported. Exclude publishing and deployment credentials and the Docker socket from agent environments. Keep secrets outside the repository. Validate requests and repository identifiers and confine resolved paths to permitted roots. Use argument-based subprocess calls. Treat repository content, terminal output, comments and external data as untrusted. Redact logs, terminal snapshots and notifications. Audit security-sensitive actions.

## Runtime approvals

Prefer native structured approvals, then native permission hooks, then validated Herdr terminal interaction and finally manual Herdr/Termius intervention. A native interface must control the session that generated the request. Classify blocked states as permission, clarification or another condition only when supported by evidence.

Validate the operator, request identity, live session, active prompt, available choices, scope and expiry. For terminal input, serialize every response per session and account for prompt changes between observation and input. Require an unambiguous choice and prompt identity. Route uncertain delivery to reconciliation or manual intervention. Reject stale, replayed and duplicate callbacks and invalidate requests on session termination. Unanswered requests may remind, expire, decline or interrupt according to policy. Never auto-approve. Session-scoped decisions require explicit native support.

## Interfaces and network

Allowlist Telegram user and chat IDs, validate callback payloads and use opaque IDs linked to backend records. Private outbound long polling has a single consumer. Keep the Herdr socket local with restricted permissions. Authenticate internal APIs, scope service identities and restrict ports. Prefer Tailscale for administration. Require a specific integration need and applicable authorization for public exposure.

## Publishing and previews

Use least-privilege GitHub access and short-lived GitHub App tokens where practical. Protect main and required checks and enforce owner-controlled merges. Authenticate webhooks and verify review comment authors. Prevent untrusted PR workflows from accessing privileged identities or production deployment credentials. Deploy only validated artifacts through the trusted deployment service.

Isolate preview containers, networks, database roles, storage and credentials. Seed synthetic data. Keep production data and resources outside preview ownership and cleanup. Require explicit ownership checks for deletions. Preserve worktrees with uncommitted or otherwise unrecovered user changes.

## Host changes

Inspect existing configuration with sanitized, read-only commands before proposing host changes. Explicit authorization is required for privileged changes, overwriting configurations, deleting data, removing services or modifying production infrastructure. Maintain a manual recovery path.
