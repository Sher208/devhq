# Phase 1 — Herdr proof of concept

## Objective

Run and observe one interactive Codex session through Herdr.

## Scope

Controlled disposable workspace with a benign genuine permission request, programmatic prompt/output and manual visibility.

## Out of scope

Telegram, persistent backend, arbitrary keystroke forwarding and publishing.

## Prerequisite phases

0

## Required architecture context

[Architecture section](../architecture.md#runtime-and-approvals), [ADR 0002](../decisions/0002-runtime-approvals.md) and [integration contracts](../api.md).

## Functional requirements

Start and identify a Codex session, deliver a controlled prompt, observe output and transitions, detect and classify a real blocked state, inspect the actual request and verify Herdr/Termius access. Validate safe interaction or document the manual fallback.

## Non-functional requirements

Capture only redacted evidence. Confirm exact version compatibility and keep unsupported operations explicit.

## Relevant security constraints

Follow [the phase security controls](../security.md#runtime-approvals) and the mandatory controls applicable to every operation.

## Implementation tasks

- [x] 01.1 Launch, identify and observe a disposable session
- [x] 01.2 Produce and inspect a genuine permission request
- [x] 01.3 Verify safe interaction, cancellation and manual access

## Relevant API contracts

Use the verified session/workspace identifier and supported start, prompt, status, output and interrupt operations. Capture request identity and offered choices if available.

## Database changes

None.

## Testing strategy

Exercise a normal run, blocked-state classification and a disappeared or changed prompt. Verify fallback when classification or delivery is ambiguous.

## Acceptance criteria

A controlled Codex agent can be started, observed and interacted with programmatically. The real request and delivery capability are documented.

## Verification steps

Compare programmatic status with Herdr/Termius for the same session, record redacted request evidence and close the test session.

## Rollback considerations

Terminate the dedicated session, retain redacted evidence and preserve unrelated files or sessions.

## Known uncertainties

Whether Herdr offers sufficient request identity and race-safe delivery, and whether native interfaces control this session.

## Implementation status

Started 2026-11-29 at the owner's request. The owner's Herdr shell reported `HERDR_ENV=1` and pane `w3:p3`. A dedicated workspace `w4` was created with `/tmp` as cwd and the installed NVM Node/Codex bin directory on PATH. `herdr agent start devhq_phase1 --kind codex --pane w4:p1` returned `idle`, `interactive_ready=true`. `herdr agent prompt ... --wait` returned `done`, and a 30-line agent read showed the exact requested `DEVHQ_PHASE1_OK` reply. This completes 01.1; the redacted command responses were supplied by the owner from the Herdr shell because this execution tool's shell lacks Herdr pane context.

A second prompt asked for one `curl -I https://example.com` request. It failed DNS resolution under the sandbox. Codex requested network permission, but automatic approval review rejected escalation because that environment does not allow escalated command permissions. Herdr returned `done`; no live blocked approval prompt was observed in `w4:p1`. Do not count this as completion of 01.2.

The installed Codex 0.172.0 `app-server generate-json-schema` exposes `item/commandExecution/requestApproval` and an explicit decision response. A disposable stdio app-server probe initialized, started an ephemeral thread in `/tmp` with `approvalPolicy=on-request`, `approvalsReviewer=user`, and `sandbox=workspace-write`, then sent a turn requesting the same harmless HEAD command. The live server emitted `item/commandExecution/requestApproval` with a request ID and matching thread ID, turn ID, and item ID. The probe replied `decline` and terminated. This proves a structured native approval round trip for that **separate app-server thread**. It does not prove that the native endpoint can control the Herdr-launched TUI session; that binding and safe prompt-change handling remain open. The live probe required normal user-profile access because the execution sandbox made Codex's profile read-only; it made no repository or host configuration changes.

On 2026-11-29 the owner requested Phase 2 planning before this milestone closed. The next proof used a Codex TUI connected with `--remote` to a private app-server endpoint. Automated approval delivery remains gated by the routing checks below.

Later the same day, a private app-server Unix socket (0600 in a 0700 temporary directory) and a Herdr-visible Codex TUI were started in dedicated workspace `w5`, pane `w5:p1`, with `codex --remote unix://... --ask-for-approval on-request`. A Herdr prompt produced the exact marker `DEVHQ_NATIVE_SAME_SESSION_OK`; the same app-server's `thread/read` found that marker in the newly created `/tmp` thread. This proves the TUI and native endpoint share a thread.

The native client then submitted a harmless `curl -I https://example.com` turn to that marker-verified thread. `turn/start` succeeded; Herdr reported `blocked` and the owner's TUI showed the exact command, network/DNS reason, and Yes, session-scoped Yes, and No/Esc choices. This completes 01.2. The observing native WebSocket connection received no `item/commandExecution/requestApproval` before its 100-second timeout, even though the TUI displayed the prompt. The owner used the TUI's Esc choice; Herdr returned `idle`, and native `thread/read` reported the turn `interrupted`. This confirms a manual cancellation path, not native decision delivery to the observing client. Why the approval request routed to the TUI instead of the observer remains unresolved; do not deliver Telegram decisions through this connection until the routing contract is proved.

Task 01.3 is complete with the owner viewing the same blocked prompt in Herdr and selecting its explicit Esc choice. Herdr returned `idle`; the native turn history recorded `interrupted`. This is a tested manual cancellation and recovery path. Termius phone access was not tested, so Herdr TUI is the verified manual surface. The test did not approve network access or modify repository/host configuration. Cleanup: Herdr closed `w5`; `w4` was already absent (`workspace_not_found`). The exact disposable app-server process was terminated, its socket disappeared, and its empty private temporary directory was removed.

**Phase 1 milestone complete.** Controlled launch, prompt/output, a genuine blocked request, manual visibility and cancellation were observed for one Codex session. Structured approval delivery from an independent native observer remains unsupported for this Herdr-visible session until Phase 2 establishes how request routing and decision ownership work. The separate stdio app-server round trip does not fill that gap.
