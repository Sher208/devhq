# Phase 7 — Pull requests and reviews

## Objective

Publish verified changes and handle authorized review feedback with human merging.

## Scope

Diff, checks, commits, feature branch pushes, PR lifecycle, review feedback and Telegram summaries.

## Out of scope

Preview provisioning, automatic merges and direct main pushes.

## Prerequisite phases

6

## Required architecture context

[Architecture section](../architecture.md#workspace-publishing-and-previews), [ADR 0004](../decisions/0004-authority.md) and [integration contracts](../api.md).

## Functional requirements

Run tests/lint/type checks, summarize diff, commit and publish through scoped identity, link issue, update project and notify. Validate authorized GitHub /agent and Telegram change requests, resume where supported and update existing PR after re-testing.

## Non-functional requirements

Isolate publishing credentials. Preserve branch protection. Reconcile duplicate events and partial pushes/PR creation.

## Relevant security constraints

Follow [the phase security controls](../security.md#publishing-and-previews) and the mandatory controls applicable to every operation.

Apply [untrusted input handling](../security.md#execution-and-secrets) to review feedback.

## Implementation tasks

- [ ] 07.1 Implement local diff/check gate
- [ ] 07.2 Implement trusted publisher and issue linkage
- [ ] 07.3 Handle authorized review feedback and update PR
- [ ] 07.4 Integrate GitHub Mobile review evidence and notifications

## Relevant API contracts

Publish execution, resolve PR by task/branch, apply verified review request, query review state. Emit PR events for future previews.

## Database changes

PR reference, publication status and review event deduplication keys.

## Testing strategy

Test failing checks, partial publish, duplicate events, spoofed feedback and branch protection.

## Acceptance criteria

Owner reviews, requests changes and merges an agent-generated PR from GitHub Mobile.

## Verification steps

Open a test PR, review from phone, leave authorized feedback, verify additional commit and required checks, then merge as owner.

## Rollback considerations

Disable publisher and review ingestion. Keep branches, PRs and evidence available for manual recovery.

## Known uncertainties

GitHub App versus bot identity, webhook versus polling, available protected-branch enforcement.

## Implementation status

Not started.
