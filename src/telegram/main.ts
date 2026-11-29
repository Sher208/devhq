import { open, unlink } from "node:fs/promises";
import { createTelegramBot } from "./bot.js";
import { loadTelegramConfig } from "./config.js";
import { startCore } from "../core.js";
import { runNotificationWorker } from "../notifications/worker.js";
import { TelegramNotificationAdapter } from "./notification-adapter.js";
import { registerCoreCommands } from "./core-commands.js";
import { registerBacklogCommands } from "./backlog-commands.js";

async function main(): Promise<void> {
  const config = loadTelegramConfig(process.env);
  const lock = await open(config.lockPath, "wx", 0o600);
  let core: Awaited<ReturnType<typeof startCore>> | undefined;
  let worker: Promise<void> | undefined;
  const workerAbort = new AbortController();
  try {
    await lock.writeFile(`${process.pid}\n`);
    if (process.env.DEVHQ_CORE_ENABLED === "true" || process.env.DEVHQ_NOTIFICATIONS_ENABLED === "true") {
      const databaseUrl = process.env.DEVHQ_DATABASE_URL;
      const migrationsDirectory = process.env.DEVHQ_MIGRATIONS_DIRECTORY;
      if (!databaseUrl || !migrationsDirectory) throw new Error("Missing core database configuration");
      const githubToken = process.env.DEVHQ_GITHUB_ENABLED === "true" ? process.env.DEVHQ_GITHUB_TOKEN : undefined;
      if (process.env.DEVHQ_GITHUB_ENABLED === "true" && !githubToken) throw new Error("Missing GitHub credential");
      core = await startCore(databaseUrl, migrationsDirectory, githubToken);
    }
    const bot = createTelegramBot(config.token, config.allowlist, core ? (bot) => {
      registerCoreCommands(bot, core!.scopedSpaces);
      if (core!.backlog && core!.issueCreation) registerBacklogCommands(bot, core!.repositories, core!.backlog, core!.issueCreation);
    } : undefined);
    if (process.env.DEVHQ_NOTIFICATIONS_ENABLED === "true" && core) {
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
