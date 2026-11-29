import { open, unlink } from "node:fs/promises";
import { createTelegramBot } from "./bot.js";
import { loadTelegramConfig } from "./config.js";
import { startCore } from "../core.js";
import { runNotificationWorker } from "../notifications/worker.js";
import { TelegramNotificationAdapter } from "./notification-adapter.js";

async function main(): Promise<void> {
  const config = loadTelegramConfig(process.env);
  const lock = await open(config.lockPath, "wx", 0o600);
  let core: Awaited<ReturnType<typeof startCore>> | undefined;
  let worker: Promise<void> | undefined;
  const workerAbort = new AbortController();
  try {
    await lock.writeFile(`${process.pid}\n`);
    const bot = createTelegramBot(config.token, config.allowlist);
    if (process.env.DEVHQ_NOTIFICATIONS_ENABLED === "true") {
      const databaseUrl = process.env.DEVHQ_DATABASE_URL;
      const migrationsDirectory = process.env.DEVHQ_MIGRATIONS_DIRECTORY;
      if (!databaseUrl || !migrationsDirectory) throw new Error("Missing notification database configuration");
      core = await startCore(databaseUrl, migrationsDirectory);
      const adapter = new TelegramNotificationAdapter((chatId, text) => bot.api.sendMessage(chatId, text), config.allowlist.chatIds);
      worker = runNotificationWorker(core.notifications, "telegram", adapter, workerAbort.signal);
    }
    process.once("SIGINT", () => bot.stop());
    process.once("SIGTERM", () => bot.stop());
    await bot.start({ allowed_updates: ["message", "callback_query"] });
  } finally {
    workerAbort.abort();
    try { await worker; }
    finally {
      try { await core?.close(); }
      finally {
        await lock.close();
        await unlink(config.lockPath);
      }
    }
  }
}

main().catch((error: unknown) => {
  // Never print SDK error details: they may include the bot token or message content.
  console.error(error instanceof Error && error.message.startsWith("EEXIST")
    ? "Telegram consumer lock exists; inspect the recorded PID before removing it."
    : "Telegram consumer failed; inspect configuration and connectivity.");
  process.exitCode = 1;
});
