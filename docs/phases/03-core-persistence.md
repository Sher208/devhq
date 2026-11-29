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

- [ ] 03.1 Establish core services and PostgreSQL migrations
- [ ] 03.2 Add spaces and session/approval persistence
- [ ] 03.3 Publish typed events and retry notification delivery
- [ ] 03.4 Reconcile restarts and uncertain delivery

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

Started at the owner's request while Phase 2 remains incomplete. General approval delivery and downstream scheduling remain gated by the unfinished Phase 2 checks. A draft [project spaces migration](../../migrations/001_project_spaces.sql) and [test plan](03-persistence-test-plan.md) exist; no migration has run and all Phase 3 tasks remain open. The inspection shell has no PostgreSQL binaries and Docker access is denied. A disposable test database, verified driver and migration runner are needed for task 03.1.
