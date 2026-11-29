# ADR 0002 — Capability-aware runtime and approval delivery

Status — Accepted design constraint from the master brief

## Context

Providers differ in session control and approval semantics. A blocked terminal can represent several conditions.

## Decision

Use Herdr for interactive sessions. Prefer structured native requests and hooks bound to the actual session. Permit terminal interaction only when target and prompt can be validated safely. Provide manual fallback.

## Consequences

Record evidence for each installed version and capability. Programmatic sessions can require a distinct adapter. Unsafe delivery remains unavailable.
