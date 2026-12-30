import assert from "node:assert/strict";
import { chmodSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { world } from "../world.ts";

/** A repo with two files changed and a new one, on a ticket's branch, and `wbc commit` in it. */
function changed() {
  const w = world();
  w.git(["switch", "-qc", "feat/abc-12-cart"]);
  w.write("a.txt", "one\ntwo\nthree\n");
  w.write("b.txt", "b\n");
  w.commit("feat: Add them");
  w.write("a.txt", "ONE\ntwo\nTHREE\n");
  w.write("b.txt", "B\n");
  w.write("new one.txt", "new\n");
  const commit = (args: string[] = [], ...files: string[]) =>
    w.wbc([
      "commit",
      "feat: Ship it",
      "--model",
      "Claude Haiku 5.5",
      ...args,
      ...(files.length ? ["--", ...files] : []),
    ]);
  const state = () => [w.git(["rev-parse", "HEAD"]), w.git(["diff", "--cached"]), w.git(["diff"])];
  const files = () => w.git(["show", "--name-only", "--format=", "HEAD"]).split("\n");
  const hook = (script: string) => {
    w.write(".git/hooks/pre-commit", `#!/bin/sh\necho ran >> .git/hook.log\n${script}\n`);
    chmodSync(join(w.repo, ".git/hooks/pre-commit"), 0o755);
    return () => w.read(join(w.repo, ".git/hook.log")).trim().split("\n").length;
  };
  return { ...w, commit, state, files, hook };
}

test("what's staged is committed exactly as staged, with the ticket and the credit line put in", () => {
  const w = changed();
  // Half of a file: its first line, and not its last.
  w.write("a.txt", "ONE\ntwo\nthree\n");
  w.git(["add", "a.txt"]);
  w.write("a.txt", "ONE\ntwo\nTHREE\n");
  const { status, stdout, stderr } = w.commit(["--why", "It sells", "--effort", "high"]);
  assert.equal(status, 0, stderr);
  assert.match(
    w.git(["log", "-1", "--format=%B"]),
    /^feat\(ABC-12\): Ship it\n\n- It sells\n\nCo-Authored-By: Claude Haiku 5\.5 \(high effort, \d{4}-\d\d-\d\d\)$/,
  );
  assert.deepEqual(w.files(), ["a.txt"]);
  assert.equal(w.git(["show", "HEAD:a.txt"]), "ONE\ntwo\nthree");
  assert.match(
    stdout,
    /^Committed [0-9a-f]{7,}: feat\(ABC-12\): Ship it\nStill uncommitted: a\.txt, b\.txt, new one\.txt$/m,
  );
});

test("with nothing staged the files named are committed, and no others", () => {
  const w = changed();
  const { status, stderr } = w.commit([], "a.txt", "new one.txt");
  assert.equal(status, 0, stderr);
  assert.deepEqual(w.files(), ["a.txt", "new one.txt"]);
  assert.match(w.git(["status", "--porcelain"]), /^ M b\.txt$/);
});

test("staged and named at once, neither, or a message that breaks the format is refused, changing nothing", () => {
  const w = changed();
  const nothing = w.state();
  assert.match(w.commit().stderr, /nothing is staged.*a\.txt, b\.txt, new one\.txt/i);
  assert.match(w.wbc(["commit", "feat: ship", "--model", "Haiku", "--", "a.txt"]).stderr, /capital/);
  assert.deepEqual(w.state(), nothing);
  w.git(["add", "b.txt"]);
  const staged = w.state();
  const { status, stderr } = w.commit([], "a.txt");
  assert.equal(status, 1);
  assert.match(stderr, /b\.txt.*staged already.*naming no files/);
  assert.deepEqual(w.state(), staged);
  assert.equal(w.wbc(["commit", "feat: Ship", "--", "a.txt"]).status, 2);
  const clean = world();
  assert.match(clean.wbc(["commit", "feat: Ship", "--model", "Haiku"]).stderr, /nothing.*changed/i);
});

test("a hook that refuses what you staged is shown with each file it rewrote, and nothing more is staged", () => {
  const w = changed();
  w.git(["add", "a.txt"]);
  const [head, index] = w.state();
  const ran = w.hook("echo formatted >> a.txt; echo 'no secrets here'; exit 1");
  const { status, stderr } = w.commit();
  assert.equal(status, 1);
  assert.match(stderr, /no secrets here/);
  assert.match(stderr, /rewrote a\.txt[,.;:)]/);
  assert.doesNotMatch(stderr, /b\.txt/);
  assert.equal(ran(), 1);
  assert.deepEqual(w.state().slice(0, 2), [head, index]);
});

test("a hook's rewrites of the files named go in, and one that still refuses leaves nothing staged", () => {
  const w = changed();
  const ran = w.hook("grep -q formatted a.txt && exit 0; echo formatted >> a.txt; exit 1");
  const { status, stderr } = w.commit([], "a.txt");
  assert.equal(status, 0, stderr);
  assert.equal(ran(), 2);
  w.hook("echo 'no secrets here'; exit 1");
  const refused = w.commit([], "b.txt");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /no secrets here/);
  assert.equal(w.git(["diff", "--cached", "--name-only"]), "");
});
