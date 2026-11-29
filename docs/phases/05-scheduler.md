# Phase 5 — Scheduler and assignment approvals

## Objective

Select eligible issues and gate assignment and implementation.

## Scope

Manual, approval-based and explicitly authorized autonomous modes, significant-task planning gate and resource-aware reservations.

## Out of scope

Parallel worktree rollout, automated publishing and previews.

## Prerequisite phases

2, 3, 4

## Required architecture context

[Architecture section](../architecture.md#state-and-recovery), [ADR 0003](../decisions/0003-operational-state.md) and [integration contracts](../api.md).

## Functional requirements

Select unassigned Ready issues with merged dependencies by priority and backlog order. Enforce agent and host budgets. Allow approve/change agent/postpone/skip. Restrict planning and require plan approval before implementation. Release active slots at review and cap blocked sessions separately.

## Non-functional requirements

Atomic reservation and idempotent starts even with concurrent ticks. Surface host pressure and stalled reservations.

## Relevant security constraints

Follow [the phase security controls](../security.md#execution-and-secrets) and the mandatory controls applicable to every operation.

## Implementation tasks

- [ ] 05.1 Model eligibility, budget and atomic reservations
- [ ] 05.2 Implement assignment decisions and execution modes
- [ ] 05.3 Add restricted planning and approval gate
- [ ] 05.4 Expose queue and reconcile interrupted reservations

## Relevant API contracts

Scheduler tick, task assign/postpone/skip, plan submit and approve, queue status. All decisions authorize actor, target and live state.

## Database changes

Tasks, executions, reservations and gates with active reservation uniqueness and timestamps.

## Testing strategy

Test ordering, blockers, capacity, concurrent ticks, replay, lost service and plan rejection.

## Acceptance criteria

The next eligible Ready issue is proposed when capacity exists and starts only under configured assignment and plan policies.

## Verification steps

Seed competing issues, simulate low resources, race scheduler ticks and demonstrate one allowed start after required decisions.

## Rollback considerations

Stop scheduler triggers and reconcile or release reservations while preserving running state and decisions.

## Known uncertainties

Resource thresholds and agency capabilities for enforceable read-only planning.

## Implementation status

Not started.
