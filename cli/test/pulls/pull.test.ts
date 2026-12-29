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

const read = () => JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers/github/pull.json"), "utf8"));

test("on a branch named only by digits, or like a number's name, nothing acts on the pull request of that number", () => {
  for (const branch of ["15", "#15"]) {
    const w = hosted("github");
    w.git(["switch", "-q", "-c", branch, "main"]);
    w.answer("gh", "pr view 15 *", { ...read(), number: 15, headRefOid: w.head() });
    w.answer("gh", `pr list *--head ${branch} *`, []);
    assert.equal(w.wbc(["pr", "view"]).stdout, "none\n");
    assert.match(w.wbc(["pr", "merge", "--why", "1"]).stderr, new RegExp(`no pull request for ${branch}`));
    // Its own, over a fork's branch of that name and one that's closed.
    const own = { ...read(), headRefName: branch, headRefOid: w.head() };
    w.answer("gh", `pr list *--head ${branch} *`, [
      { ...own, number: 9, isCrossRepository: true },
      { ...own, number: 8, state: "CLOSED" },
      own,
    ]);
    assert.match(w.wbc(["pr", "view"]).stdout, /^#7 /);
    assert.deepEqual(w.writes(), []);
  }
});

test("a second account logged out, or a login that can't be checked, hides nothing GitHub said", () => {
  const w = hosted("github");
  const second =
    "github.com\n  ✓ Logged in to github.com account eval-user (keyring)\n\n  X Failed to log in to github.com account eval-work (keyring)\n";
  w.answer("gh", "auth status *", second, 1);
  w.answer("gh", "auth status *--active*", "Logged in as eval-user\n");
  w.answer("gh", "pr merge *", "GraphQL: At least 1 approving review is required (mergePullRequest)\n", 1);
  assert.match(w.wbc(["pr", "merge", "--why", "1"]).stderr, /approving review is required/);
  // A server that fails one call fails the login's too.
  w.answer("gh", "auth status *", "X Failed to log in to github.com account eval-user (keyring)\n", 1);
  w.answer("gh", "pr merge *", "HTTP 502: Bad Gateway (https://api.github.com/graphql)\n", 1);
  w.answer("gh", "pr edit *", "");
  w.stacked(8);
  const { stderr } = w.wbc(["pr", "merge", "--why", "1"]);
  assert.match(stderr, /HTTP 502[\s\S]*whether #7 is merged is unknown/);
  assert.doesNotMatch(stderr, /logged in/);
  assert.doesNotMatch(w.writes().join("\n"), /pr edit 8 .*--base feat\/saved-carts/);
});

test("a check there twice counts as gh's own list has it: run again by its last run, for two events by both", () => {
  const w = hosted("github");
  const run = (conclusion: string, name = "title") => ({
    ...{ __typename: "CheckRun", name, workflowName: "PR title", status: "COMPLETED", conclusion },
  });
  const shows = (...statusCheckRollup: object[]) => {
    w.answer("gh", "pr view *", { ...read(), headRefOid: w.head(), statusCheckRollup });
    return /^checks: (.*)$/m.exec(w.wbc(["pr", "view", "7"]).stdout)?.[1];
  };
  const lists = (...buckets: string[]) =>
    w.answer(
      "gh",
      "pr checks *",
      buckets.map((bucket) => ({ name: "title", bucket, link: "" })),
    );
  lists("pass");
  assert.equal(shows(run("FAILURE"), run("SUCCESS")), "pass");
  assert.equal(shows(run("FAILURE", "lint"), run("SUCCESS")), "fail");
  lists("fail", "pass");
  assert.equal(shows(run("FAILURE"), run("SUCCESS")), "fail");
  // Alike, they need no second look.
  lists("fail");
  assert.equal(shows(run("SUCCESS"), run("SUCCESS")), "pass");
});

test("a title that went before its draft state was refused is said to have gone", () => {
  const w = hosted("github");
  w.answer("gh", "pr edit *", "");
  w.answer("gh", "pr ready *", "GraphQL: Draft pull requests aren't supported here\n", 1);
  const { status, stderr } = w.wbc(["pr", "edit", "7", "--title", "feat: Keep carts", "--draft"]);
  assert.equal(status, 1);
  assert.match(stderr, /aren't supported here\nthe rest of it is changed already/);
});

test("a repo named only by digits is asked for by its name, never as a number", () => {
  const w = hosted("github");
  w.git(["remote", "set-url", "origin", "git@github.com:acme/2048.git"]);
  w.wbc(["pr", "threads", "7"]);
  assert.match(w.log(), /-f owner=acme -f name=2048 -F n=7/);
});

test("the same words answer two general comments", () => {
  const w = hosted("gitlab");
  const note = (id: number, username: string, body: string) => ({
    ...{ id, body, author: { username }, system: false, resolvable: false },
    created_at: `2026-12-15T1${id}:00:00.000Z`,
  });
  w.answer("glab", "api */merge_requests/7/discussions[?]*", [
    { id: "aaa", notes: [note(1, "dana", "Rename it?")] },
    { id: "bbb", notes: [note(2, "dana", "Add a test?"), note(3, "eval-user", "Done.")] },
  ]);
  w.answer("glab", "api --method POST */discussions/aaa/notes *", { id: 4 });
  const { status, stderr } = w.wbc(["thread", "reply", `${w.url}#note_1`, "--body-file", w.file("r.md", "Done.\n")]);
  assert.equal(status, 0, stderr);
});

test("a wrapped line with a colon stays in its bullet", () => {
  const w = hosted("github");
  w.write("shop.py", "total = 3\n");
  w.commit(
    "fix: Keep it\n\n- Carts were lost on\n  Safari: it clears its storage\n  after a week\n- Two\nBREAKING CHANGE: gone\n",
  );
  w.git(["push", "-q"]);
  w.pull();
  const [first, second] = w.wbc(["pr", "bullets", "7"]).stdout.split("\n");
  assert.equal(first, "1. Carts were lost on Safari: it clears its storage after a week");
  assert.equal(second, "2. Two");
});

test("a commit's accents are whole in the whys a squash picks from", () => {
  const w = hosted("github");
  w.write("shop.py", "total = 3\n");
  w.commit("fix: Keep it\n\n- The Café lost carts\n");
  w.git(["push", "-q"]);
  w.pull();
  assert.match(w.wbc(["pr", "bullets", "7"]).stdout, /^1\. The Café lost carts$/m);
});
