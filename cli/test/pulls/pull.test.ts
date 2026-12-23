import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { isSame, linked, repoOf } from "../../src/hosts/pick.ts";
import { splice } from "../../src/pulls/pull.ts";
import { hosted } from "../hosts/hosts.ts";
import { pullTests } from "./pulls.ts";

const START = "<!-- pr-body:start -->";
const END = "<!-- pr-body:end -->";

pullTests("github");

test("a description with no markers gets the section on top, and broken ones are left to a person", () => {
  assert.equal(splice("Theirs\n", "Mine"), `${START}\nMine\n${END}\n\nTheirs\n`);
  assert.equal(splice("", "Mine"), `${START}\nMine\n${END}\n`);
  for (const broken of [START, END, `${END}\n${START}`, `${START}\n${START}\n${END}`])
    assert.throws(() => splice(broken, "Mine"), /markers are broken/);
});

test("a merge's subject takes the (#7) ending where the base's history has it", () => {
  const w = hosted("github");
  w.answer("gh", "pr merge *", "");
  w.git(["switch", "-q", "main"]);
  for (const name of ["a", "b"]) {
    w.write(name, name);
    w.commit(`feat: Add ${name} (#${name === "a" ? 1 : 2})`);
  }
  w.git(["push", "-q", "origin", "main"]);
  w.pull({ state: "merged" });
  w.pull({}, true);
  assert.match(w.wbc(["pr", "merge", "7", "--why", "One"]).stdout, /feat: Save carts for later \(#7\)\n/);
});

test("a repo whose base has a merge queue takes it without the flag gh refuses there, and it's said as queued", () => {
  const w = hosted("github");
  w.answer("gh", "pr merge *", "");
  w.answer("gh", "pr merge *--delete-branch*", "Cannot use `-d` or `--delete-branch` when merge queue enabled\n", 1);
  const { status, stderr } = w.wbc(["pr", "merge", "--why", "1"]);
  assert.equal(status, 1);
  assert.match(stderr, /isn't merged: the host took it, but only queued it/);
  assert.equal(w.writes().length, 2);
});

test("a branch a fork has too is looked up as this repo's own", () => {
  const w = hosted("gitlab");
  const own = { iid: 7, state: "opened", source_project_id: 1, target_project_id: 1 };
  w.answer("glab", "api *merge_requests[?]source_branch=*", [{ ...own, iid: 9, source_project_id: 2 }, own]);
  assert.match(w.wbc(["pr", "view"]).stdout, /^!7 /);
  w.answer("glab", "api *merge_requests[?]source_branch=*", [{ ...own, iid: 9, source_project_id: 2 }]);
  assert.equal(w.wbc(["pr", "view"]).stdout, "none\n");
});

test("a site on a port of its own is the one its links name", () => {
  const w = hosted("gitlab");
  w.git(["remote", "set-url", "origin", "https://gitlab.corp.test:8443/acme/shop.git"]);
  const link = linked("https://gitlab.corp.test:8443/acme/shop/-/merge_requests/7");
  assert.ok(link && isSame(link.repo, repoOf(w.repo)));
  // glab knows a site by its name alone.
  assert.equal(link.repo.site, "gitlab.corp.test");
});

test("another repo's pull request is read by its link, and merged only from its own checkout", () => {
  const w = hosted("github");
  const other = "https://github.example.com/acme/web/pull/7";
  w.answer("gh", "auth status --hostname github.example.com", "ok\n");
  assert.equal(w.wbc(["pr", "view", other]).status, 0);
  assert.match(w.log(), /gh pr view 7 --repo github\.example\.com\/acme\/web /);
  assert.match(w.log(), /gh api user --hostname github\.example\.com/);
  assert.match(w.wbc(["pr", "merge", other, "--why", "One"]).stderr, /is another repo's: run this in its checkout/);
});

test("each failed run is run again once, and a check that isn't GitHub's own is named with its link", () => {
  const w = hosted("github");
  const link = (run: number, job: number) => `https://github.com/acme/shop/actions/runs/${run}/job/${job}`;
  w.answer("gh", "pr checks *", [
    { name: "test", bucket: "fail", link: link(31, 1) },
    { name: "lint", bucket: "cancel", link: link(31, 2) },
    { name: "e2e", bucket: "fail", link: link(32, 3) },
    { name: "deploy preview", bucket: "fail", link: "https://ci.example.com/9" },
    { name: "types", bucket: "pass", link: link(33, 4) },
  ]);
  w.answer("gh", "run rerun *", "");
  const { stdout } = w.wbc(["pr", "rerun", "7"]);
  assert.equal(
    stdout,
    "runs again: test, lint, e2e\nnot run again:\n- deploy preview: not one GitHub runs: https://ci.example.com/9\n`wbc pr checks 7 --wait` waits for them\n",
  );
  assert.deepEqual(
    w.writes().map((call) => call.split(" ")[3]),
    ["31", "32"],
  );
});

test("a team is asked by the name gh takes, and Copilot, which gh never shows as asked, isn't said to be missing", () => {
  const w = hosted("github");
  w.answer("gh", "pr edit 7 *", "");
  const saved = JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers/github/pull.json"), "utf8"));
  const team = { __typename: "Team", name: "Front end", slug: "acme/front-end" };
  w.answer("gh", "pr view *", { ...saved, reviewRequests: [team] });
  const said = w.wbc(["pr", "edit", "7", "--reviewer", "acme/front-end", "--reviewer", "copilot"]);
  assert.equal(said.status, 0, said.stderr);
  assert.match(said.stdout, /\nchanged: its reviewers\nwhether copilot is on it can't be read back/);
  assert.match(w.writes()[0] ?? "", /--add-reviewer acme\/front-end --add-reviewer @copilot$/);
  assert.match(w.wbc(["pr", "edit", "7", "--reviewer", "copilot-fan"]).stderr, /copilot-fan isn't asked to review/);
  assert.match(w.writes()[1] ?? "", /--add-reviewer copilot-fan$/);
});

test("a team's reviews are searched for as a team's", () => {
  const w = hosted("github");
  w.answer("gh", "pr list *", []);
  assert.equal(w.wbc(["pr", "find", "--reviewer", "acme/front-end"]).stdout, "none\n");
  assert.match(w.log(), /--search team-review-requested:acme\/front-end sort:updated-desc /);
});
