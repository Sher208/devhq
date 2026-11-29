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

The registered repository and Project mapping, issue create and dependency intents, Project priority operations, read-only status mapping and opt-in Telegram commands are implemented. The test Project has P0–P3 Priority, the required workflow Status options, and Category, Complexity, Agent preference, Execution mode and Backlog order fields. Todo maps to Backlog; existing Status option IDs were retained. The repository contains an issue form, but it has not been deployed to the separate test repository. Project metadata is exposed read-only alongside priority and status.

Live GitHub tests created synthetic [issue 1](https://github.com/Sher208/testing-automation/issues/1), [issue 2](https://github.com/Sher208/testing-automation/issues/2) and [issue 3](https://github.com/Sher208/testing-automation/issues/3). Issue 1's Project priority was set and read back as P2. Native dependencies were created and read. The first dependency create returned an unexpected response shape and was marked uncertain; a read of GitHub established the link and the disposable test record was reconciled. The adapter was corrected and verified on a subsequent link. Test issues and Project configuration are retained.

Tasks 04.1–04.3 and the acceptance gate remain open: the issue form has not been installed in the empty test repository; metadata and status edits are not exposed through Telegram; two-way phone verification, restart and reconciliation experience need live proof. Native dependency creation is limited to issues in the selected repository, and ambiguous creates or updates require operator reconciliation. General Telegram approval delivery remains disabled.
