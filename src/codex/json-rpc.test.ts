import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import test from "node:test";
import { CodexJsonRpc } from "./json-rpc.js";

test("routes a directed approval request and answers its exact RPC ID once", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const rpc = new CodexJsonRpc(input, output);
  const written: string[] = [];
  output.on("data", (chunk: Buffer) => written.push(chunk.toString()));
  const received = new Promise<number | string>((resolve) => {
    rpc.onServerRequest = (request) => resolve(request.id);
  });
  input.write(JSON.stringify({ id: "approval-7", method: "item/commandExecution/requestApproval",
    params: { threadId: "t", turnId: "u", itemId: "i" } }) + "\n");
  assert.equal(await received, "approval-7");
  assert.equal(await rpc.answer("approval-7", { decision: "decline" }), true);
  assert.equal(await rpc.answer("approval-7", { decision: "accept" }), false);
  assert.deepEqual(JSON.parse(written.join("")), { id: "approval-7", result: { decision: "decline" } });
  rpc.close();
});

test("failed and closed requests reject without revealing payloads", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const rpc = new CodexJsonRpc(input, output);
  const pending = rpc.request("thread/start", {});
  input.write(JSON.stringify({ id: 1, error: { message: "sensitive detail" } }) + "\n");
  await assert.rejects(pending, /Codex request failed/);
  rpc.close();
  await assert.rejects(rpc.request("thread/list"), /closed/);
});
