import assert from "node:assert/strict";
import { chmodSync, copyFileSync, mkdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { shop } from "./shop.ts";

const URL = "https://github.com/acme/shop/releases/tag/v1.3.0";
const NO_MERGE_COMMITS = "GraphQL: Merge commits are not allowed on this repository. (mergePullRequest)\n";

/** A shop with a release drafted, on a host where what's opened and merged happens on origin too, as in the evals. */
function drafted() {
  const w = shop();
  w.write("package.json", '{\n  "name": "shop",\n  "version": "1.2.0"\n}\n');
  w.lands("feat: Save a cart");
  const keep = join(w.home, ".keep");
  mkdirSync(keep);
  symlinkSync(w.tools, join(w.home, ".stubs"));
  copyFileSync(join(import.meta.dirname, "../../../evals/lib/fake-pull"), join(keep, "gh"));
  chmodSync(join(keep, "gh"), 0o755);
  writeFileSync(join(keep, "origin"), `${join(realpathSync(w.top), "origin.git")}\n`);
  w.env.PATH = `${keep}:${w.env.PATH}`;
  w.answer("gh", "pr view *", 'no pull requests found for branch "chore/release-v1.3.0"\n', 1);
  w.answer("gh", "pr create *", "https://github.com/acme/shop/pull/7\n");
  w.answer("gh", "pr merge *", "");
  w.answer("gh", "pr list *--base chore/release-v1.3.0 *", []);
  w.answer("gh", "release view v1.3.0 *", "release not found\n", 1);
  w.answer("gh", "release create v1.3.0 *", `${URL}\n`);
  w.release("draft", "1.3.0", "Carts that last");
  const ship = (...more: string[]) =>
    w.release(
      ...["ship", "1.3.0", "--model", "Claude Haiku 5.5"],
      ...(more.length ? more : ["--change", "CHANGELOG.md: what's in v1.3.0", "--change", "package.json: the version"]),
      ...["--", "CHANGELOG.md", "package.json"],
    );
  /** Each call that changed something on the host, by its first words. */
  const sent = () => w.writes().map((call) => call.split(" ").slice(0, 3).join(" "));
  const onOrigin = (ref: string) => w.git(["ls-remote", "origin", ref]).split("\t")[0];
  return { ...w, ship, sent, onOrigin };
}

/** The commands a refusal says are left, from the release's own checkout, `wbc`'s by their words. */
const left = (said: string) => {
  const [cd = "", ...rest] = said.split("in order:\n\n")[1]?.split("\n") ?? [];
  assert.match(cd, /^cd '.*\/shop'$/);
  return rest.map((line) => line.replace(/^'[^']*wbc' /, ""));
};

test("a drafted release goes out in one command, from its commit to the published release", () => {
  const w = drafted();
  w.git(["tag", "-a", "my-own-mark", "-m", "mine"]);
  w.git(["config", "--global", "push.followTags", "true"]);
  const said = w.ship("--effort", "high", "--change", "CHANGELOG.md, package.json: v1.3.0", "--change", "All by hand");
  assert.match(said, new RegExp(`^published v1\\.3\\.0: ${URL}$`, "m"));
  assert.deepEqual(w.sent(), ["gh pr create", "gh pr merge", "gh release create"]);
  const [open = "", merge = ""] = w.writes();
  assert.match(open, /--title chore\(release\): v1\.3\.0 .*--base main/);
  const body = open.replaceAll(/^ {4}/gm, "");
  assert.match(
    body,
    /## Tickets\n\n- N\/A\n\n## Summary\n\n\*\*Carts that last\*\*\n\[v1\.2\.0\.\.\.v1\.3\.0\]\(\S+\)\n\n## Changes\n\n- `CHANGELOG\.md`, `package\.json`: v1\.3\.0\n- All by hand\n/,
  );
  assert.match(merge, / --merge /);
  // On main now, with the merge, its tag on the commit it merged as, and the branch gone from both places.
  assert.equal(w.git(["branch", "--show-current"]), "main");
  assert.equal(w.git(["branch", "--list", "chore/*"]), "");
  assert.equal(w.onOrigin("refs/heads/chore/release-v1.3.0"), "");
  assert.equal(w.git(["rev-parse", "v1.3.0^{commit}"]), w.onOrigin("refs/heads/main"));
  assert.equal(w.onOrigin("refs/tags/my-own-mark"), "");
  assert.match(
    w.git(["log", "-1", "--format=%B", "v1.3.0^2"]),
    /^chore\(release\): v1\.3\.0\n\nCo-Authored-By: Claude Haiku 5\.5 \(high effort, .*\)$/,
  );
  assert.equal(w.git(["show", "--name-only", "--format=", "v1.3.0^2"]), "CHANGELOG.md\npackage.json");
});

test("a repo that only squashes gets the release squashed, under its own subject", () => {
  const w = drafted();
  w.answer("gh", "pr merge * --merge *", NO_MERGE_COMMITS, 1);
  assert.match(w.ship(), /^published v1\.3\.0/m);
  assert.match(
    w.writes().findLast((call) => call.startsWith("gh pr merge")) ?? "",
    / --squash --subject chore\(release\): v1\.3\.0/,
  );
  assert.equal(w.git(["log", "-1", "--format=%s", "v1.3.0"]), "chore(release): v1.3.0");

  const stopped = drafted();
  stopped.answer("gh", "pr merge * --merge *", NO_MERGE_COMMITS, 1);
  stopped.answer("gh", "pr merge * --squash *", "GraphQL: Base branch was modified (mergePullRequest)\n", 1);
  assert.equal(left(stopped.ship())[1], "pr merge https://github.com/acme/shop/pull/7");
});

test("a pull request the repo has its own template for goes up as the file given", () => {
  const w = drafted();
  assert.match(w.ship("--body-file", w.file("body.md", "## What\n\nA release.\n")), /^published/m);
  assert.match(w.writes()[0] ?? "", /## What\n {4}\n {4}A release\./);
});

test("a step that fails stops it there, with its words and each command still to run", () => {
  const w = drafted();
  w.answer("gh", "pr checks *", [
    { name: "test", bucket: "fail", link: "https://github.com/acme/shop/actions/runs/31/job/456789" },
  ]);
  const said = w.ship();
  assert.match(said, /^1: #7 not merged, its checks haven't passed\nchecks: fail\n- test /);
  assert.deepEqual(left(said), [
    "pr checks https://github.com/acme/shop/pull/7 --wait",
    "pr merge https://github.com/acme/shop/pull/7 --merge-commit",
    "release tag 1.3.0 <the commit it merged as>",
    "release publish 1.3.0",
    "branch prune chore/release-v1.3.0",
  ]);
  assert.deepEqual(w.sent(), ["gh pr create"]);
  assert.equal(w.onOrigin("refs/tags/v1.3.0"), "");

  const late = drafted();
  late.answer("gh", "release create v1.3.0 *", "HTTP 502\n", 1);
  const unpublished = late.ship();
  assert.match(unpublished, /^1: .*HTTP 502/);
  assert.deepEqual(left(unpublished), ["release publish 1.3.0", "branch prune chore/release-v1.3.0"]);
  assert.notEqual(late.onOrigin("refs/tags/v1.3.0"), "");

  const cut = drafted();
  rmSync(join(cut.top, "origin.git"), { recursive: true });
  const offline = cut.ship();
  assert.match(offline, /^1: .*push/s);
  assert.match(offline, /^cd .*\ngit push --no-follow-tags -u origin chore\/release-v1\.3\.0$/m);
  assert.match(offline, /pr open --title 'chore\(release\): v1\.3\.0' --body-file \S/);
});

test("nothing is committed off the release's own branch, or with no list of changes", () => {
  const w = drafted();
  const head = () => w.git(["rev-parse", "HEAD"]);
  const before = head();
  assert.match(w.release("ship", "1.3.0", "--model", "Haiku", "--", "CHANGELOG.md"), /^2: .*--change/);
  assert.match(w.release("ship", "1.3.0", "--change", "x: y", "--model", "Haiku"), /^2: .*files/);
  assert.match(
    w.release("ship", "1.4.0", "--change", "x: y", "--model", "Haiku", "--", "CHANGELOG.md"),
    /^1: .*chore\/release-v1\.4\.0/,
  );
  assert.equal(head(), before);
  assert.deepEqual(w.sent(), []);
});
