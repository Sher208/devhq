import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations } from "../database/migrations.js";
import { SessionStore } from "./store.js";

test("session and request persistence enforces space and active state", { skip: process.env.DEVHQ_DISPOSABLE_DATABASE !== "yes" || !process.env.DEVHQ_TEST_DATABASE_URL }, async () => {
  const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
  const admin = new pg.Pool({ connectionString });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    for (const migration of await loadMigrations("migrations")) await pool.query(migration.sql);
    const space = randomUUID(), other = randomUUID();
    await pool.query("INSERT INTO project_spaces (id,name) VALUES ($1,'test'),($2,'other')", [space, other]);
    const store = new SessionStore(pool);
    const session = await store.register(space, "test", "native-session", { decline: true, approve_once: false });
    assert.deepEqual((await pool.query("SELECT capabilities FROM agent_sessions WHERE id=$1", [session])).rows[0].capabilities, { decline: true, approve_once: false });
    const expiry = new Date(Date.now() + 60000);
    await assert.rejects(store.addRequest(other, session, "one", expiry, ["decline"]), /unavailable/);
    const request = await store.addRequest(space, session, "one", expiry, ["decline"]);
    assert.match(request, /^[0-9a-f-]{36}$/);
    await assert.rejects(store.addRequest(space, session, "one", expiry, ["decline"]));
    await store.end(space, session);
    await assert.rejects(store.addRequest(space, session, "two", expiry, ["decline"]), /unavailable/);
    assert.equal((await pool.query("SELECT state FROM approval_requests WHERE id=$1", [request])).rows[0].state, "stale");
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM audit_events")).rows[0].n, 3);
  } finally { await pool.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); }
});
