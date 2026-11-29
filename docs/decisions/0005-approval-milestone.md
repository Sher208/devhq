# ADR 0005 — Early approval proof and promotion gates

Status — Revised by owner: second-provider validation deferred

## Context

The brief schedules second-agent parallel validation in Phase 6 and separately requires a second runtime approval demonstration before scheduling or parallel work.

## Decision

The owner requests Codex only for now and defers the second-provider approval exercise until another provider is adopted. Phase 2 must demonstrate real, safe approval delivery for Codex. Before another provider is enabled, validate its genuine approval round trip and applicable workspace/concurrency behavior.

## Consequences

Phase 2 cannot close with a simulated request or manual fallback alone. A safe Codex delivery blocker must be surfaced before downstream scheduling begins. A second provider remains unsupported until its own proof is complete.
