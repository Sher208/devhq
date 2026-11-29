import test from "node:test";
import assert from "node:assert/strict";
import { runNotificationWorker } from "./worker.js";
import type { NotificationService } from "./service.js";

test("notification worker finishes the claimed delivery and stops on abort", async () => {
  const controller = new AbortController();
  const item = { notificationId: "id", channel: "telegram", destination: "42", body: "status", attempt: 1 };
  let outcome = "";
  const service = { async claim() { return item; }, async finish(_item: unknown, value: string) { outcome = value; } } as unknown as NotificationService;
  await runNotificationWorker(service, "telegram", { async send() { controller.abort(); return "delivered"; } }, controller.signal);
  assert.equal(outcome, "delivered");
});
