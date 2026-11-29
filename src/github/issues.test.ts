import test from "node:test";
import assert from "node:assert/strict";
import { GitHubIssues, validateRepository } from "./issues.js";

const response = (data: unknown, init?: ResponseInit) => new Response(JSON.stringify(data), init);
test("lists issues with bounded pagination and excludes pull requests", async () => {
  const request: typeof fetch = async (url, options) => {
    assert.equal(String(url), "https://api.github.com/repos/acme/repo/issues?state=all&per_page=100&page=1");
    assert.equal(options?.redirect, "error");
    return response([{ number: 1, title: "Task", state: "open", html_url: "https://github.com/acme/repo/issues/1" },
      { number: 2, pull_request: {} }], { headers: { link: '<https://api.github.com/next>; rel="next", <https://api.github.com/last>; rel="last"' } });
  };
  assert.deepEqual(await new GitHubIssues("secret", request).list("acme", "repo"), {
    issues: [{ number: 1, title: "Task", state: "open", url: "https://github.com/acme/repo/issues/1" }], nextPage: 2,
  });
});
test("rejects invalid input, untrusted issue URLs and API failures", async () => {
  for (const [owner, repo] of [["../x", "repo"], ["acme", ".."], ["acme", "x/y"]]) {
    assert.throws(() => validateRepository(owner!, repo!), /Invalid/);
  }
  const bad = new GitHubIssues("secret", async () => response([{ number: 1, title: "X", state: "open", html_url: "https://evil.example/acme/repo/issues/1" }]));
  await assert.rejects(bad.list("acme", "repo"), /Invalid GitHub issue URL/);
  await assert.rejects(bad.list("acme", "repo", 0), /Invalid page/);
  const failure = new GitHubIssues("secret", async () => response({ message: "secret" }, { status: 403 }));
  await assert.rejects(failure.list("acme", "repo"), (err: Error) => err.message === "GitHub issue listing failed (403)");
});

test("native dependency listing accepts cross-repository issue links and rejects pull requests", async () => {
  const client = new GitHubIssues("token", async () => new Response(JSON.stringify([{ number: 2, title: "Blocker", state: "open", html_url: "https://github.com/Other/Repo/issues/2" }]), { status: 200 }));
  assert.equal((await client.dependencies("Owner", "Repo", 1)).issues[0]?.url, "https://github.com/Other/Repo/issues/2");
  const invalid = new GitHubIssues("token", async () => new Response(JSON.stringify([{ number: 2, title: "PR", state: "open", html_url: "https://github.com/Other/Repo/issues/2", pull_request: {} }]), { status: 200 }));
  await assert.rejects(invalid.dependencies("Owner", "Repo", 1));
});
