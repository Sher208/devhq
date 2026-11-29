import assert from "node:assert/strict";
import test from "node:test";
import { ApprovalState, type ApprovalIdentity } from "./approval-state.js";

const identity: ApprovalIdentity = {
  threadId: "thread-1", turnId: "turn-1", itemId: "item-1", rpcId: 7,
};
const actor = { userId: 5303267742, chatId: 5303267742 };

test("one matching actor delivers one offered choice to the exact request", async () => {
  const state = new ApprovalState(() => 100);
  const token = state.register({ identity, actor, expiresAt: 200, choices: ["decline"] });
  const delivered: unknown[] = [];
  const args = {
    token, actor, choice: "decline" as const,
    isLive: (received: ApprovalIdentity) => received.threadId === identity.threadId,
    deliver: async (received: ApprovalIdentity, choice: string) => { delivered.push([received.rpcId, choice]); },
  };
  assert.equal(await state.decide(args), "delivered");
  assert.equal(await state.decide(args), "rejected");
  assert.deepEqual(delivered, [[7, "decline"]]);
  assert.equal(state.outcomes[0]?.status, "delivered");
});

test("actor, choice, expiry, termination and restart reject callbacks", async () => {
  let now = 100;
  const state = new ApprovalState(() => now);
  const token = state.register({ identity, actor, expiresAt: 200, choices: ["decline"] });
  let called = false;
  const base = {
    token, actor, choice: "decline" as const,
    isLive: () => true,
    deliver: async () => { called = true; },
  };
  assert.equal(await state.decide({ ...base, actor: { ...actor, userId: 3 } }), "rejected");
  assert.equal(await state.decide({ ...base, actor: { ...actor, chatId: 3 } }), "rejected");
  assert.equal(await state.decide({ ...base, choice: "accept" }), "rejected");
  now = 200;
  assert.equal(await state.decide(base), "rejected");
  assert.equal(called, false);

  const next = state.register({ identity: { ...identity, rpcId: 8 }, actor, expiresAt: 300, choices: ["decline"] });
  state.invalidateThread(identity.threadId);
  assert.equal(await state.decide({ ...base, token: next }), "rejected");
  assert.equal(await new ApprovalState(() => 100).decide(base), "rejected");
});

test("concurrent and uncertain delivery cannot be replayed", async () => {
  const state = new ApprovalState(() => 100);
  const token = state.register({ identity, actor, expiresAt: 200, choices: ["decline"] });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const args = {
    token, actor, choice: "decline" as const,
    isLive: () => true,
    deliver: async () => { await gate; throw new Error("transport failed"); },
  };
  const first = state.decide(args);
  assert.equal(await state.decide(args), "rejected");
  release();
  assert.equal(await first, "uncertain");
  assert.equal(await state.decide(args), "rejected");
  assert.equal(state.outcomes[0]?.status, "uncertain");
});

test("two requests in one thread cannot deliver concurrently", async () => {
  const state = new ApprovalState(() => 100);
  const firstToken = state.register({ identity, actor, expiresAt: 200, choices: ["decline"] });
  const secondToken = state.register({
    identity: { ...identity, itemId: "item-2", rpcId: 8 }, actor,
    expiresAt: 200, choices: ["decline"],
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const args = {
    actor, choice: "decline" as const, isLive: () => true,
    deliver: async () => { await gate; },
  };
  const first = state.decide({ ...args, token: firstToken });
  assert.equal(await state.decide({ ...args, token: secondToken }), "rejected");
  release();
  assert.equal(await first, "delivered");
  assert.equal(await state.decide({ ...args, token: secondToken }), "delivered");
});


test("duplicate native approval cannot mint a new token, including after delivery", async () => {
  const state = new ApprovalState(() => 100);
  const request = { identity, actor, expiresAt: 200, choices: ["decline"] as const };
  const token = state.register(request);
  assert.throws(() => state.register(request), /Duplicate native request/);
  assert.equal(await state.decide({ token, actor, choice: "decline", isLive: () => true, deliver: async () => {} }), "delivered");
  assert.throws(() => state.register(request), /Duplicate native request/);
});
