import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMANDS, usage } from "../src/commands.ts";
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
    "release ship",
    "review post",
    "vault save",
  ]);
});

test("asked for help, it shows how a command is used, as an answer, and does nothing else", () => {
  const w = world();
  w.git(["branch", "feat/a"]);
  const says = (args: string[], words: string[]) =>
    assert.deepEqual(w.wbc(args), { status: 0, stdout: `${usage(words)}\n`, stderr: "" }, args.join(" "));
  for (const all of [["--help"], ["-h"], ["help"], ["help", "--help"]]) says(all, []);
  for (const name of Object.keys(COMMANDS)) {
    says([...name.split(" "), "--help"], name.split(" "));
    says(["help", ...name.split(" ")], name.split(" "));
  }
  says(["vault", "-h"], ["vault"]);
  says(["branch", "prune", "feat/a", "--help"], ["branch", "prune"]);
  says(["branch", "--help", "prune", "feat/a"], ["branch", "prune"]);
  assert.notEqual(w.git(["branch", "--list", "feat/a"]), "");
  // A file by that name, and words that only hold one.
  w.write("--help", "");
  assert.equal(w.wbc(["done", "docs: Add it", "--model", "m", "--no-test", "--", "--help"]).status, 1);
  assert.equal(w.wbc(["vault", "save", "--todo", "Ask for --help"]).status, 0);
  assert.equal(w.wbc(["nope"]).status, 2);
});

test("a reader that stops early is no error, and changes no exit code", () => {
  const w = world();
  for (const [command, status] of [
    ["--help", 0],
    ["repo default-branch", 0],
    ["repo host", 1],
    ["nope", 2],
  ]) {
    const piped = w.sh(`bash -c '"$0" ${command} 2>&1 | true; exit "\${PIPESTATUS[0]}"' "${w.bin}"`);
    assert.deepEqual([piped.status, piped.stdout, piped.stderr], [status, "", ""], `${command}`);
  }
});
