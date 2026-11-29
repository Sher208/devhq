# Phase 3 persistence test plan

Use a disposable PostgreSQL database that contains no existing application data. Confirm the PostgreSQL server version and ARM64 deployment method before selecting the driver and migration runner. Do not point migration tests at an existing database without authorization.

The first migration creates project spaces. The migration runner must track versions, serialize concurrent runs, reject changed applied migrations and apply each migration atomically. Test first application, repeat execution, concurrent runners and rollback after a failed migration on a real server. Subsequent changes must test space isolation, concurrent decisions, interrupted delivery and startup reconciliation before enabling persistence-backed approvals.

The Pi inspection shell has no PostgreSQL executables, and Docker daemon access returned permission denied. No server or schema was modified. Provision a disposable test database through an authorized access path, then record the server version, commands and results in [progress](../progress.md). Use a dedicated database and least-privilege credentials; keep credentials out of the repository. To roll back a test, stop its process and remove only the explicitly created disposable database using the owner-approved administration path.
