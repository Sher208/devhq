# Phase 4 — GitHub backlog

## Objective

Manage issue intake and prioritization from the phone with GitHub authoritative.

## Scope

Repository registration, GitHub Projects, issue templates, status/priority/dependency sync and Telegram views.

## Out of scope

Reservations, agent execution, review publishing and preview infrastructure.

## Prerequisite phases

3

## Required architecture context

[Architecture section](../architecture.md#component-boundaries), [ADR 0003](../decisions/0003-operational-state.md) and [integration contracts](../api.md).

## Functional requirements

Support issue templates covering problem, requirements, constraints, dependencies, acceptance and tests. Expose categories, P0–P3, complexity, repo, agent, mode and ordering. Map GitHub statuses and handle native dependencies when supported.

## Non-functional requirements

Least-privilege scoped GitHub access. Paginate reads, handle duplicate events and expose partial sync failures.

## Relevant security constraints

Follow [the phase security controls](../security.md#interfaces-and-network) and the mandatory controls applicable to every operation.

## Implementation tasks

- [ ] 04.1 Register repositories and configure Projects fields/templates
- [ ] 04.2 Implement GitHub issue create and state/priority sync
- [ ] 04.3 Add Telegram creation, backlog browsing and prioritization

## Relevant API contracts

Repository register/list, create issue, list paginated backlog and update priority. Return canonical issue IDs and links. Validate project field identifiers and dependency references.

## Database changes

Repositories and issue references with space/repository uniqueness and sync metadata. GitHub owns issue descriptions and requirements.

## Testing strategy

Test pagination, authorization, duplicate create retry, field mappings, missing dependencies and GitHub outages.

## Acceptance criteria

Owner can create and prioritize a task on a phone and see consistent GitHub and Telegram state.

## Verification steps

Use a test repo and project. Create via Telegram, change priority in each interface and confirm sync plus dependency display.

## Rollback considerations

Disable sync, preserve canonical GitHub issues and remove only explicitly owned test configuration with authorization.

## Known uncertainties

GitHub plan permissions, native dependencies and polling versus authenticated events.

## Implementation status

Paused at the owner's request to complete Phase 3. Task 04.2 has a locally tested read-only GitHub issue listing adapter; it is not wired into an application or tested against GitHub. Tasks 04.1–04.3 remain open. Phase 3's durable space identity, migrations and recovery remain prerequisites for the Phase 4 acceptance gate. The checkout has no Git remote and GitHub CLI authentication failed; a disposable repository and Project and valid access are needed for live verification. No GitHub or Telegram configuration has been changed. General Telegram approval delivery remains disabled, with manual Codex approval as the fallback.
