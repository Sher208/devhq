import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations } from "../database/migrations.js";
import { ApprovalStore } from "./store.js";

const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!connectionString;
test("decisions enforce authorization, expiry, choices and one winner", { skip: !enabled }, async () => {
  const admin = new pg.Pool({ connectionString });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    for (const migration of await loadMigrations("migrations")) await pool.query(migration.sql);
    const space = randomUUID(), other = randomUUID(), session = randomUUID(), request = randomUUID(), expired = randomUUID();
    await pool.query("INSERT INTO project_spaces (id,name) VALUES ($1,'test'),($2,'other')", [space, other]);
    await pool.query("INSERT INTO agent_sessions (space_id,id,provider,external_id,state) VALUES ($1,$2,'test','session','active')", [space, session]);
    await pool.query("INSERT INTO space_actors (space_id,actor_id,can_decide) VALUES ($1,'owner',true)", [space]);
    await pool.query(`INSERT INTO approval_requests (space_id,id,session_id,external_id,state,expires_at,allowed_choices)
      VALUES ($1,$2,$3,'request','pending',now()+interval '1 hour',ARRAY['decline']),
      ($1,$4,$3,'expired','pending',now()-interval '1 second',ARRAY['decline'])`, [space, request, session, expired]);
    const store = new ApprovalStore(pool);
    assert.equal((await store.listPending(space, "owner")).length, 1);
    assert.deepEqual(await store.listPending(space, "stranger"), []);
    await assert.rejects(store.decide(space, request, "stranger", "decline"), /unavailable/);
    await assert.rejects(store.decide(other, request, "owner", "decline"), /unavailable/);
    await assert.rejects(store.decide(space, request, "owner", "approve_once"), /unavailable/);
    await assert.rejects(store.decide(space, expired, "owner", "decline"), /unavailable/);
    const results = await Promise.allSettled([store.decide(space, request, "owner", "decline"), store.decide(space, request, "owner", "decline")]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.deepEqual(await store.listPending(space, "owner"), []);
    const rows = await pool.query("SELECT delivery_state FROM approval_decisions");
    assert.deepEqual(rows.rows, [{ delivery_state: "not_sent" }]);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM audit_events")).rows[0].n, 1);
    await pool.query("UPDATE approval_decisions SET delivery_state='uncertain' WHERE request_id=$1", [request]);
    await store.resolveUncertain(space, request, "owner", "invalidated");
    await assert.rejects(store.resolveUncertain(space, request, "owner", "delivered"), /unavailable/);
    assert.equal((await pool.query("SELECT delivery_state FROM approval_decisions")).rows[0].delivery_state, "invalidated");
  } finally { await pool.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); }
});
