# ADR 0004 — Separate execution, publishing and deployment authority

Status — Accepted design constraint from the master brief

## Context

Agent outputs and PR code may be untrusted and runs can overlap.

## Decision

Restrict agents at OS level. Separate publisher and trusted deployer identities and preserve human-only merge authority. Attribute preview resources to the owning PR.

## Consequences

Worktree changes and preview resources can be isolated and reconciled. Partial cleanup requires ownership checks.
