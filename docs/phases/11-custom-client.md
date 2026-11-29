# Phase 11 — Future custom application

## Objective

Plan a mobile-first client using the same core services.

## Scope

Future React PWA, authenticated API, spaces, backlog, conversations, live sessions, approval inbox, notifications, terminal, diffs/PRs, previews, deployments and multi-host views.

## Out of scope

Current implementation roadmap. Native React Native/Expo client stays optional.

## Prerequisite phases

10 and separate owner authorization

## Required architecture context

[Architecture section](../architecture.md#component-boundaries), [ADR 0001](../decisions/0001-service-boundaries.md) and [integration contracts](../api.md).

## Functional requirements

Support space/task/agent/approval/preview operations and event subscriptions. Include mobile review workflows and history. Preserve Telegram as optional delivery.

## Non-functional requirements

Centralize authorization, validate all live input, scope terminal access and use secure auth such as passkeys where appropriate.

## Relevant security constraints

Follow [the phase security controls](../security.md#interfaces-and-network) and the mandatory controls applicable to every operation.

## Implementation tasks

- [ ] 11.1 Define scope and authentication after authorization
- [ ] 11.2 Build spaces/backlog and review flows
- [ ] 11.3 Add approvals, live activity and notification history
- [ ] 11.4 Evaluate terminal, Web Push and multi-host support

## Relevant API contracts

Authenticated REST and scoped SSE or WebSocket where needed, with shared actors and application services. Candidate stack includes Vite/Next.js, Tailwind/shadcn, TanStack Query, Zustand as needed, xterm.js and Monaco.

## Database changes

Reuse core records. Add device/subscription or host records only once requirements are approved.

## Testing strategy

Mobile/browser tests, auth and scope tests, stale approval checks and transport recovery.

## Acceptance criteria

An approved client can complete core mobile workflows through shared APIs and Telegram remains available.

## Verification steps

Demonstrate space selection, task intake, live approval and preview/review from phone after future implementation.

## Rollback considerations

Disable client and push registrations, preserve core state and continue through Telegram.

## Known uncertainties

Product scope, hosting, auth, live terminal security and multi-host requirements are deferred.

## Implementation status

Deferred. Requires a separate decision after backend hardening.
