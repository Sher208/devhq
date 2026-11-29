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

- [ ] 01.1 Launch, identify and observe a disposable session
- [ ] 01.2 Produce and inspect a genuine permission request
- [ ] 01.3 Verify safe interaction, cancellation and manual access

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

Not started.
