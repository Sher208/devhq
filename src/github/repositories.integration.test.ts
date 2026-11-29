import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations } from "../database/migrations.js";
import { GitHubRepositories } from "./repositories.js";

const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!connectionString;
test("repository registration is idempotent, audited and space scoped", { skip: !enabled }, async () => {
  const admin = new pg.Pool({ connectionString });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    for (const migration of await loadMigrations("migrations")) await pool.query(migration.sql);
    const space = randomUUID(), other = randomUUID();
    await pool.query("INSERT INTO project_spaces (id,name) VALUES ($1,'one'),($2,'two')", [space, other]);
    await pool.query("INSERT INTO space_actors (space_id,actor_id) VALUES ($1,'alice'),($2,'bob')", [space, other]);
    const repositories = new GitHubRepositories(pool);
    const first = await repositories.register(space, "Example", "Repo", "operator");
    assert.equal((await repositories.register(space, "example", "repo", "operator")).id, first.id);
    assert.deepEqual(await repositories.list(space, "alice"), [first]);
    assert.deepEqual(await repositories.list(space, "bob"), []);
    assert.equal((await pool.query("SELECT id FROM audit_events WHERE event_type='repository.registered'")).rowCount, 1);
    await assert.rejects(repositories.register(space, "bad/owner", "repo", "operator"));
    await assert.rejects(repositories.register(randomUUID(), "owner", "repo", "operator"));
  } finally { await pool.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); }
});
