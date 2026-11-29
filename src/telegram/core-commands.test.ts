import test from "node:test";
import assert from "node:assert/strict";
import { createTelegramBot } from "./bot.js";
import { registerCoreCommands } from "./core-commands.js";
import type { ScopedSpaces } from "../spaces/scoped.js";

test("space command uses the authenticated Telegram actor and ignores non-allowlisted users", async () => {
  const actors: string[] = [], replies: string[] = [];
  const spaces = { async list(actor: string) { actors.push(actor); return [{ id: "space-id", name: "Project" }]; } } as unknown as ScopedSpaces;
  const bot = createTelegramBot("123:abc", { userIds: new Set([12]), chatIds: new Set([34]) }, (instance) => registerCoreCommands(instance, spaces));
  bot.botInfo = { id: 123, is_bot: true, first_name: "Test", username: "test_bot" } as typeof bot.botInfo;
  const intercept = async (_previous: unknown, method: string, payload: { text?: string }) => {
    assert.equal(method, "sendMessage");
    replies.push(payload.text ?? "");
    return { ok: true, result: {} };
  };
  bot.api.config.use(intercept as unknown as Parameters<typeof bot.api.config.use>[0]);
  const update = (userId: number) => ({ update_id: userId, message: { message_id: 1, date: 1, chat: { id: 34, type: "private" as const, first_name: "Test" }, from: { id: userId, is_bot: false, first_name: "Test" }, text: "/spaces", entities: [{ type: "bot_command" as const, offset: 0, length: 7 }] } });
  await bot.handleUpdate(update(13));
  assert.deepEqual(actors, []);
  await bot.handleUpdate(update(12));
  assert.deepEqual(actors, ["telegram:12"]);
  assert.deepEqual(replies, ["Project (space-id)"]);
});
