import assert from "node:assert/strict";
import test from "node:test";
import { loadTelegramConfig } from "./config.js";
import { isAllowedActor, parseIdList } from "./policy.js";

test("requires both allowlisted actor and private chat", () => {
  const allowlist = { userIds: new Set([12]), chatIds: new Set([34]) };
  assert.equal(isAllowedActor({ userId: 12, chatId: 34, chatType: "private" }, allowlist), true);
  assert.equal(isAllowedActor({ userId: 12, chatId: 35, chatType: "private" }, allowlist), false);
  assert.equal(isAllowedActor({ userId: 13, chatId: 34, chatType: "private" }, allowlist), false);
  assert.equal(isAllowedActor({ userId: 12, chatId: 34, chatType: "group" }, allowlist), false);
  assert.equal(isAllowedActor({ userId: undefined, chatId: 34, chatType: "private" }, allowlist), false);
});

test("rejects missing, malformed and imprecise IDs", () => {
  for (const value of [undefined, "", "12,", "1e3", "9007199254740993", "0"]) {
    assert.throws(() => parseIdList(value, "IDs"));
  }
});

test("configuration fails closed", () => {
  assert.throws(() => loadTelegramConfig({}));
  assert.throws(() => loadTelegramConfig({
    DEVHQ_TELEGRAM_BOT_TOKEN: "123:abc",
    DEVHQ_TELEGRAM_USER_IDS: "12",
    DEVHQ_TELEGRAM_CHAT_IDS: "34",
    DEVHQ_TELEGRAM_LOCK_PATH: "relative.lock",
  }));
});
