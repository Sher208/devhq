import test from "node:test";
import assert from "node:assert/strict";
import { ClarificationRouter } from "./clarification-router.js";
import { ClarificationState } from "./clarification-state.js";

const actor = { userId: 1, chatId: 2 };
const identity = { threadId: "t", turnId: "u", itemId: "i", rpcId: 7 };
const question = { id: "q", question: "Which project name do you prefer? Please provide the name you choose.", options: [{ label: "First name" }, { label: "Second name" }], isOther: true, isSecret: false };
const offer = { actor, identity, expiresAt: 20, questions: [question], send: async () => 12 };

test("only a reply to the offered message from its actor reaches the native request", async () => {
  const router = new ClarificationRouter(new ClarificationState(() => 10));
  assert.equal(await router.offer(offer), "offered");
  const sent: unknown[] = [];
  const reply = { replyToMessageId: 12, actor, text: "blue", isLive: () => true,
    deliver: async (...args: unknown[]) => { sent.push(args); } };
  assert.equal(await router.reply({ ...reply, replyToMessageId: 13 }), "rejected");
  assert.equal(await router.reply({ ...reply, actor: { ...actor, userId: 9 } }), "rejected");
  assert.equal(await router.reply(reply), "delivered");
  assert.equal(await router.reply(reply), "rejected");
  assert.deepEqual(sent, [[identity, { answers: { q: { answers: ["blue"] } } }]]);
});

test("secrets, unrecognized choices, multiple questions and missing metadata are never sent", async () => {
  const router = new ClarificationRouter(new ClarificationState(() => 10));
  let sent = false;
  const send = async () => { sent = true; return 12; };
  for (const questions of [[{ ...question, isSecret: true }], [{ ...question, isSecret: undefined }],
    [{ ...question, options: [] }], [question, question]]) {
    assert.equal(await router.offer({ ...offer, questions, send }), "unsupported");
  }
  assert.equal(sent, false);
});

test("failed notification invalidates request and expired replies cannot deliver", async () => {
  let now = 10;
  const state = new ClarificationState(() => now);
  const router = new ClarificationRouter(state);
  assert.equal(await router.offer({ ...offer, send: async () => { throw Error(); } }), "uncertain");
  const next = { ...offer, identity: { ...identity, rpcId: 8 } };
  assert.equal(await router.offer(next), "offered");
  now = 20;
  let delivered = false;
  assert.equal(await router.reply({ replyToMessageId: 12, actor, text: "blue", isLive: () => true,
    deliver: async () => { delivered = true; } }), "rejected");
  assert.equal(delivered, false);
});
