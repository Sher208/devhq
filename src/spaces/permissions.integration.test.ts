import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations } from "../database/migrations.js";
import { SpacePermissions } from "./permissions.js";
import { ScopedSpaces } from "./scoped.js";

test("permission changes are space-scoped, audited and idempotent", { skip: process.env.DEVHQ_DISPOSABLE_DATABASE !== "yes" || !process.env.DEVHQ_TEST_DATABASE_URL }, async () => {
  const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
  const admin = new pg.Pool({ connectionString });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    for (const migration of await loadMigrations("migrations")) await pool.query(migration.sql);
    const space = randomUUID();
    await pool.query("INSERT INTO project_spaces (id,name) VALUES ($1,'test')", [space]);
    const permissions = new SpacePermissions(pool);
    await permissions.setDecisionAccess(space, "telegram:1", true, "owner");
    const spaces = new ScopedSpaces(pool);
    assert.deepEqual((await spaces.list("telegram:1")).map((item) => item.id), [space]);
    assert.deepEqual(await spaces.list("telegram:2"), []);
    await permissions.setDecisionAccess(space, "telegram:1", true, "owner");
    await permissions.setDecisionAccess(space, "telegram:1", false, "owner");
    await assert.rejects(permissions.setDecisionAccess(randomUUID(), "telegram:1", true, "owner"));
    await assert.rejects(permissions.setDecisionAccess(space, "", true, "owner"), /Invalid/);
    assert.equal((await pool.query("SELECT can_decide FROM space_actors")).rows[0].can_decide, false);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM audit_events")).rows[0].n, 2);
  } finally { await pool.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); }
});
