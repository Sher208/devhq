import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { startCore } from "../core.js";

test("core restart preserves spaces and invalidates unverified approvals", { skip: process.env.DEVHQ_DISPOSABLE_DATABASE !== "yes" || !process.env.DEVHQ_TEST_DATABASE_URL }, async () => {
  const url = new URL(process.env.DEVHQ_TEST_DATABASE_URL!);
  const admin = new pg.Pool({ connectionString: url.toString() });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  url.searchParams.set("options", `-c search_path=${schema}`);
  try {
    let core = await startCore(url.toString(), "migrations");
    await assert.rejects(startCore(url.toString(), "migrations"), /Another core/);
    const space = await core.spaces.create("persistent");
    const session = await core.sessions.register(space.id, "test", "session");
    await core.sessions.addRequest(space.id, session, "request", new Date(Date.now() + 60000), ["decline"]);
    const decisionRequest = await core.sessions.addRequest(space.id, session, "decision", new Date(Date.now() + 60000), ["decline"]);
    const setup = new pg.Pool({ connectionString: url.toString() });
    try { await setup.query("INSERT INTO space_actors (space_id,actor_id,can_decide) VALUES ($1,'owner',true)", [space.id]); }
    finally { await setup.end(); }
    await core.approvals.decide(space.id, decisionRequest, "owner", "decline");
    await core.close();
    core = await startCore(url.toString(), "migrations");
    try {
      assert.equal((await core.spaces.list())[0]?.id, space.id);
      assert.equal(core.recovery.unknownSessions, 1);
      assert.equal(core.recovery.staleRequests, 1);
      assert.equal(core.recovery.invalidatedDecisions, 1);
      await assert.rejects(core.sessions.addRequest(space.id, session, "next", new Date(Date.now() + 60000), ["decline"]), /unavailable/);
    } finally { await core.close(); }
  } finally { await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); }
});
