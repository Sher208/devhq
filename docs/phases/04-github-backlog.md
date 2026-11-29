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

- [x] 04.1 Register repositories and configure Projects fields/templates
- [x] 04.2 Implement GitHub issue create and state/priority sync
- [x] 04.3 Add Telegram creation, backlog browsing and prioritization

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

**Milestone complete.** All three tasks and the phone acceptance check passed on the Pi. The owner created [issue 5](https://github.com/Sher208/testing-automation/issues/5) in Telegram with issue 1 as a dependency; GitHub confirmed the native dependency. The owner set P1 in Telegram and GitHub confirmed P1, then set P2 in GitHub and Telegram returned P2. Telegram also displayed issue 1 as the dependency. The owner confirmed the bot responds in the private chat.

The owner merged [PR #4](https://github.com/Sher208/testing-automation/pull/4). The issue form exists on `main` and its Git blob hash matches the local form. The test Project has P0–P3 Priority, the required workflow Status options, and Category, Complexity, Agent preference, Execution mode and Backlog order fields. Existing Status option IDs were retained; Todo maps to Backlog. Live tests also created issues 1–3, checked priority, status and category writes and native dependency links. The first dependency test produced an uncertain outcome due to a GitHub response shape; GitHub evidence confirmed the link, the test record was reconciled, and the adapter was corrected and reverified.

`DEVHQ_DISPOSABLE_DATABASE=yes DEVHQ_TEST_DATABASE_URL=<fresh disposable loopback database> npm test` passed all 57 tests on PostgreSQL 16.16; `npm run typecheck`, `git diff --check` and `git status --short` passed. No lint script exists. The temporary Telegram consumers and disposable containers `6d1ba0b40945` and `0d37cb597e46` were stopped; their temporary database data was removed. The test Project, issues and merged form remain in GitHub. No production database or service was changed.

GitHub remains authoritative. Native dependency creation currently accepts references to issues in the selected repository; cross-repository native dependencies can be read but not created through this flow. Uncertain create, dependency and Project field results require trusted-operator reconciliation; see [operations](../operations.md). The Phase 2 restricted worker and general Telegram approval delivery remain deferred; manual Codex approval is the fallback. Phase 5 must respect those existing limitations.
