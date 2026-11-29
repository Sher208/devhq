import { randomUUID } from "node:crypto";
import { startCore } from "../core.js";

async function main(): Promise<void> {
  if (process.env.DEVHQ_DISPOSABLE_DATABASE !== "yes" || !process.env.DEVHQ_TEST_DATABASE_URL) throw new Error("Disposable database required");
  const core = await startCore(process.env.DEVHQ_TEST_DATABASE_URL, "migrations");
  const space = await core.spaces.create("restart fixture");
  await core.permissions.setDecisionAccess(space.id, "owner", true, "owner");
  const session = await core.sessions.register(space.id, "test", "session");
  const expires = new Date(Date.now() + 60000);
  const decided = await core.sessions.addRequest(space.id, session, "decided", expires, ["decline"]);
  await core.approvals.decide(space.id, decided, "owner", "decline");
  await core.sessions.addRequest(space.id, session, "pending", expires, ["decline"]);
  await core.notifications.publish({ id: randomUUID(), type: "approval.status_changed", spaceId: space.id, correlationId: decided }, "test", "fake", "owner");
  if (!await core.notifications.claim("fake")) throw new Error("Missing test notification");
  process.stdout.write("ready\n");
  // Keep the process alive until the test interrupts it.
  setInterval(() => undefined, 10000);
}
main().catch(() => { process.stderr.write("restart fixture failed\n"); process.exitCode = 1; });
