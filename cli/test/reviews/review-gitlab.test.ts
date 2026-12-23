import assert from "node:assert/strict";
import { test } from "node:test";
import { hosted } from "../hosts/hosts.ts";
import { reviewTests } from "./reviews.ts";

reviewTests("gitlab");

test("a request for changes isn't taken back while drafts of yours wait, since that would publish them", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api */merge_requests/7/approvals *", { approvals_left: 0, approved_by: [] });
  const you = { user: { id: 1, username: "eval-user" }, state: "requested_changes" };
  w.answer("glab", "api */merge_requests/7/reviewers *", [you]);
  w.answer("glab", "api */draft_notes[?]*", [{ id: 1 }]);
  const { status, stderr } = w.wbc(["review", "dismiss", "7", "--why", "Fixed"]);
  assert.equal(status, 1);
  assert.match(stderr, /1 comments of yours are drafts/);
  assert.deepEqual(w.writes(), []);
});
