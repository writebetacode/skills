import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { git, nameOn, PLAIN_DIFF, Refused, run, runCheck } from "../src/shell.ts";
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

test("a file's name in a patch is the one it has on disk, whatever git writes round it", () => {
  const w = world();
  const names = ["plain", "a b", "café", 'a "b" c', "a\\b", "a\tb\r", "a\x01\x7f", "a\u2028b", "a/a/b", " b "];
  for (const name of names) w.write(name, "one = 1\n".repeat(9));
  const patch = () => git(["diff", ...PLAIN_DIFF, "-M", "HEAD~1", "HEAD"], w.repo).out.split("\n");
  const on = (start: string) => patch().flatMap((line) => (line.startsWith(`${start} `) ? [nameOn(line)] : []));
  w.commit("feat: Add them");
  assert.deepEqual(on("+++").sort(), [...names].sort());
  assert.deepEqual(new Set(on("---")), new Set([""]));
  for (const name of names) {
    w.write(`b/${name}`, `one = 1\n`.repeat(8));
    w.git(["rm", "-q", name]);
  }
  w.commit("refactor: Move them");
  assert.deepEqual(on("rename from").sort(), [...names].sort());
  assert.deepEqual(on("---").sort(), [...names].sort());
  assert.deepEqual(on("rename to").sort(), names.map((name) => `b/${name}`).sort());
});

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
