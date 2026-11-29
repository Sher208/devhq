import { open, unlink } from "node:fs/promises";
import { createTelegramBot } from "./bot.js";
import { loadTelegramConfig } from "./config.js";

async function main(): Promise<void> {
  const config = loadTelegramConfig(process.env);
  const lock = await open(config.lockPath, "wx", 0o600);
  try {
    await lock.writeFile(`${process.pid}\n`);
    const bot = createTelegramBot(config.token, config.allowlist);
    process.once("SIGINT", () => bot.stop());
    process.once("SIGTERM", () => bot.stop());
    await bot.start({ allowed_updates: ["message", "callback_query"] });
  } finally {
    await lock.close();
    await unlink(config.lockPath);
  }
}

main().catch((error: unknown) => {
  // Never print SDK error details: they may include the bot token or message content.
  console.error(error instanceof Error && error.message.startsWith("EEXIST")
    ? "Telegram consumer lock exists; inspect the recorded PID before removing it."
    : "Telegram consumer failed; inspect configuration and connectivity.");
  process.exitCode = 1;
});
