# ADR 0003 — GitHub and PostgreSQL ownership

Status — Accepted design constraint from the master brief

## Context

Requirements and source code already live in GitHub. Runtime work must survive interruptions.

## Decision

Keep GitHub canonical for backlog and review. Use PostgreSQL for operational identity, state, transactional reservations and recovery from Phase 3. Use independent lifecycle records and an outbox if needed.

## Consequences

Store GitHub references instead of duplicating requirements. Reconcile external outcomes explicitly. Phase 2 remains a disposable proof with a recorded decision and invalidates pending requests on restart.
