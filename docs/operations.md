# Operations

Status — planning. Production installation, verified runbooks and host inventory are pending.

After approval, [Phase 0](phases/00-environment.md) records sanitized host facts, installed versions, ARM64 support, contract references and constraints. In later phases record the command and execution host, config inputs without secrets, expected checks, failure diagnostics and rollback. Verify against installed versions and the [official documentation index](../plan.md#28-official-documentation).

Use private Tailscale access for administration and Herdr/Termius for manual session control. Record backup/restore and alerting evidence during [Phase 10](phases/10-hardening.md).
