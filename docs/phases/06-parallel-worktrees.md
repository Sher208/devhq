# Phase 6 — Parallel development

## Objective

Run independent features concurrently in isolated worktrees.

## Scope

Branch/worktree provisioning, independent Herdr sessions, configurable concurrency, second-agent workspace validation and safe cleanup.

## Out of scope

Automated PR publication, previews and second-agent support beyond validated capabilities.

## Prerequisite phases

5

## Required architecture context

[Architecture section](../architecture.md#workspace-publishing-and-previews), [ADR 0004](../decisions/0004-authority.md) and [integration contracts](../api.md).

## Functional requirements

Sync latest main, allocate collision-safe branch/worktree per task, track session/workspace identity, handle cancellation and partial setup, detect conflicts, revalidate resolutions and preserve dirty worktrees. Dependent tasks wait for prerequisite merges.

## Non-functional requirements

Enforce process/filesystem isolation. Start with two active agents and one heavy build as provisional limits. Bound blocked sessions separately.

## Relevant security constraints

Follow [the phase security controls](../security.md#execution-and-secrets) and the mandatory controls applicable to every operation.

## Implementation tasks

- [ ] 06.1 Provision and reconcile task worktrees
- [ ] 06.2 Start concurrent sessions and validate second provider
- [ ] 06.3 Implement cancellation, conflict checks and safe cleanup

## Relevant API contracts

Provision/start, inspect, cancel, resume where supported and cleanup operations identify task, branch, worktree and session.

## Database changes

Worktree ownership, path, branch, session links and lifecycle state.

## Testing strategy

Race branch creation, simulate partial provisioning, verify dirty-worktree preservation, isolation, cancellation and second-provider behavior.

## Acceptance criteria

Two unrelated issues run concurrently without sharing uncommitted changes. A validated second agent works through the same lifecycle where supported.

## Verification steps

Run controlled tasks in separate worktrees, cancel one, simulate a conflict and verify the other stays intact. Confirm dirty worktree protection.

## Rollback considerations

Disable new parallel runs, close explicitly owned sessions and preserve dirty or ambiguous paths for owner recovery.

## Known uncertainties

Pi capacity, per-provider session features and Git conflict/revalidation conventions.

## Implementation status

Not started.
