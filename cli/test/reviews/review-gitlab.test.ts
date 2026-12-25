import assert from "node:assert/strict";
import { test } from "node:test";
import { hosted } from "../hosts/hosts.ts";
import { reviewed, reviewTests } from "./reviews.ts";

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

test("comments published though GitLab never answered are marked as posted, and only what's left is called a draft", () => {
  const publishing = (after: unknown, code: 0 | 1 = 0) => {
    const w = hosted("gitlab");
    w.answer("glab", "api */draft_notes[?]*", after, code);
    w.answer("glab", "api */draft_notes[?]*", [], "0 once");
    w.answer("glab", "api --method POST */draft_notes *", { id: 51 });
    w.answer("glab", "api --method POST */discussions/*/notes *", { id: 9100 });
    w.answer("glab", "api --method POST *bulk_publish*", "502 Bad Gateway (HTTP 502)\n", 1);
    w.answer("glab", "api --method DELETE *draft_notes/*", "404 Not found (HTTP 404)\n", 1);
    return w.wbc(["review", "post", reviewed(w)]);
  };
  const went = publishing([]);
  assert.equal(went.status, 0, went.stderr);
  assert.match(went.stdout, /^posted on .*\n- 1.*\n- 2/);
  const { stderr: left } = publishing([{ id: 51 }]);
  assert.match(left, /HTTP 502[\s\S]*drafts are still there, seen only by you/);
  const { stderr: unread } = publishing("502 Bad Gateway (HTTP 502)\n", 1);
  assert.match(unread, /HTTP 502[\s\S]*whether its comments were published is unknown: look on \S+merge_requests\/7/);
  assert.doesNotMatch(unread, /seen only by you/);
});

test("a second round of changes asks for them again", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api */draft_notes[?]*", []);
  w.answer("glab", "api --method POST */draft_notes *", { id: 51 });
  w.answer("glab", "api --method POST */discussions/*/notes *", { id: 9100 });
  w.answer("glab", "api --method POST *bulk_publish*", "");
  w.answer("glab", "api */merge_requests/7/approvals *", { approved_by: [] });
  w.answer("glab", "api */merge_requests/7/reviewers *", [
    { user: { username: "eval-user" }, state: "requested_changes" },
  ]);
  w.wbc(["review", "post", reviewed(w), "--request-changes"]);
  assert.match(w.writes().find((call) => /bulk_publish/.test(call)) ?? "", /requested_changes/);
});

test("changes aren't said to be asked for when only the comments were published", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api */draft_notes[?]*", []);
  w.answer("glab", "api --method POST */draft_notes *", { id: 51 });
  w.answer("glab", "api --method POST */discussions/*/notes *", { id: 9100 });
  w.answer("glab", "api --method POST *bulk_publish*", "502 Bad Gateway (HTTP 502)\n", 1);
  w.answer("glab", "api */merge_requests/7/reviewers *", [{ user: { username: "eval-user" }, state: "reviewed" }]);
  assert.doesNotMatch(w.wbc(["review", "post", reviewed(w), "--request-changes"]).stdout, /changes requested/);
});
