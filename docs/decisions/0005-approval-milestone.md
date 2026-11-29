# ADR 0005 — Early approval proof and promotion gates

Status — Revised by owner: approve-once and second-provider validation deferred

## Context

The brief schedules second-agent parallel validation in Phase 6 and separately requires a second runtime approval demonstration before scheduling or parallel work.

## Decision

The owner chose to defer the restricted worker and Telegram approve-once delivery and proceed using manual Codex access for approvals. Controlled decline and clarification probes remain available as tests, not general approval delivery. The second-provider approval exercise is deferred until another provider is adopted. Before enabling general Telegram approval delivery or another provider, validate the relevant safety boundary and genuine approval round trip.

## Consequences

Phase 2 remains incomplete; its unchecked work is deferred rather than represented as complete. Downstream work may proceed using manual approval where applicable, without depending on Telegram approve-once. General delivery and any second provider remain unsupported until their own proofs are complete.
