import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { git, Refused, run, runCheck } from "../src/shell.ts";
import { world } from "./world.ts";

test("a check that can't even be started says so, and is never taken for one that failed", () => {
  assert.throws(
    () => runCheck("true", join(import.meta.dirname, "no such folder")),
    (error) => error instanceof Refused && /couldn't run true.*ENOENT/.test(error.message),
  );
});

test("a command that can't be started says so", () => {
  assert.throws(
    () => run("git", ["--version"], join(import.meta.dirname, "no such folder")),
    (error) => error instanceof Refused && /couldn't run git.*ENOENT/.test(error.message),
  );
});

test("arguments reach a command as they are", () => {
  const words = ["a b", "$HOME", "it's", "*", ""];
  assert.equal(run("printf", ["[%s]", ...words], import.meta.dirname).out, "[a b][$HOME][it's][*][]");
});

test("git answers wbc the same whatever settings the user has, and does what they asked of it", () => {
  const w = world();
  w.write("cart.py", "a = 1\nb = 1\nc = 1\nd = 1\ne = 1\n");
  w.commit("feat: Save a cart");
  for (const tag of ["v1.0.0", "v1.0.1", "v1.0.2"]) w.git(["tag", tag]);
  w.write("cart.py", "a = 1\nb = 1\nc = 2\nd = 1\ne = 1\n");
  w.write("new.py", "new = 1\n");
  w.wbc(["--version"]);
  for (const args of [
    ["status", "--porcelain"],
    ["log", "--oneline", "-2"],
    ["log", "-p", "-1", "--format=%s"],
    ["tag", "--points-at", "HEAD"],
    ["grep", "-n", "total"],
    ["diff"],
    ["branch"],
  ]) {
    assert.equal(git(args, w.repo).out.trimEnd(), w.git(args), args.join(" "));
    assert.notEqual(w.sh(`git ${args.join(" ")}`).stdout.trimEnd(), w.git(args), args.join(" "));
  }
  // One that says what they want done stays theirs.
  w.git(["config", "--global", "rebase.autoStash", "true"]);
  assert.equal(git(["config", "rebase.autoStash"], w.repo).out, "true\n");
});
