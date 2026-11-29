import test from "node:test";
import assert from "node:assert/strict";
import { GitHubProjectItems } from "./project-items.js";
const fields = { projectId: "project", priorityFieldId: "field", priorities: { P0: "zero", P1: "one", P2: "two", P3: "three" } };
test("project operations resolve issue, add it, write and read priority", async () => {
  const responses = [
    { repository: { issue: { id: "issue" } } }, { addProjectV2ItemById: { item: { id: "item" } } },
    { updateProjectV2ItemFieldValue: { projectV2Item: { id: "item" } } },
    { node: { id: "item", project: { id: "project" }, fieldValueByName: { optionId: "one" } } },
  ];
  const requests: Array<Record<string, unknown>> = [];
  const client = new GitHubProjectItems("token", async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ data: responses.shift() }), { status: 200 });
  });
  assert.equal(await client.issueId("Owner", "Repo", 3), "issue");
  assert.equal(await client.add("project", "issue"), "item");
  await client.setPriority(fields, "item", "P1");
  assert.equal(await client.readPriority("item", fields), "P1");
  assert.equal((requests[2]!.variables as Record<string, unknown>).option, "one");
});
test("project operations reject mismatched items and GraphQL failures", async () => {
  const mismatch = new GitHubProjectItems("token", async () => new Response(JSON.stringify({ data: { node: { id: "item", project: { id: "other" }, fieldValueByName: null } } }), { status: 200 }));
  await assert.rejects(mismatch.readPriority("item", fields));
  const failure = new GitHubProjectItems("token", async () => new Response(JSON.stringify({ errors: [{ message: "failure" }] }), { status: 200 }));
  await assert.rejects(failure.add("project", "issue"));
  await assert.rejects(failure.setPriority(fields, "item", "P5" as "P1"));
});
test("status lookup binds the item to its Project", async () => {
  const client = new GitHubProjectItems("token", async () => new Response(JSON.stringify({ data: { node: { id: "item", project: { id: "project" }, fieldValueByName: { name: "Ready" } } } }), { status: 200 }));
  assert.equal(await client.readStatus("item", "project"), "Ready");
  await assert.rejects(client.readStatus("item", "other"));
});
test("Project metadata is returned only for the configured Project", async () => {
  const client = new GitHubProjectItems("token", async () => new Response(JSON.stringify({ data: { node: { id: "item", project: { id: "project" }, category: { text: "Bug" }, complexity: null, agent: null, mode: null, ordering: { number: 3 } } } }), { status: 200 }));
  assert.deepEqual(await client.readMetadata("item", "project"), { category: "Bug", complexity: null, agent: null, mode: null, ordering: 3 });
  await assert.rejects(client.readMetadata("item", "other"));
});
