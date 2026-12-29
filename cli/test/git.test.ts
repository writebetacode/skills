import assert from "node:assert/strict";
import { test } from "node:test";
import { git } from "../src/git.ts";
import { world } from "./world.ts";

test("git answers wbc the same whatever settings the user has, and does what they asked of it", () => {
  const w = world();
  w.write("cart.py", "a = 1\nb = 1\nc = 1\nd = 1\ne = 1\n");
  w.commit("feat: Save a cart");
  for (const tag of ["v1.0.0", "v1.0.1", "v1.0.2"]) w.git(["tag", tag]);
  w.write("cart.py", "a = 1\nb = 1\nc = 2\nd = 1\ne = 1\n");
  w.write("new.py", "new = 1\n");
  w.write("café.py", "new = 1\n");
  w.git(["add", "--intent-to-add", "café.py"]);
  w.wbc(["--version"]);
  for (const args of [
    ["status", "--porcelain"],
    ["log", "--oneline", "-2"],
    ["log", "-p", "-1", "--format=%s"],
    ["tag", "--points-at", "HEAD"],
    ["grep", "-n", "total"],
    ["diff"],
    ["diff", "--name-only"],
    ["branch"],
  ]) {
    assert.equal(git(args, w.repo).out.trimEnd(), w.git(args), args.join(" "));
    assert.notEqual(w.sh(`git ${args.join(" ")}`).stdout.trimEnd(), w.git(args), args.join(" "));
  }
  // One that says what they want done stays theirs.
  w.git(["config", "--global", "rebase.autoStash", "true"]);
  assert.equal(git(["config", "rebase.autoStash"], w.repo).out, "true\n");
});
