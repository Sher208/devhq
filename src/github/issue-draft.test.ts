import test from "node:test";
import assert from "node:assert/strict";
import { formatIssueDraft } from "./issue-draft.js";

test("formats the structured issue and rejects missing required content", () => {
  const draft = { title: " Task ", problem: "Problem", requirements: "Requirements", constraints: "", dependencies: "", acceptance: "Acceptance", tests: "Tests" };
  const result = formatIssueDraft(draft);
  assert.equal(result.title, "Task");
  assert.match(result.body, /## Dependencies\n\nNone specified/);
  assert.match(result.body, /## Acceptance criteria\n\nAcceptance/);
  assert.throws(() => formatIssueDraft({ ...draft, title: "one\ntwo" }), /Invalid/);
  assert.throws(() => formatIssueDraft({ ...draft, tests: " " }), /Invalid/);
});
