import test from "node:test";
import assert from "node:assert/strict";
import { TelegramNotificationAdapter } from "./notification-adapter.js";

const delivery = { notificationId: "id", channel: "telegram", destination: "42", body: "status", attempt: 1 };
test("notification adapter permits only configured private destinations", async () => {
  const calls: Array<[number, string]> = [];
  const adapter = new TelegramNotificationAdapter(async (id, body) => { calls.push([id, body]); }, new Set([42]));
  assert.equal(await adapter.send(delivery), "delivered");
  assert.deepEqual(calls, [[42, "status"]]);
  for (const destination of ["43", "-42", "42.0", "9007199254740992"]) {
    assert.equal(await adapter.send({ ...delivery, destination }), "not_delivered");
  }
  assert.equal(calls.length, 1);
});
test("Telegram errors leave delivery uncertain", async () => {
  const adapter = new TelegramNotificationAdapter(async () => { throw new Error("timeout"); }, new Set([42]));
  assert.equal(await adapter.send(delivery), "uncertain");
});
