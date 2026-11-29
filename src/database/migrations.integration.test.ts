import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations, migrate, type Migration } from "./migrations.js";

// Set both values only for a new, dedicated disposable database.
const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!connectionString;
test("PostgreSQL migration concurrency, idempotence, drift and rollback", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString, max: 4 });
  try {
    const current = await pool.query<{ count: string }>("SELECT count(*)::text AS count FROM pg_catalog.pg_tables WHERE schemaname = 'public'");
    assert.equal(current.rows[0]?.count, "0", "test requires an empty disposable database");
    const migrations = await loadMigrations("migrations");
    await Promise.all([migrate(pool, migrations), migrate(pool, migrations)]);
    await migrate(pool, migrations);
    const applied = await pool.query<{ count: string }>("SELECT count(*)::text AS count FROM devhq_migrations");
    assert.equal(Number(applied.rows[0]?.count), migrations.length);
    const altered = migrations.map((m, i) => i === 0 ? { ...m, checksum: "0".repeat(64) } : m);
    await assert.rejects(migrate(pool, altered), /checksum/);
    const sql = `CREATE TABLE migration_rollback_probe (id integer); SELECT * FROM missing_${randomUUID().replaceAll("-", "")}`;
    const failing: Migration = { version: 999, name: "999_failure.sql", sql, checksum: createHash("sha256").update(sql).digest("hex") };
    await assert.rejects(migrate(pool, [...migrations, failing]));
    const rolledBack = await pool.query<{ found: string | null }>("SELECT to_regclass('public.migration_rollback_probe')::text AS found");
    assert.equal(rolledBack.rows[0]?.found, null);
  } finally { await pool.end(); }
});
