import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { loadMigrations } from "../database/migrations.js";
import { IssueIntents } from "./issue-intents.js";
import { GitHubIssueCreator, IssueCreationService } from "./create-issue.js";

const connectionString = process.env.DEVHQ_TEST_DATABASE_URL;
const enabled = process.env.DEVHQ_DISPOSABLE_DATABASE === "yes" && !!connectionString;
test("issue intent claims are single-winner and uncertain creates require evidence", { skip: !enabled }, async () => {
  const admin = new pg.Pool({ connectionString });
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    for (const migration of await loadMigrations("migrations")) await pool.query(migration.sql);
    const space = randomUUID(), repo = randomUUID(), id = randomUUID();
    await pool.query("INSERT INTO project_spaces (id,name) VALUES ($1,'test')", [space]);
    await pool.query("INSERT INTO space_actors (space_id,actor_id) VALUES ($1,'alice')", [space]);
    await pool.query("INSERT INTO github_repositories (id,space_id,owner,name) VALUES ($1,$2,'Owner','Repo')", [repo, space]);
    const intents = new IssueIntents(pool);
    const draft = { title: "Task", problem: "Problem", requirements: "Requirements", constraints: "", dependencies: "", acceptance: "Done", tests: "Test" };
    await assert.rejects(intents.prepare(id, space, repo, "bob", draft));
    assert.equal((await intents.prepare(id, space, repo, "alice", draft)).state, "pending");
    assert.equal((await intents.prepare(id, space, repo, "alice", draft)).state, "pending");
    await assert.rejects(intents.prepare(id, space, repo, "alice", { ...draft, title: "Changed" }));
    assert.deepEqual((await Promise.all([intents.claim(id, space, "alice"), intents.claim(id, space, "alice")])).sort(), [false, true]);
    await intents.markUncertain(id);
    assert.equal(await intents.claim(id, space, "alice"), false);
    await assert.rejects(intents.recordCreated(id, 3, "https://github.com/other/repo/issues/3", "operator"));
    await intents.recordCreated(id, 3, "https://github.com/Owner/Repo/issues/3", "operator");
    assert.equal((await intents.prepare(id, space, repo, "alice", draft)).state, "created");
    assert.equal((await pool.query("SELECT id FROM audit_events WHERE event_type='github.issue_created'")).rowCount, 1);
    const createId = randomUUID();
    let calls = 0;
    const service = new IssueCreationService(intents, new GitHubIssueCreator("token", async () => {
      calls++;
      return new Response(JSON.stringify({ number: 4, html_url: "https://github.com/Owner/Repo/issues/4" }), { status: 201 });
    }));
    assert.equal((await service.create(createId, space, repo, "alice", draft)).number, 4);
    assert.equal((await service.create(createId, space, repo, "alice", draft)).number, 4);
    assert.equal(calls, 1);
    const failureId = randomUUID();
    const failing = new IssueCreationService(intents, new GitHubIssueCreator("token", async () => { throw new Error("lost response"); }));
    await assert.rejects(failing.create(failureId, space, repo, "alice", draft), /reconciliation/);
    await assert.rejects(failing.create(failureId, space, repo, "alice", draft), /reconciliation/);
    assert.equal((await intents.prepare(failureId, space, repo, "alice", draft)).state, "uncertain");
    const depId = randomUUID();
    let postCount = 0;
    const withDependencies = new IssueCreationService(intents, new GitHubIssueCreator("token", async (url, init) => {
      if (String(url).endsWith("/issues/3")) return new Response(JSON.stringify({ id: 900, number: 3, html_url: "https://github.com/Owner/Repo/issues/3" }), { status: 200 });
      if (String(url).endsWith("/dependencies/blocked_by")) { postCount++; return new Response(JSON.stringify({ number: 5, html_url: "https://github.com/Owner/Repo/issues/5" }), { status: 201 }); }
      if (init?.method === "POST") return new Response(JSON.stringify({ number: 5, html_url: "https://github.com/Owner/Repo/issues/5" }), { status: 201 });
      throw new Error("Unexpected request");
    }));
    const dependentDraft = { ...draft, dependencies: "#3" };
    assert.equal((await withDependencies.create(depId, space, repo, "alice", dependentDraft)).number, 5);
    assert.equal((await withDependencies.create(depId, space, repo, "alice", dependentDraft)).number, 5);
    assert.equal(postCount, 1);
    const partialId = randomUUID();
    let attempts = 0;
    const partial = new IssueCreationService(intents, new GitHubIssueCreator("token", async (url, init) => {
      if (String(url).endsWith("/issues/3")) return new Response(JSON.stringify({ id: 900, number: 3, html_url: "https://github.com/Owner/Repo/issues/3" }), { status: 200 });
      if (String(url).endsWith("/dependencies/blocked_by")) { attempts++; throw new Error("lost response"); }
      if (init?.method === "POST") return new Response(JSON.stringify({ number: 6, html_url: "https://github.com/Owner/Repo/issues/6" }), { status: 201 });
      throw new Error("Unexpected request");
    }));
    await assert.rejects(partial.create(partialId, space, repo, "alice", dependentDraft), /dependency sync/);
    await assert.rejects(partial.create(partialId, space, repo, "alice", dependentDraft), /dependency sync/);
    assert.equal(attempts, 1);
    await intents.reconcileDependency(partialId, 3, "verified in GitHub", "operator");
    assert.equal((await partial.create(partialId, space, repo, "alice", dependentDraft)).number, 6);
    assert.equal(attempts, 1);


  } finally { await pool.end(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); }
});
