import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMANDS } from "../src/commands.ts";
import { world } from "./world.ts";

const REPORT =
  "Your reply to the user: per the `voice` skill's rules, prose, no bold label opening a bullet or paragraph.\n";

test("a command work often ends on says how a report reads, apart from its answer", () => {
  const w = world();
  const saved = w.wbc(["vault", "save", "--todo", "Buy stamps"]);
  assert.equal(saved.status, 0, saved.stderr);
  assert.equal(saved.stderr, REPORT);
  assert.match(saved.stdout, /Buy stamps/);
  assert.doesNotMatch(saved.stdout, /bold label/);
  const refused = w.wbc(["vault", "save", "no such note"]);
  assert.equal(refused.status, 1);
  assert.doesNotMatch(refused.stderr, /bold label/);
  assert.equal(w.wbc(["vault", "root"]).stderr, "");
});

test("only the commands work often ends on say it", () => {
  const ends = Object.keys(COMMANDS).filter((name) => COMMANDS[name]?.ends);
  assert.deepEqual(ends.sort(), [
    "branch prune",
    "plan approve",
    "pr merge",
    "pr open",
    "release publish",
    "review post",
    "vault save",
  ]);
});
