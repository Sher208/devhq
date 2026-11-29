import test from "node:test";
import assert from "node:assert/strict";
import { ClarificationState } from "./clarification-state.js";

const actor = { userId: 1, chatId: 2 };
const identity = { threadId: "t", turnId: "turn", itemId: "item", rpcId: 7 };

test("typed answer binds actor, question and exact request and cannot replay", async () => {
  const state = new ClarificationState(() => 10);
  const token = state.register({ actor, identity, questionId: "q", expiresAt: 20 });
  const sent: unknown[] = [];
  const args = { token, actor, text: "custom answer", isLive: () => true,
    deliver: async (...values: unknown[]) => { sent.push(values); } };
  assert.equal(await state.answer({ ...args, actor: { ...actor, chatId: 3 } }), "rejected");
  assert.equal(await state.answer(args), "delivered");
  assert.equal(await state.answer(args), "rejected");
  assert.deepEqual(sent, [[identity, { answers: { q: { answers: ["custom answer"] } } }]]);
});

test("expiry, invalidation during liveness check, and uncertain delivery fail closed", async () => {
  let now = 10;
  const state = new ClarificationState(() => now);
  let rpcId = 7;
  const register = () => state.register({ actor, identity: { ...identity, rpcId: rpcId++ }, questionId: "q", expiresAt: 20 });
  const base = { actor, text: "answer", isLive: () => true, deliver: async () => {} };
  const expired = register(); now = 20;
  assert.equal(await state.answer({ ...base, token: expired }), "rejected");
  now = 10;
  const invalidated = register();
  assert.equal(await state.answer({ ...base, token: invalidated, isLive: () => { state.invalidateThread("t"); return true; } }), "rejected");
  const uncertain = register();
  assert.equal(await state.answer({ ...base, token: uncertain, deliver: async () => { throw Error(); } }), "uncertain");
  assert.equal(await state.answer({ ...base, token: uncertain }), "rejected");
});

test("approval and clarification share a session lock", async () => {
  const { ApprovalState } = await import("./approval-state.js");
  const { SessionLock } = await import("./session-lock.js");
  const lock = new SessionLock();
  const approvals = new ApprovalState(() => 10, lock);
  const clarifications = new ClarificationState(() => 10, lock);
  const approval = approvals.register({ actor, identity, expiresAt: 20, choices: ["decline"] });
  const clarification = clarifications.register({ actor, identity: { ...identity, rpcId: 8 }, questionId: "q", expiresAt: 20 });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const first = approvals.decide({ token: approval, actor, choice: "decline", isLive: () => true, deliver: async () => gate });
  const args = { token: clarification, actor, text: "answer", isLive: () => true, deliver: async () => {} };
  assert.equal(await clarifications.answer(args), "rejected");
  release();
  assert.equal(await first, "delivered");
  assert.equal(await clarifications.answer(args), "delivered");
});

test("approval invalidated while checking liveness is not delivered", async () => {
  const { ApprovalState } = await import("./approval-state.js");
  const state = new ApprovalState(() => 10);
  const token = state.register({ actor, identity, expiresAt: 20, choices: ["decline"] });
  let delivered = false;
  const result = await state.decide({ token, actor, choice: "decline",
    isLive: () => { state.invalidateThread("t"); return true; },
    deliver: async () => { delivered = true; } });
  assert.equal(result, "rejected");
  assert.equal(delivered, false);
});


test("duplicate clarification cannot mint a new token after uncertain delivery", async () => {
  const state = new ClarificationState(() => 10);
  const request = { actor, identity, questionId: "q", expiresAt: 20 };
  const token = state.register(request);
  assert.throws(() => state.register(request), /Duplicate native request/);
  assert.equal(await state.answer({ token, actor, text: "answer", isLive: () => true,
    deliver: async () => { throw new Error("transport failed"); } }), "uncertain");
  assert.throws(() => state.register(request), /Duplicate native request/);
});


test("shared lock rejects a native request registered by another input route", async () => {
  const { ApprovalState } = await import("./approval-state.js");
  const { SessionLock } = await import("./session-lock.js");
  const lock = new SessionLock();
  const approvals = new ApprovalState(() => 10, lock);
  const clarifications = new ClarificationState(() => 10, lock);
  approvals.register({ actor, identity, expiresAt: 20, choices: ["decline"] });
  assert.throws(() => clarifications.register({ actor, identity, questionId: "q", expiresAt: 20 }), /Duplicate native request/);
});
