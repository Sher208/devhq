# Phase 0 — Environment inspection

## Objective

Inventory the target Pi and identify supported integration contracts.

## Scope

Read-only inventory, sanitized findings and capability decisions.

## Out of scope

Installs, config changes, service starts, application and permission tests.

## Prerequisite phases

None. Explicit owner approval required.

## Required architecture context

[Architecture section](../architecture.md#stack-and-repository-layout), [ADR 0002](../decisions/0002-runtime-approvals.md) and [integration contracts](../api.md).

## Functional requirements

Identify OS, CPU, memory, storage and software versions. Check Herdr commands/socket, agent integrations and ARM64, and Docker/Compose, n8n, Traefik and Tailscale configuration. Confirm manual access path.

## Non-functional requirements

Use unprivileged checks and distinguish target Pi evidence from local checkout evidence.

## Relevant security constraints

Follow [the phase security controls](../security.md#host-changes) and the mandatory controls applicable to every operation.

## Implementation tasks

- [x] 00.1 Inventory host and binary versions
- [x] 00.2 Compare Herdr and agent contracts with installed versions
- [x] 00.3 Summarize services, security boundaries and blockers

## Relevant API contracts

Record documented socket/CLI version, transport, supported verbs and evidence. No DevHQ API.

## Database changes

None.

## Testing strategy

Cross-check installed help and official docs with the same version. Mark capabilities verified, unsupported or unknown.

## Acceptance criteria

Inventory and constraints are documented with evidence or explicit gaps, and Phase 1 has a supported path or concrete blocker.

## Verification steps

On the Pi, run read-only checks such as uname -m, cat /etc/os-release, free -h, df -h, command -v and supported version/help flags. Record sanitized service and socket permission metadata. Avoid config dumps and token output.

## Rollback considerations

No host mutations expected. Remove sensitive material from any draft findings before saving.

## Known uncertainties

Pi connectivity, install inventory, socket availability, existing runtime users and ARM64 agent support.

## Implementation status

Complete, with explicit gaps documented in the [environment inventory](../environment-inventory.md). The owner authorized starting the first phase on 2026-11-29. Read-only inspection confirmed the target Pi, installed Herdr/Codex versions, matching live protocol and socket access. Container configuration, phone access and runtime approval behavior remain unverified; see the inventory for evidence and the supported Phase 1 path. Stopped at the Phase 0 milestone; Phase 1 has not started.
