# Phase 10 — Production hardening

## Objective

Validate dependable and recoverable Raspberry Pi operation.

## Scope

Isolation improvements, integration and recovery coverage, health/alerts, backup and restore, troubleshooting and capacity measurement.

## Out of scope

Custom UI and new product features.

## Prerequisite phases

3, 6, 7, 8, 9

## Required architecture context

[Architecture section](../architecture.md#state-and-recovery), [ADR 0004](../decisions/0004-authority.md) and [integration contracts](../api.md).

## Functional requirements

Test duplicate/concurrent approvals, app/host/Herdr restart, agent loss, network/API interruption, partial operations and preview cleanup. Monitor CPU, RAM, disk, temperature, containers, queue, session duration and previews. Document manual recovery and backup/restore.

## Non-functional requirements

Keep privileged or production changes owner-authorized. Use bounded retries, redacted alerts and measured resource budgets.

## Relevant security constraints

Follow [the phase security controls](../security.md#host-changes) and the mandatory controls applicable to every operation.

Verify [execution isolation](../security.md#execution-and-secrets), [approval safety](../security.md#runtime-approvals), [network boundaries](../security.md#interfaces-and-network) and [preview ownership](../security.md#publishing-and-previews).

## Implementation tasks

- [ ] 10.1 Validate and improve execution boundaries
- [ ] 10.2 Exercise recovery and failure matrix
- [ ] 10.3 Add metrics and alerts
- [ ] 10.4 Rehearse restore and document operations

## Relevant API contracts

Health/readiness, operational metrics and alert delivery. Document authenticated and private access boundaries.

## Database changes

Only evidence-driven migrations. Document retention, backup, restore and schema compatibility.

## Testing strategy

End-to-end failure injection and restore rehearsal against non-production. Measure representative concurrent runs, resource pressure and cleanup.

## Acceptance criteria

Pi operates within measured budgets, recovery works for documented scenarios and owner has actionable alerts and runbooks.

## Verification steps

Run a controlled outage/restore drill, compare persisted decisions and delivery status, verify alerts and record measured resource limits.

## Rollback considerations

Restore known-good release/configuration with compatible data, pause workers and reconcile external operations before restarting.

## Known uncertainties

Available isolation primitives, capacity limits and owner-approved recovery objectives.

## Implementation status

Not started.
