# Phase 2 — Telegram runtime approvals

## Objective

Prove a genuine runtime approval round trip for Codex. The owner deferred the second-provider exercise until they use another provider.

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

- [x] 02.1 Select bot SDK and implement allowlisted long polling
- [ ] 02.2 Integrate genuine Codex requests and decision delivery
- [ ] 02.3 Add clarification routing and replay/expiry checks
- [ ] 02.4 Deferred by owner: repeat the controlled approval flow when a second ARM64-supported provider is adopted. This is no longer a Phase 2 closure gate.

## Relevant API contracts

Internal session list/prompt, request display and typed decision/clarification operations. Callback carries opaque request identity and offered decision reference. Bind decisions to actor, session and current request.

## Database changes

No PostgreSQL migration. Keep prototype request state and a redacted decision record. Transfer durable semantics to Phase 3.

## Testing strategy

Test expired/duplicate/unauthorized callbacks, changed prompts, session termination and restart. Exercise both approve and decline across controlled runs.

## Acceptance criteria

Codex produces a genuine approval delivered to Telegram. An owner decision reaches the correct live request, an outcome is observed and the decision is recorded.

## Verification steps

Use sandboxed Codex test sessions, confirm request details on phone and correlate each callback with one observed outcome. Confirm unsupported cases use manual access.

## Rollback considerations

Stop the consumer, invalidate pending requests, close disposable sessions and protect the bot token and retained evidence.

## Known uncertainties

SDK selection, second provider, native hooks/App Server compatibility and reliable terminal request delivery.

## Implementation status

The owner deferred the restricted worker and approve-once, chose manual Codex access for approvals, and requested proceeding to Phase 3. General Telegram approval delivery remains disabled. Tasks 02.2 and 02.3 remain unchecked; this is a deferral, not completion of their acceptance criteria.

The in-memory approval and clarification components reject duplicate registration of the same native request identity, including after delivery or uncertainty. A shared connection-scoped lock enforces this across both components when injected into both. Tombstones are in memory and grow for the lifetime of the connection; bounded retention and restart reconciliation remain open before general use. A controlled clarification router binds replies to actor and message and refuses secrets, multiple questions and unrecognized questions or options. It accepts only a fixed synthetic probe question and choices and is connected to a separate controlled bot probe. A local native Codex request/answer/resolution/completion round trip passed. The owner also confirmed the phone probe reported `Clarification sent; Codex turn status: completed.` after their reply; this correlates a Telegram answer with the live request and turn completion.

Task 02.3 has started with a standalone, in-memory single-question clarification state component. Local tests cover actor binding, expiry, replay, invalidation and uncertain delivery. An injectable session lock now permits approval and clarification state to serialize together; callers must supply the same instance. The separate controlled probe connects it to Telegram and Codex; general routing remains disabled. Multi-question and secret handling beyond fail-closed refusal, use of the shared lock in a combined bot, and general live clarification routing remain open.

Task 02.1 has a grammY 1.48.0 TypeScript prototype with outbound long polling, strict private user and chat allowlists, and an exclusive local consumer lock. Only `/start` and `/status` are active; callback queries receive an unavailable response. Local policy tests and type checking pass. The owner created `@trash_devhq_bot`, verified the numeric allowlist IDs without sharing the token, ran the consumer on the Pi and received the expected `/status` response on the phone. Unauthorized-account behavior has only local policy test coverage; live group-disable settings have not been confirmed. See the [runbook](../operations.md#phase-2-telegram-prototype). Tasks 02.2–02.3 remain open; task 02.4 is deferred. Phase 1 is complete: Herdr and a native app-server shared a Codex thread, and a real permission request was seen and canceled manually. Telegram approval delivery is still gated because the independent native observer did not receive the request event shown in the TUI. The owner deferred the second-provider exercise until they use another provider. See [progress](../progress.md) for the live gate.

Task 02.2 is in progress. A bridge-owned stdio Codex 0.172.0 connection received a genuine command approval with matching thread, turn and item IDs. It sent an exact-RPC-ID decline and observed `turn/completed`. The command field included the requested HEAD operation but was wrapped, so the proof did not require byte-for-byte command equality. A separate Telegram probe offers only **Decline once** for this fixed disposable request, binds callbacks to the allowed actor/chat and live RPC ID, expires them after 90 seconds and rejects replay. The owner tapped Decline once on the phone and reported "Codex turn completed after your decline." A follow-up disposable local run also matched the structured `item/completed` status `declined` for the same item ID. These are two controlled runs; the phone run predates native item-status checking. Approve-once and Herdr-session delivery remain disabled. See the [runbook](../operations.md#phase-2-telegram-prototype).

The installed Codex schema confirms a separate experimental typed clarification request (`item/tool/requestUserInput`) and a native `serverRequest/resolved` notification. The prototype now rejects callbacks after matching native resolution. Text cannot be attached to a command approval decision. A future typed Telegram answer should respond only to a matching live clarification; a next prompt typed while approval is pending can be queued locally until the turn completes. Codex 0.172.0 has no client queue submission method in its generated schema, so the queue requires DevHQ ownership and recovery rules. No typed or queued Telegram control is active yet.

The owner reran `/probe`, tapped **Decline once** and reported “Codex turn completed; native item status is declined.” The phone action and native item outcome are now correlated in one controlled run. The command was declined; no network permission was approved. Task 02.2 remains open for a restricted worker, manual access to its session and an approve-once proof before general delivery can be considered. A local feasibility check found bubblewrap 0.8.0 and verified UID/GID 65534 inside a disposable user namespace; it did not establish host-identity separation, a safe Codex worker or a credential boundary.
