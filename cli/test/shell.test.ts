import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { Refused, run, runCheck } from "../src/shell.ts";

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
