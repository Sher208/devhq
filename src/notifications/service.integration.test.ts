import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations } from "../database/migrations.js";
import { NotificationService } from "./service.js";
import { dispatchOne } from "./dispatcher.js";
import { TelegramNotificationAdapter } from "../telegram/notification-adapter.js";

const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!connectionString;
test("notification events and claims survive failures without repeating an action", { skip: !enabled }, async () => {
  const admin = new pg.Pool({ connectionString });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    for (const migration of await loadMigrations("migrations")) await pool.query(migration.sql);
    const space = randomUUID(), correlation = randomUUID();
    await pool.query("INSERT INTO project_spaces (id,name) VALUES ($1,'test')", [space]);
    const service = new NotificationService(pool);
    await assert.rejects(service.publish({ id: randomUUID(), type: "session.status_changed", spaceId: randomUUID(), correlationId: correlation }, "message", "test", "user"));
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM notifications")).rows[0].n, 0);
    const event = { id: randomUUID(), type: "session.status_changed" as const, spaceId: space, correlationId: correlation };
    const [id, duplicateId] = await Promise.all([service.publish(event, "message", "test", "user"), service.publish(event, "message", "test", "user")]);
    assert.equal(id, duplicateId);
    await assert.rejects(service.publish(event, "different", "test", "user"), /identity conflict/);
    const claims = await Promise.all([service.claim("test"), service.claim("test")]);
    const delivery = claims.find((item) => item !== null);
    assert.ok(delivery);
    assert.equal(claims.filter(Boolean).length, 1);
    assert.equal(delivery.notificationId, id);
    await service.finish(delivery, "not_delivered");
    assert.equal(await service.claim("test"), null);
    await pool.query("UPDATE notification_deliveries SET next_attempt_at=now() - interval '1 second'");
    const retry = await service.claim("test");
    assert.ok(retry);
    assert.equal(retry.attempt, 2);
    await assert.rejects(service.finish(delivery, "delivered"), /no longer claimable/);
    await service.finish(retry, "uncertain");
    assert.equal(await service.claim("test"), null);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM audit_events")).rows[0].n, 1);
    await service.publish({ id: randomUUID(), type: "session.status_changed", spaceId: space, correlationId: correlation }, "sent once", "telegram", "42");
    const sent: string[] = [];
    const telegram = new TelegramNotificationAdapter(async (_id, text) => { sent.push(text); }, new Set([42]));
    assert.equal(await dispatchOne(service, "telegram", telegram), true);
    assert.equal(await dispatchOne(service, "telegram", telegram), false);
    assert.deepEqual(sent, ["sent once"]);
  } finally {
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
