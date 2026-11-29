# Phase 3 — Core application and persistence

## Objective

Make the core authoritative and recover approvals and notifications after restart.

## Scope

Modular services, Fastify boundary as needed, project spaces, PostgreSQL and notification/audit infrastructure.

## Out of scope

Backlog synchronization, automated scheduling and PR publishing.

## Prerequisite phases

2

## Required architecture context

[Architecture section](../architecture.md#state-and-recovery), [ADR 0003](../decisions/0003-operational-state.md) and [integration contracts](../api.md).

Use the [notification model](../architecture.md#events-and-notifications) and [runtime safety rules](../security.md#runtime-approvals).

## Functional requirements

Persist spaces, sessions, permissions, decisions, delivery states, audit and notifications. Define separate lifecycle transitions. Scope requests to spaces. Reconcile pending versus live requests after startup and restore only provably valid states.

## Non-functional requirements

Transactional mutations, uniqueness, versioned migrations and bounded retries. Prevent duplicate delivery and preserve audit through interruption.

## Relevant security constraints

Follow [the phase security controls](../security.md#execution-and-secrets) and the mandatory controls applicable to every operation.

## Implementation tasks

- [x] 03.1 Establish core services and PostgreSQL migrations
- [x] 03.2 Add spaces and session/approval persistence
- [x] 03.3 Publish typed events and retry notification delivery
- [x] 03.4 Reconcile restarts and uncertain delivery

## Relevant API contracts

Space list/create, agent status/logs, approval inbox/respond and health as needed. Telegram calls application services with validated actors. Notification adapter reports delivery independent of action outcome.

## Database changes

Spaces, users/preferences as needed, sessions/capabilities, approval requests and decisions, notifications/deliveries and audit. Add outbox only if required.

## Testing strategy

Migration tests, transaction/concurrent decision tests, restart with valid/stale sessions and failure injection across commit and external delivery.

## Acceptance criteria

State survives restart, stale requests fail closed and Telegram can be swapped without moving business logic.

## Verification steps

Restart during pending and delivery states against a test database. Verify persisted decisions, audit and delivery retry without repeated action.

## Rollback considerations

Use tested rollback or restore prior compatible data and service versions. Preserve audit and reconcile unresolved actions before resuming.

## Known uncertainties

Database deployment and migration tool, event persistence approach and provider restoration capabilities.

## Implementation status

Phase 3's milestone is complete with the owner's existing Phase 2 deferral. General Telegram approval delivery stays disabled; manual Codex access is the approval fallback. The pinned `pg` driver, core bootstrap, space service and versioned migration runner have been tested with a disposable ARM64 PostgreSQL 16.16 Docker container. Concurrent migration, checksum drift, idempotence and rollback checks passed.

Space, session, capability, permission and approval decision persistence are implemented with scoped authorization, atomic transitions and audit, completing task 03.2. PostgreSQL tests cover persistence, decision races, permissions and failure paths. A read-only Telegram `/spaces` command uses the actor/chat allowlist and space membership; local operator commands administer permissions and record evidence-based reconciliation. These do not enable provider decision delivery.

Typed event publication is idempotent; notification delivery has bounded retries for confirmed non-delivery and audited handling of uncertain outcomes. Tests cover independent fake and Telegram adapters, notification claims, and a forcibly interrupted core process. After restart, an operator-confirmed non-delivery was retried without repeating the persisted decision. Telegram accepted one controlled notification and the database recorded delivery; phone receipt was not independently confirmed.

No provider adapter can presently prove request liveness after restart. Recovery therefore marks all previously active sessions unknown, pending requests stale and unsent decisions invalidated; interrupted sends become uncertain and require reconciliation. Restoration of live requests is unsupported, not verified. Runtime approval delivery remains disconnected. Verify provider reconciliation and complete the deferred Phase 2 safety proof before enabling that delivery or treating stored requests as live. These limits carry into downstream phases.
