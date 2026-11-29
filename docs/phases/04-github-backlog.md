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

Resumed after the Phase 3 milestone. Task 04.1 has a locally tested, audited repository registration service and space-scoped listing, but no operator interface, GitHub validation or Project field configuration. Task 04.2 has a locally tested read-only issue adapter, not wired to an application or tested against GitHub. Tasks 04.1–04.3 remain open. The owner selected `Sher208/testing-automation` for testing and authorized creation of the private [DevHQ testing-automation Project](https://github.com/users/Sher208/projects/4), linked to that repository. GitHub CLI can read the Project. Its default Status options are Todo, In Progress and Done; Priority is configured with P0–P3 and its IDs are verified by a read-only adapter; other required fields remain unconfigured. A local issue draft formatter exists but is not wired to an issue creation workflow. The test Project was created and linked; no Telegram configuration has been changed. General Telegram approval delivery remains disabled, with manual Codex approval as the fallback.

A durable issue-create intent foundation now records a draft fingerprint and permits one claim; claimed or uncertain requests cannot be retried automatically. An authenticated trusted operator can record independently verified canonical issue evidence with an audit event. It is not connected to GitHub or Telegram, and all phase tasks and the phone acceptance gate remain open.

A local create adapter now makes a single GitHub request after an atomic, draft-bound claim. It records validated canonical success and leaves all failures uncertain; a marker assists investigation. It is tested with mocked GitHub and PostgreSQL but is not exposed or verified against live GitHub. Dependency validation and operator reconciliation are prerequisites to enabling it.
