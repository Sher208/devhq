import test from "node:test";
import assert from "node:assert/strict";
import { createTelegramBot } from "./bot.js";
import { registerBacklogCommands } from "./backlog-commands.js";
import type { GitHubRepositories } from "../github/repositories.js";
import type { GitHubBacklog } from "../github/backlog.js";
import type { IssueCreationService } from "../github/create-issue.js";

test("backlog commands enforce the bot allowlist and bind duplicate updates to one request ID", async () => {
  const ids: string[] = [], actors: string[] = [], replies: string[] = [];
  const repo = {} as GitHubRepositories;
  const backlog = { async setPriority(id: string, _space: string, _repo: string, actor: string) { ids.push(id); actors.push(actor); } } as unknown as GitHubBacklog;
  const bot = createTelegramBot("123:abc", { userIds: new Set([12]), chatIds: new Set([34]) }, instance => registerBacklogCommands(instance, repo, backlog, {} as IssueCreationService));
  bot.botInfo = { id: 123, is_bot: true, first_name: "Test", username: "test_bot" } as typeof bot.botInfo;
  bot.api.config.use((async (_prev: unknown, _method: string, payload: { text: string }) => { replies.push(payload.text); return { ok: true, result: {} }; }) as unknown as Parameters<typeof bot.api.config.use>[0]);
  const update = (user: number) => ({ update_id: 1, message: { message_id: 9, date: 1, chat: { id: 34, type: "private" as const, first_name: "Test" }, from: { id: user, is_bot: false, first_name: "Test" }, text: "/priority space repo 3 P1", entities: [{ type: "bot_command" as const, offset: 0, length: 9 }] } });
  await bot.handleUpdate(update(13));
  assert.equal(ids.length, 0);
  await bot.handleUpdate(update(12)); await bot.handleUpdate(update(12));
  assert.equal(ids.length, 2);
  assert.equal(ids[0], ids[1]);
  assert.deepEqual(actors, ["telegram:12", "telegram:12"]);
  assert.equal(replies[0], "Priority for #3: P1.");
});

test("task command forwards the seven-line draft and authenticated actor", async () => {
  let received: unknown;
  const creation = { async create(_id: string, space: string, repo: string, actor: string, draft: unknown) { received = { space, repo, actor, draft }; return { number: 7, url: "https://github.com/Owner/Repo/issues/7" }; } } as unknown as IssueCreationService;
  const bot = createTelegramBot("123:abc", { userIds: new Set([12]), chatIds: new Set([34]) }, instance => registerBacklogCommands(instance, {} as GitHubRepositories, {} as GitHubBacklog, creation));
  bot.botInfo = { id: 123, is_bot: true, first_name: "Test", username: "test_bot" } as typeof bot.botInfo;
  bot.api.config.use((async () => ({ ok: true, result: {} })) as unknown as Parameters<typeof bot.api.config.use>[0]);
  await bot.handleUpdate({ update_id: 1, message: { message_id: 9, date: 1, chat: { id: 34, type: "private", first_name: "Test" }, from: { id: 12, is_bot: false, first_name: "Test" }, text: "/task space repo\nTitle\nProblem\nRequirements\n\n\nAcceptance\nTests", entities: [{ type: "bot_command", offset: 0, length: 5 }] } });
  assert.deepEqual(received, { space: "space", repo: "repo", actor: "telegram:12", draft: { title: "Title", problem: "Problem", requirements: "Requirements", constraints: "", dependencies: "", acceptance: "Acceptance", tests: "Tests" } });
});

test("priority read uses the issue number and scoped actor", async () => {
  const replies: string[] = [];
  let input: unknown;
  const backlog = { async priority(space: string, repo: string, actor: string, number: number) { input = { space, repo, actor, number }; return "P2"; } } as unknown as GitHubBacklog;
  const bot = createTelegramBot("123:abc", { userIds: new Set([12]), chatIds: new Set([34]) }, instance => registerBacklogCommands(instance, {} as GitHubRepositories, backlog, {} as IssueCreationService));
  bot.botInfo = { id: 123, is_bot: true, first_name: "Test", username: "test_bot" } as typeof bot.botInfo;
  bot.api.config.use((async (_prev: unknown, _method: string, payload: { text: string }) => { replies.push(payload.text); return { ok: true, result: {} }; }) as unknown as Parameters<typeof bot.api.config.use>[0]);
  await bot.handleUpdate({ update_id: 2, message: { message_id: 10, date: 1, chat: { id: 34, type: "private", first_name: "Test" }, from: { id: 12, is_bot: false, first_name: "Test" }, text: "/priority space repo 5", entities: [{ type: "bot_command", offset: 0, length: 9 }] } });
  assert.deepEqual(input, { space: "space", repo: "repo", actor: "telegram:12", number: 5 });
  assert.deepEqual(replies, ["Priority for #5: P2."]);
});
