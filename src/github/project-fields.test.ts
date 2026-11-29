import test from "node:test";
import assert from "node:assert/strict";
import { GitHubProjectFields } from "./project-fields.js";

const options = ["P0", "P1", "P2", "P3"].map((name, i) => ({ name, id: `option${i}` }));
const page = (nodes: unknown[], next = false, cursor: string | null = null) => new Response(JSON.stringify({ data: { user: { projectV2: { id: "project", fields: { nodes, pageInfo: { hasNextPage: next, endCursor: cursor } } } } } }));
test("loads and validates priority identifiers across project field pages", async () => {
  let count = 0;
  const reader = new GitHubProjectFields("secret", async (_url, init) => {
    const variables = JSON.parse(String(init?.body)).variables;
    if (count++ === 0) { assert.equal(variables.cursor, null); return page([], true, "next"); }
    assert.equal(variables.cursor, "next");
    return page([{ id: "field", name: "Priority", dataType: "SINGLE_SELECT", options }]);
  });
  assert.deepEqual(await reader.read("owner", 4), { projectId: "project", priorityFieldId: "field", priorities: { P0: "option0", P1: "option1", P2: "option2", P3: "option3" } });
});
test("fails closed on incomplete configuration, API errors and pagination cycles", async () => {
  const missing = new GitHubProjectFields("secret", async () => page([{ id: "field", name: "Priority", dataType: "SINGLE_SELECT", options: options.slice(1) }]));
  await assert.rejects(missing.read("owner", 4), /Invalid priority/);
  const forbidden = new GitHubProjectFields("secret", async () => new Response(JSON.stringify({ errors: [{ message: "secret" }] })));
  await assert.rejects(forbidden.read("owner", 4), /^Error: GitHub project lookup failed$/);
  const cycle = new GitHubProjectFields("secret", async () => page([], true, "same"));
  await assert.rejects(cycle.read("owner", 4), /pagination cycle/);
});
