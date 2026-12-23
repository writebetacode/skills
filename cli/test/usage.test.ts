import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMANDS, find, usage } from "../src/commands.ts";
import { wbc } from "../src/wbc.ts";
import { world } from "./world.ts";

const read = (args: string[]) => {
  const found = find(args);
  assert.ok(found);
  return found.command.read(found.rest);
};
/** What a wrong line is told; its folder doesn't exist, so nothing it asks for could be done. */
const told = (args: string[]) => wbc({ wbc: "wbc", cwd: "/no such folder" }, args);

test("start takes every check and criterion it's given, in order", () => {
  const args = ["start", "fix/cart", "--criterion", "a", "--check", "x", "--criterion", "b", "--check", "y -z"];
  const { words, flags } = read(args);
  assert.deepEqual(words, ["fix/cart"]);
  assert.deepEqual(
    [flags.check, flags.criterion],
    [
      ["x", "y -z"],
      ["a", "b"],
    ],
  );
});

test("done tells its message from its files", () => {
  const args = ["done", "feat: Add a cart", "--why", "It sells", "--model", "Haiku", "--", "shop.py", "--odd name.py"];
  const { words, flags, files } = read(args);
  assert.deepEqual(words, ["feat: Add a cart"]);
  assert.deepEqual([flags.why, flags.model], [["It sells"], "Haiku"]);
  assert.deepEqual(files, ["shop.py", "--odd name.py"]);
});

test("text that starts like a list's line is a word, or an option's value, never an option", () => {
  assert.deepEqual(read(["vault", "add", "shop", "Now", "- It sells"]).words, ["shop", "Now", "- It sells"]);
  assert.deepEqual(read(["vault", "set", "shop", "left", "-5"]).words, ["shop", "left", "-5"]);
  assert.deepEqual(read(["done", "fix: A", "--why", "- a", "--", "x"]).flags.why, ["- a"]);
});

const wrong: [string, string[], RegExp][] = [
  ["nothing", [], /say what to do/],
  ["an unknown command", ["go"], /no `wbc go`/],
  ["an unknown option", ["next", "--all"], /--all/],
  ["two plans", ["next", "a", "b"], /too many: b/],
  ["a start with nothing named", ["start", "--check", "x"], /needs a plan/],
  ["a start with no check", ["start", "fix/cart"], /needs a --check/],
  ["a start with checks and none", ["start", "fix/cart", "--check", "x", "--no-checks"], /no --check/],
  ["a done with no message", ["done", "--model", "Haiku", "--", "a"], /subject/],
  ["a done with no model", ["done", "fix: A", "--", "a"], /--model/],
  ["a done with no files", ["done", "fix: A", "--model", "Haiku"], /files/],
  ["files with nothing changed", ["done", "--no-changes", "--", "a"], /no files/],
  ["a test with nothing changed", ["done", "--no-changes", "--test", "x"], /no --test/],
  [
    "a done with tests and none",
    ["done", "fix: A", "--model", "Haiku", "--test", "x", "--no-test", "--", "a"],
    /no --test/,
  ],
  ["a test of two lines", ["done", "fix: A", "--model", "Haiku", "--test", "x\ny", "--", "a"], /one line/],
  ["files for next", ["next", "--", "a"], /no files/],
];
for (const [what, args, says] of wrong) {
  test(`${what} is wrong usage, and says why`, () => {
    const { status, stdout, stderr } = told(args);
    assert.deepEqual([status, stdout], [2, ""]);
    assert.match(stderr, says);
    assert.match(stderr, /\nusage: wbc /);
  });
}

test("a wrong line shows how that kind of command is used, not all of them", () => {
  const place = usage(["start"]);
  assert.match(place, /wbc start /);
  assert.match(place, /wbc done /);
  assert.doesNotMatch(place, /wbc repo /);
  const repo = usage(["repo", "nope"]);
  assert.match(repo, /wbc repo main/);
  assert.doesNotMatch(repo, /wbc start /);
  assert.equal(told(["repo", "nope"]).stderr, `there's no \`wbc repo nope\`\n${repo}\n`);
});

test("a command given wrongly shows how it alone is used", () => {
  const save = usage(["vault", "save", "--nope"]);
  assert.match(save, /wbc vault save /);
  assert.doesNotMatch(save, /wbc vault find/);
});

test("with no such kind, every command is shown", () => {
  const all = usage(["go"]);
  assert.match(all, /wbc start /);
  assert.match(all, /wbc repo main/);
});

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
