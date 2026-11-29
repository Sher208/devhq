# DevHQ agent instructions

DevHQ is a Raspberry Pi-hosted development platform. Telegram provides mobile control and GitHub Mobile provides review and human-controlled merges.

## Start each session

1. Read this file.
2. Read [progress](docs/progress.md) for the current phase, task and approval gate.
3. Read the current phase document linked there.
4. Follow that phase's links to the relevant architecture sections, security rules and ADRs.
5. Use targeted searches such as `rg --files` and `rg -n` to inspect only files needed for the assigned task.

Load the [full requirements](docs/requirements.md) only for work requiring broader product context. Open other phases only to resolve a specific dependency. Work only on the assigned phase or task and stop at its milestone boundary. Phase 0 requires explicit owner approval.

## Architecture and security

- Keep a modular Node.js/TypeScript backend with shared application services. Telegram, Fastify and n8n call those services.
- GitHub owns issues, project requirements, code and pull requests. PostgreSQL owns operational state. Every task and execution belongs to a project space.
- Prefer Herdr for interactive sessions, reuse supported functionality and model provider capabilities explicitly. Confirm installed versions and ARM64 support before integration.
- Treat runtime approvals as decisions for one live request. Validate actor, session, choices, scope and expiry, serialize delivery, reject replay and fail closed. See [security](docs/security.md#runtime-approvals).
- Keep agents restricted and non-root. Worktrees isolate changes. Process and filesystem controls enforce access. Keep deployment and publishing credentials and the Docker socket out of agent environments.
- Keep Herdr local, control endpoints private and merges human-controlled. Validate input and redact sensitive output.
- Inspect existing infrastructure read-only first. Explicit authorization is required for privileged changes, configuration overwrite, data deletion, service removal or production changes.

## Coding and verification

- Add modules when their phase needs them. Reuse existing code and prefer typed, validated boundaries. Avoid speculative services and dependencies.
- Verify external API and CLI contracts against official documentation and installed versions before use. Record unsupported capabilities and assumptions.
- Use versioned migrations, atomic state transitions and idempotent, reconcilable side effects. Use argument-based process invocation.
- Run `git status --short` and `git diff --check`. For new Markdown files verify relative links and any changed phase checklist. Follow the phase's verification steps and run applicable repository test, lint and type-check scripts once they exist. Record exact commands, outcomes and skips.
- Add tests for implemented behavior, including failure paths where relevant. Document the execution host, required configuration, verification, troubleshooting and rollback.

## Navigation and handoff

- [README](README.md) for onboarding and setup.
- [Roadmap](docs/roadmap.md) for dependencies and milestones.
- [Architecture](docs/architecture.md), [security](docs/security.md) and [ADRs](docs/decisions/README.md) for implementation constraints.
- [API](docs/api.md) and [operations](docs/operations.md) for versioned integration and operational evidence.

After each completed task update the phase checklist and [progress](docs/progress.md). Before ending an implementation session record completed and remaining tasks, files modified, commands and test results, decisions, limitations, blockers and the recommended next action. Record changes affecting downstream phases and link new ADRs. Keep the current phase pointer and gate status accurate.
