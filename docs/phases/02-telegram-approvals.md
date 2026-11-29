# Phase 2 — Telegram runtime approvals

## Objective

Prove genuine runtime approval round trips for Codex and one other supported agent.

## Scope

Private single-consumer long-poll bot, controlled sessions and redacted approval history.

## Out of scope

Scheduling, production API and PostgreSQL migration.

## Prerequisite phases

1

## Required architecture context

[Architecture section](../architecture.md#runtime-and-approvals), [ADR 0005](../decisions/0005-approval-milestone.md) and [integration contracts](../api.md).

## Functional requirements

List sessions and send prompts. Notify on real permissions and separate clarifications. Include available space/repo/issue/session, operation, directory, reason, scope, choices and redacted context. Support approve once, decline, details, cancel, manual access and custom clarification. Enable session-scoped approval only with native support.

## Non-functional requirements

Allowlist users and chats, use opaque IDs, serialize decisions, fail closed on stale or uncertain state, invalidate interim pending requests after restart and record outcomes.

## Relevant security constraints

Follow [the phase security controls](../security.md#runtime-approvals) and the mandatory controls applicable to every operation.

[Telegram controls](../security.md#interfaces-and-network) also apply. Read [ADR 0002](../decisions/0002-runtime-approvals.md) before selecting a delivery mechanism.

## Implementation tasks

- [ ] 02.1 Select bot SDK and implement allowlisted long polling
- [ ] 02.2 Integrate genuine Codex requests and decision delivery
- [ ] 02.3 Add clarification routing and replay/expiry checks
- [ ] 02.4 Repeat the controlled approval flow with a second ARM64-supported provider

## Relevant API contracts

Internal session list/prompt, request display and typed decision/clarification operations. Callback carries opaque request identity and offered decision reference. Bind decisions to actor, session and current request.

## Database changes

No PostgreSQL migration. Keep prototype request state and a redacted decision record. Transfer durable semantics to Phase 3.

## Testing strategy

Test expired/duplicate/unauthorized callbacks, changed prompts, session termination and restart. Exercise both approve and decline across controlled runs.

## Acceptance criteria

Both agents produce genuine approvals delivered to Telegram. An owner decision reaches the correct live request, an outcome is observed and the decision is recorded.

## Verification steps

Use two sandboxed test sessions, confirm request details on phone and correlate each callback with one observed outcome. Confirm unsupported cases use manual access.

## Rollback considerations

Stop the consumer, invalidate pending requests, close disposable sessions and protect the bot token and retained evidence.

## Known uncertainties

SDK selection, second provider, native hooks/App Server compatibility and reliable terminal request delivery.

## Implementation status

Planning opened 2026-11-29 at the owner's request. Tasks 02.1–02.4 remain open. Phase 1 is complete: Herdr and a native app-server shared a Codex thread, and a real permission request was seen and canceled manually. Telegram approval delivery is still gated because the independent native observer did not receive the request event shown in the TUI. The owner currently uses Codex only; the second-provider milestone remains in the roadmap pending a later decision or controlled Phase 2 test. See [progress](../progress.md) for the live gate.
