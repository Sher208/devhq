import test from "node:test";
import assert from "node:assert/strict";
import { dispatchOne } from "./dispatcher.js";
import type { NotificationService } from "./service.js";

test("adapter failures are uncertain and never treated as confirmed non-delivery", async () => {
  const item = { notificationId: "id", channel: "test", destination: "owner", body: "message", attempt: 1 };
  let outcome = "";
  const service = { async claim() { return item; }, async finish(_item: unknown, value: string) { outcome = value; } } as unknown as NotificationService;
  assert.equal(await dispatchOne(service, "test", { async send() { throw new Error("unknown outcome"); } }), true);
  assert.equal(outcome, "uncertain");
});
