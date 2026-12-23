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
