# Roadmap

[Progress](progress.md) identifies the current phase and owner approval status. Complete each phase’s acceptance checks before promoting dependent work.

The owner deferred Phase 2's restricted worker and approve-once delivery and chose to continue with manual Codex approval. Phase 2 remains incomplete; general Telegram approval delivery stays disabled until its safety proof is complete.

Phases 3 and 4 have reached their milestones; Phase 5 is next and has not started. Phase 3 uses conservative fail-closed restart recovery; Phase 2's deferred restricted worker and general approval delivery remain unavailable, and live provider restoration is not supported.

| Phase | Prerequisites | Milestone |
| --- | --- | --- |
| [0 — Environment inspection](phases/00-environment.md) | None. Explicit owner approval required. | Inventory the target Pi and identify supported integration contracts. |
| [1 — Herdr proof of concept](phases/01-herdr-poc.md) | 0 | Run and observe one interactive Codex session through Herdr. |
| [2 — Telegram runtime approvals](phases/02-telegram-approvals.md) | 1 | Controlled Codex decline and clarification probes verified; approve-once and the restricted worker deferred. |
| [3 — Core application and persistence](phases/03-core-persistence.md) | 2 | Make the core authoritative and recover approvals and notifications after restart. |
| [4 — GitHub backlog](phases/04-github-backlog.md) | 3 | Manage issue intake and prioritization from the phone with GitHub authoritative. |
| [5 — Scheduler and assignment approvals](phases/05-scheduler.md) | 2, 3, 4 | Select eligible issues and gate assignment and implementation. |
| [6 — Parallel development](phases/06-parallel-worktrees.md) | 5 | Run independent features concurrently in isolated worktrees. |
| [7 — Pull requests and reviews](phases/07-pull-requests.md) | 6 | Publish verified changes and handle authorized review feedback with human merging. |
| [8 — Preview environments](phases/08-previews.md) | 7 | Deliver stable, independently testable web previews with safe cleanup. |
| [9 — n8n integration](phases/09-n8n.md) | 5, 7, 8 | Automate routine triggers and reporting through core services. |
| [10 — Production hardening](phases/10-hardening.md) | 3, 6, 7, 8, 9 | Validate dependable and recoverable Raspberry Pi operation. |
| [11 — Future custom application](phases/11-custom-client.md) | 10 and separate owner authorization | Plan a mobile-first client using the same core services. |

## First milestone

Phase 1 verifies controlled Codex runtime access through Herdr. The owner deferred Phase 2 approve-once delivery and the restricted worker; manual Codex access is the fallback. General Telegram approval delivery requires the deferred safety proof before it is enabled. The owner also deferred second-provider approval and concurrency validation until another provider is adopted. See [ADR 0005](decisions/0005-approval-milestone.md).

Phase 3 promotes the prototype to durable, restart-safe state. Phase 4 enables mobile backlog management. Phase 5 may schedule work only after its applicable persistence, backlog and manual approval prerequisites are verified; deferred Telegram approval delivery is not available as an approval mechanism. Phase 11 is deferred and requires a separate decision.
