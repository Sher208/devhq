# ADR 0005 — Early approval proof and promotion gates

Status — Proposed sequencing, pending owner approval

## Context

The brief schedules second-agent parallel validation in Phase 6 and separately requires a second runtime approval demonstration before scheduling or parallel work.

## Decision

Proposed sequencing uses Phase 2 for a controlled second-agent approval exercise and Phase 6 for its full workspace/concurrency validation. Phase 2 must demonstrate real, safe approval delivery for Codex and one other supported agent.

## Consequences

Phase 2 cannot close with a simulated request or manual fallback alone. A safe delivery blocker must be surfaced before downstream scheduling begins.
