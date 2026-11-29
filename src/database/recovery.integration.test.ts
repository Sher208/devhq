import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { reconcileAfterRestart } from "./recovery.js";
import { loadMigrations } from "./migrations.js";

const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!connectionString;
test("restart invalidates pending requests and marks interrupted delivery uncertain", { skip: !enabled }, async () => {
  const pool = new pg.Pool({ connectionString });
  const space = randomUUID(), session = randomUUID(), request = randomUUID(), decided = randomUUID(), event = randomUUID(), notification = randomUUID();
  try {
    // A separate test schema keeps this independent of migration test ordering.
    const schema = `test_${randomUUID().replaceAll("-", "")}`;
    await pool.query(`CREATE SCHEMA ${schema}`);
    const client = await pool.connect();
    try {
      await client.query(`SET search_path TO ${schema}`);
      for (const migration of await loadMigrations("migrations")) await client.query(migration.sql);
      await client.query("INSERT INTO project_spaces (id,name) VALUES ($1,'test')", [space]);
      await client.query("INSERT INTO agent_sessions (space_id,id,provider,external_id,state) VALUES ($1,$2,'test','session','active')", [space, session]);
      await client.query("INSERT INTO approval_requests (space_id,id,session_id,external_id,state,expires_at) VALUES ($1,$2,$3,'pending','pending',now()+interval '1 hour'), ($1,$4,$3,'decided','decided',now()+interval '1 hour')", [space, request, session, decided]);
      await client.query("INSERT INTO approval_decisions (space_id,request_id,actor_id,choice,delivery_state) VALUES ($1,$2,'actor','decline','sending')", [space, decided]);
      await client.query("INSERT INTO audit_events (id,space_id,event_type,correlation_id,payload) VALUES ($1,$2,'test',$1,'{}')", [event, space]);
      await client.query("INSERT INTO notifications (id,space_id,event_id,body) VALUES ($1,$2,$3,'test')", [notification, space, event]);
      await client.query("INSERT INTO notification_deliveries (notification_id,channel,destination,state) VALUES ($1,'test','test','sending')", [notification]);
      // Use the same leased connection so search_path is confined to this test.
      const singlePool = { connect: async () => ({ query: client.query.bind(client), release() {} }) } as unknown as pg.Pool;
      await client.query("ALTER TABLE audit_events ADD CONSTRAINT reject_recovery CHECK (event_type = 'test')");
      await assert.rejects(reconcileAfterRestart(singlePool));
      const before = await client.query<{ state: string }>("SELECT state FROM approval_requests WHERE id=$1", [request]);
      assert.equal(before.rows[0]?.state, "pending");
      await client.query("ALTER TABLE audit_events DROP CONSTRAINT reject_recovery");
      assert.deepEqual(await reconcileAfterRestart(singlePool), { unknownSessions: 1, staleRequests: 1, invalidatedDecisions: 0, uncertainDecisions: 1, uncertainNotifications: 1 });
      assert.deepEqual(await reconcileAfterRestart(singlePool), { unknownSessions: 0, staleRequests: 0, invalidatedDecisions: 0, uncertainDecisions: 0, uncertainNotifications: 0 });
      const rows = await client.query<{ count: string }>("SELECT count(*)::text AS count FROM audit_events");
      assert.equal(rows.rows[0]?.count, "5");
    } finally { client.release(); await pool.query(`DROP SCHEMA ${schema} CASCADE`); }
  } finally { await pool.end(); }
});
