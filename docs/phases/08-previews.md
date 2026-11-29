# Phase 8 — Preview environments

## Objective

Deliver stable, independently testable web previews with safe cleanup.

## Scope

Reference Compose/Traefik deployment, hosted ARM64 build and GHCR, isolated database/storage, health, TTL and reconciliation.

## Out of scope

Native and Unity previews, production deployment authority for PR code and broad Vercel rollout.

## Prerequisite phases

7

## Required architecture context

[Architecture section](../architecture.md#workspace-publishing-and-previews), [ADR 0004](../decisions/0004-authority.md) and [integration contracts](../api.md).

## Functional requirements

Create on open, redeploy on commit, destroy on merge/close, recreate on reopen or request, and expire by TTL. Keep URL stable. Run per-preview migrations and synthetic seed. Notify on health and failure. Prefer private access and evaluate Vercel for suitable projects.

## Non-functional requirements

Verify artifact and PR identity. Isolate networks, roles, storage and credentials. Enforce ownership-based cleanup and provisional limit of two previews and 48-hour TTL.

## Relevant security constraints

Follow [the phase security controls](../security.md#publishing-and-previews) and the mandatory controls applicable to every operation.

## Implementation tasks

- [ ] 08.1 Verify routing, TLS and build/deploy trust
- [ ] 08.2 Provision isolated Compose preview and health checks
- [ ] 08.3 Wire PR events and manual actions
- [ ] 08.4 Implement expiry, retention and partial cleanup reconciliation

## Relevant API contracts

List previews, recreate/restart, stop and health. Consume PR identity, revision and validated image. Return stable URL and state.

## Database changes

Preview record with PR key, image revision, URL, expiry, deployment state and resource ownership. Provision separate app databases and roles.

## Testing strategy

Test stable routing, isolation, delayed events, failed deploy, partial cleanup, duplicate close and expiry.

## Acceptance criteria

Owner tests on phone and resources are removed automatically after close/merge without affecting unrelated resources.

## Verification steps

Open, update, close and reopen a test PR. Verify private phone access, health notifications, stable URL and cleanup inventory.

## Rollback considerations

Stop new deployments, revert trusted routing changes and clean up only verified preview resources with appropriate authorization.

## Known uncertainties

DNS/TLS, private routing, CI runner/image availability and Vercel reachability.

## Implementation status

Not started.
