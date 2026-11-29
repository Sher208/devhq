import { Bot } from "grammy";
import { isAllowedActor, type TelegramAllowlist } from "./policy.js";

export function createTelegramBot(
  token: string,
  allowlist: TelegramAllowlist,
  registerExtra?: (bot: Bot) => void,
  statusText = "Telegram polling is active. Approval decisions are disabled.",
): Bot {
  const bot = new Bot(token);
  bot.use(async (ctx, next) => {
    const actor = {
      userId: ctx.from?.id,
      chatId: ctx.chat?.id ?? ctx.callbackQuery?.message?.chat.id,
      chatType: ctx.chat?.type ?? ctx.callbackQuery?.message?.chat.type,
    };
    if (!isAllowedActor(actor, allowlist)) {
      if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: "Unavailable" });
      return;
    }
    await next();
  });
  bot.command("start", (ctx) => ctx.reply("DevHQ is connected. Runtime controls are pending verification."));
  bot.command("status", (ctx) => ctx.reply(statusText));
  registerExtra?.(bot);
  bot.on("callback_query", (ctx) => ctx.answerCallbackQuery({ text: "This action is unavailable." }));
  return bot;
}
