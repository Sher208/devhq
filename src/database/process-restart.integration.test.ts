import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { startCore } from "../core.js";

const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!process.env.DEVHQ_TEST_DATABASE_URL;
test("interrupted process recovers decisions and interrupted notification delivery", { skip: !enabled, timeout: 20000 }, async () => {
  const url = new URL(process.env.DEVHQ_TEST_DATABASE_URL!);
  const admin = new pg.Pool({ connectionString: url.toString() });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  url.searchParams.set("options", `-c search_path=${schema}`);
  const connectionString = url.toString();
  const child = spawn(process.execPath, ["dist/database/restart-fixture.js"], { env: { ...process.env, DEVHQ_TEST_DATABASE_URL: connectionString }, stdio: ["ignore", "pipe", "pipe"] });
  const exited = once(child, "exit");
  try {
    const [chunk] = await Promise.race([once(child.stdout!, "data"), exited.then(() => { throw new Error("Restart fixture exited before ready"); })]);
    assert.equal(String(chunk), "ready\n");
    child.kill("SIGKILL");
    await exited;
    const core = await startCore(connectionString, "migrations");
    try {
      assert.equal(core.recovery.unknownSessions, 1);
      assert.equal(core.recovery.staleRequests, 1);
      assert.equal(core.recovery.invalidatedDecisions, 1);
      assert.equal(core.recovery.uncertainNotifications, 1);
      assert.equal(await core.notifications.claim("fake"), null);
      const verification = new pg.Pool({ connectionString });
      try {
        assert.equal((await verification.query("SELECT delivery_state FROM approval_decisions")).rows[0].delivery_state, "invalidated");
        const interrupted = (await verification.query("SELECT notification_id,state FROM notification_deliveries")).rows[0];
        assert.equal(interrupted.state, "uncertain");
        // Simulate an operator verifying that the interrupted adapter sent nothing.
        await core.notifications.resolveUncertain(interrupted.notification_id, "fake", "owner", "test-operator", "not_delivered");
        const retry = await core.notifications.claim("fake");
        assert.ok(retry);
        assert.equal(retry.attempt, 2);
        await core.notifications.finish(retry, "delivered");
        assert.equal(await core.notifications.claim("fake"), null);
        assert.equal((await verification.query("SELECT delivery_state FROM approval_decisions")).rows[0].delivery_state, "invalidated");
        assert.equal((await verification.query("SELECT count(*)::int AS n FROM approval_decisions")).rows[0].n, 1);
        assert.ok((await verification.query("SELECT count(*)::int AS n FROM audit_events")).rows[0].n >= 6);
      } finally { await verification.end(); }
    } finally { await core.close(); }
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
