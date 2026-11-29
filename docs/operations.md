# Operations

Status — Phase 0 inspection complete. See the [sanitized environment inventory](environment-inventory.md) for target Pi evidence, versioned contracts, exact checks, gaps and the Phase 1 path. Production installation and verified runtime runbooks remain pending.

[Phase 0](phases/00-environment.md) recorded sanitized host facts, installed versions, ARM64 evidence, contract references and constraints. In later phases record the command and execution host, config inputs without secrets, expected checks, failure diagnostics and rollback. Verify against installed versions and the [official documentation index](../plan.md#28-official-documentation).

Use private Tailscale access for administration and Herdr/Termius for manual session control. Record backup/restore and alerting evidence during [Phase 10](phases/10-hardening.md).
