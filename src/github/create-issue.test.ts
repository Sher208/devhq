import test from "node:test";
import assert from "node:assert/strict";
import { GitHubIssueCreator } from "./create-issue.js";

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const draft = { title: "Task", problem: "Problem", requirements: "Requirements", constraints: "", dependencies: "", acceptance: "Done", tests: "Test" };
test("issue creation sends one structured request and validates the canonical response", async () => {
  let calls = 0;
  const creator = new GitHubIssueCreator("credential", async (url, options) => {
    calls++;
    assert.equal(url, "https://api.github.com/repos/Owner/Repo/issues");
    assert.equal(options?.method, "POST");
    const body = JSON.parse(String(options?.body));
    assert.equal(body.title, "Task");
    assert.match(body.body, new RegExp(`devhq-create-intent:${id}`));
    return new Response(JSON.stringify({ number: 7, html_url: "https://github.com/Owner/Repo/issues/7" }), { status: 201 });
  });
  assert.deepEqual(await creator.create("Owner", "Repo", id, draft), { number: 7, url: "https://github.com/Owner/Repo/issues/7" });
  assert.equal(calls, 1);
});

test("issue creation treats failures and untrusted responses as uncertain", async () => {
  for (const request of [
    async () => new Response("failure", { status: 503 }),
    async () => new Response(JSON.stringify({ number: 7, html_url: "https://evil.example/issues/7" }), { status: 201 }),
    async () => { throw new Error("connection reset"); },
  ]) {
    await assert.rejects(new GitHubIssueCreator("credential", request).create("Owner", "Repo", id, draft));
  }
});

test("dependencies must resolve to actual issues before creation", async () => {
  let calls = 0;
  const creator = new GitHubIssueCreator("token", async (url) => {
    calls++;
    assert.match(String(url), /issues\/3$/);
    return new Response(JSON.stringify({ number: 3, html_url: "https://github.com/Owner/Repo/issues/3", pull_request: {} }), { status: 200 });
  });
  await assert.rejects(creator.create("Owner", "Repo", id, { ...draft, dependencies: "#3" }));
  assert.equal(calls, 1);
  await assert.rejects(creator.create("Owner", "Repo", id, { ...draft, dependencies: "external text" }));
  assert.equal(calls, 1);
});
