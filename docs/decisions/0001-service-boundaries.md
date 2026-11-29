# ADR 0001 — Modular core and replaceable interfaces

Status — Accepted design constraint from the master brief

## Context

The owner will start on Telegram and may migrate to a web or mobile client on a small host.

## Decision

Use a TypeScript modular monolith. Telegram, Fastify and n8n call the same application services. n8n handles triggers/reporting and the core owns security and lifecycle.

## Consequences

Introduce external processes only for demonstrated needs. Future clients share authorization and operations.
