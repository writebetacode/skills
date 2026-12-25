import assert from "node:assert/strict";
import { test } from "node:test";
import { hosted } from "../hosts/hosts.ts";
import { pullTests } from "./pulls.ts";

pullTests("gitlab");

test("a pipeline waiting for someone to start a job by hand has nothing to run again", () => {
  const w = hosted("gitlab");
  const pipeline = { id: 31, status: "manual", web_url: "https://gitlab.com/acme/shop/-/pipelines/31" };
  w.answer("glab", "api */pipelines/31/jobs[?]*", []);
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7 *", {
    ...{ iid: 7, web_url: w.url, title: "x", author: { username: "eval-user" }, state: "opened", sha: w.head() },
    ...{ target_branch: "main", source_branch: "feat/saved-carts", head_pipeline: pipeline },
  });
  const { status, stderr } = w.wbc(["pr", "rerun", "7"]);
  assert.equal(status, 1);
  assert.match(stderr, /nothing runs again:\n- a job someone has to start by hand: it didn't fail, it waits: \S+31/);
  assert.deepEqual(w.writes(), []);
});

test("a list GitLab didn't give isn't written over, since it takes each whole", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api --method PUT *", {});
  w.pull({ asked: null });
  const { status, stderr } = w.wbc(["pr", "edit", "7", "--reviewer", "sam"]);
  assert.equal(status, 1);
  assert.match(stderr, /GitLab didn't say who its reviewers are, and takes only the whole list/);
  assert.deepEqual(w.writes(), []);
});

test("the last reviewer is taken off, and nobody of that name is said", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api --method PUT *", {});
  w.answer("glab", "api users[?]username=nobody *", []);
  w.pull({ asked: [] });
  for (const _ of [1, 2]) w.pull({ asked: ["dana"] }, true);
  assert.equal(w.wbc(["pr", "edit", "7", "--unreviewer", "dana"]).status, 0);
  assert.match(w.writes()[0] ?? "", /"reviewer_ids":\[0\]/);
  assert.match(w.wbc(["pr", "edit", "7", "--label", "bug", "--reviewer", "nobody"]).stderr, /nobody called nobody/);
  assert.equal(w.writes().length, 1);
});

test("a label GitLab doesn't have is refused, since adding it would make a new one for the whole project", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api --method PUT *", {});
  const { status, stderr } = w.wbc(["pr", "edit", "7", "--label", "cart", "--label", "bgu", "--reviewer", "sam"]);
  assert.equal(status, 1);
  assert.match(stderr, /acme\/shop has no label bgu, and GitLab would make a new one: /);
  assert.deepEqual(w.writes(), []);
});

test("changes someone asked for show as that, whatever else holds up the merge", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api *merge_requests/7/reviewers *", [{ user: { username: "dana" }, state: "requested_changes" }]);
  w.pull({ asked: ["dana"] });
  assert.match(w.wbc(["pr", "view", "7"]).stdout, /^review: changes$/m);
});

test("what went before asking someone to look again was refused is said to have gone", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api --method PUT *", {});
  w.answer("glab", "mr update *", "403 Forbidden\n", 1);
  w.pull({ asked: ["dana"] });
  const { status, stderr } = w.wbc(["pr", "edit", "7", "--label", "cart", "--reviewer", "dana"]);
  assert.equal(status, 1);
  assert.match(stderr, /403 Forbidden\nthe rest of it is changed already/);
});

test("changes asked for by someone no longer a reviewer still show", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7 *", {
    ...{ iid: 7, web_url: w.url, title: "t", author: { username: "eval-user" }, state: "opened" },
    ...{ target_branch: "main", source_branch: "feat/saved-carts", source_project_id: 1, target_project_id: 1 },
    ...{ sha: w.head(), detailed_merge_status: "requested_changes", reviewers: [] },
  });
  assert.match(w.wbc(["pr", "view", "7"]).stdout, /^review: changes$/m);
});

test("a link to a heading is no ticket", () => {
  const w = hosted("gitlab");
  w.pull({ body: "See [setup](docs/setup.md#1-install)." });
  assert.match(w.wbc(["pr", "view", "7"]).stdout, /^tickets: none$/m);
});
