# Phase 3 persistence test plan

Use a disposable PostgreSQL database that contains no existing application data. Confirm the PostgreSQL server version and ARM64 deployment method before selecting the driver and migration runner. Do not point migration tests at an existing database without authorization.

The first migration creates project spaces. The migration runner must track versions, serialize concurrent runs, reject changed applied migrations and apply each migration atomically. Test first application, repeat execution, concurrent runners and rollback after a failed migration on a real server. Subsequent changes must test space isolation, concurrent decisions, interrupted delivery and startup reconciliation before enabling persistence-backed approvals.

The owner enabled Docker access for the host account. A disposable loopback-only ARM64 PostgreSQL 16.16 container with tmpfs data was used to run migration, persistence, concurrency, notification and recovery tests; see [progress](../progress.md) for evidence and remaining work. Use only a dedicated empty database for these tests and keep credentials out of the repository. To roll back a test, stop its process and remove only the explicitly created disposable database or container.
