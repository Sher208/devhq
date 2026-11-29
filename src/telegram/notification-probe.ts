import { randomUUID } from "node:crypto";
import { Bot } from "grammy";
import pg from "pg";
import { startCore } from "../core.js";
import { dispatchOne } from "../notifications/dispatcher.js";
import { TelegramNotificationAdapter } from "./notification-adapter.js";

async function main(): Promise<void> {
  const token = process.env.DEVHQ_TELEGRAM_BOT_TOKEN;
  const destination = process.env.DEVHQ_TELEGRAM_PROBE_CHAT_ID;
  const database = process.env.DEVHQ_TEST_DATABASE_URL;
  if (process.env.DEVHQ_DISPOSABLE_DATABASE !== "yes" || !token || !database || !destination || !/^[1-9]\d*$/.test(destination)) throw new Error("Invalid probe configuration");
  const chatId = Number(destination);
  if (!Number.isSafeInteger(chatId)) throw new Error("Invalid probe destination");
  const inspection = new pg.Pool({ connectionString: database });
  try {
    const result = await inspection.query<{ count: string; schema: string }>("SELECT current_schema() AS schema, (SELECT count(*)::text FROM pg_catalog.pg_tables WHERE schemaname='public') AS count");
    if (result.rows[0]?.schema !== "public" || result.rows[0]?.count !== "0") throw new Error("Probe requires an empty disposable database");
  } finally { await inspection.end(); }
  const core = await startCore(database, "migrations");
  try {
    const space = await core.spaces.create("Notification probe");
    await core.notifications.publish({ id: randomUUID(), type: "session.status_changed", spaceId: space.id, correlationId: randomUUID() },
      "DevHQ Phase 3 notification test. No approval was requested.", "telegram", destination);
    const bot = new Bot(token);
    const adapter = new TelegramNotificationAdapter((id, text) => bot.api.sendMessage(id, text), new Set([chatId]));
    if (!await dispatchOne(core.notifications, "telegram", adapter)) throw new Error("No notification claimed");
    console.log("Probe attempted. Confirm the test message on your phone; inspect delivery state if it did not arrive.");
  } finally { await core.close(); }
}

main().catch(() => { console.error("Notification probe failed. Check private configuration and connectivity."); process.exitCode = 1; });
