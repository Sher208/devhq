import type { Bot } from "grammy";
import type { ScopedSpaces } from "../spaces/scoped.js";

/** Register only after the bot's private actor/chat allowlist middleware. */
export function registerCoreCommands(bot: Bot, spaces: ScopedSpaces): void {
  bot.command("spaces", async (ctx) => {
    if (!ctx.from || !Number.isSafeInteger(ctx.from.id)) return;
    try {
      const result = await spaces.list(`telegram:${ctx.from.id}`);
      await ctx.reply(result.length ? result.map((space) => `${space.name.replace(/[\u0000-\u001f\u007f]/g, " ")} (${space.id})`).join("\n") : "No project spaces are available to you.");
    } catch {
      await ctx.reply("Project spaces are temporarily unavailable.");
    }
  });
}
