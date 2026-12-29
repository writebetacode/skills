import assert from "node:assert/strict";
import { test } from "node:test";
import { ask } from "../src/git.ts";
import { filesIn, PLAIN_DIFF } from "../src/patch.ts";
import { world } from "./world.ts";

test("a file's name in a patch is the one it has on disk, whatever git writes round it", () => {
  const w = world();
  const names = ["plain", "a b", "café", 'a "b" c', "a\\b", "a\tb\r", "a\x01\x7f", "a\u2028b", "a/a/b", " b "];
  for (const name of names) w.write(name, "one = 1\n".repeat(9));
  const files = () => filesIn(ask(["diff", ...PLAIN_DIFF, "HEAD~1", "HEAD"], w.repo));
  const sides = (side: "was" | "path") =>
    files()
      .map((file) => file[side])
      .sort();
  w.commit("feat: Add them");
  assert.deepEqual(sides("path"), [...names].sort());
  assert.deepEqual(new Set(sides("was")), new Set([""]));
  for (const name of names) {
    w.write(`b/${name}`, `one = 1\n`.repeat(8));
    w.git(["rm", "-q", name]);
  }
  w.commit("refactor: Move them");
  assert.deepEqual(sides("was"), [...names].sort());
  assert.deepEqual(sides("path"), names.map((path) => `b/${path}`).sort());
  // One moved as it was has no lines, and so no name but where git says it's a rename.
  w.git(["mv", "b/plain", "plain"]);
  w.commit("refactor: Move it back");
  assert.deepEqual(files(), [{ was: "b/plain", path: "plain", hunks: [] }]);
});

test("a patch's lines are numbered on each side as the files have them, whatever they hold", () => {
  const w = world();
  w.write("a.py", "one\ntwo\nthree\nfour");
  w.commit("feat: Add it");
  // Lines that read as a patch's own.
  w.write("a.py", "one\n-- two\nthree\n@@ -1 +1 @@\nfour\n");
  w.commit("feat: Change it");
  const [file] = filesIn(ask(["diff", ...PLAIN_DIFF, "--unified=0", "HEAD~1", "HEAD"], w.repo));
  assert.deepEqual(file?.hunks, [
    [
      { kind: "removed", text: "two", old: 2, new: 2 },
      { kind: "added", text: "-- two", old: 3, new: 2 },
    ],
    [
      { kind: "removed", text: "four", old: 4, new: 4 },
      { kind: "added", text: "@@ -1 +1 @@", old: 5, new: 4 },
      { kind: "added", text: "four", old: 5, new: 5 },
    ],
  ]);
});
