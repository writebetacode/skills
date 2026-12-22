import assert from "node:assert/strict";
import { existsSync, lstatSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, type PrSpec, world } from "../world.ts";

const _gifts = (more: Partial<PrSpec> = {}) => cart({ id: "01-gifts", branch: "feat/gifts", ...more });
const start = (name: string, ...more: string[]) => ["start", name, "--check", "true", ...more];

test("a fresh checkout gets the ignored files the repo says it needs as copies, and is set up once, before the checks", () => {
  const w = world();
  w.write(".gitignore", ".env\nsecret.txt\ndeps\nlocal/\n");
  w.write(".worktreeinclude", ".env\nlocal/\nREADME.new\n");
  w.commit("chore: Say what a worktree needs");
  w.git(["push", "-q", "origin", "main"]);
  w.write(".env", "KEY=1\n");
  w.write("local/a b.txt", "x\n");
  symlinkSync("nowhere", join(w.repo, "local/link"));
  w.write("secret.txt", "x\n");
  w.write("README.new", "mine, not added yet\n");
  const folder = w.plan({ name: "cart-extras", prs: [cart(), cart({ id: "02-more", branch: "feat/more" })] });
  const args = [
    "start",
    "cart-extras",
    "--setup",
    `echo ran >> "${w.top}/setups" && echo x > deps`,
    "--check",
    "test -f deps",
  ];
  const { status, stderr } = w.wbc(args);
  assert.equal(status, 0, stderr);
  const tree = w.tree("cart-extras");
  assert.equal(w.read(join(tree, ".env")), "KEY=1\n");
  assert.equal(lstatSync(join(tree, ".env")).isSymbolicLink(), false);
  assert.equal(w.read(join(tree, "local/a b.txt")), "x\n");
  assert.ok(lstatSync(join(tree, "local/link")).isSymbolicLink());
  assert.deepEqual(
    ["secret.txt", "README.new"].map((file) => existsSync(join(tree, file))),
    [false, false],
  );
  assert.match(
    w.read(join(folder, "tasks/01-cart-extras.md")),
    /^with: none\nsetup: echo ran .*\ncheck: test -f deps\n/m,
  );
  // The next PR's start knows how, for its own.
  w.sh(`sed -i.bak 's/01-cart-extras: building/01-cart-extras: committed/' '${folder}/status.md'`);
  assert.match(w.wbc(["next"]).stdout, /start '.*' --setup 'echo ran .*' --check 'test -f deps'$/m);
  assert.equal(w.wbc(["start", "cart-extras", "--check", "test -f deps"]).status, 0);
  assert.equal(w.read(join(w.top, "setups")), "ran\nran\n");
  // Made again, it's set up again.
  const next = w.tree("cart-extras", "02-more");
  assert.equal(w.read(join(next, ".env")), "KEY=1\n");
  w.git(["worktree", "remove", next]);
  assert.equal(w.wbc(["start", "cart-extras", "--check", "test -f deps"]).status, 0);
  assert.equal(w.read(join(w.top, "setups")), "ran\nran\nran\n");
});

test("when setting up fails it says what it said, and a retry goes on from there", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()] });
  const first = `echo first >> "${w.top}/setups"`;
  const run = (second: string, check = "true") =>
    w.wbc(["start", "cart-extras", "--setup", first, "--setup", second, "--check", check]);
  const failed = run("echo no network; exit 7");
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /exit 7\nno network/);
  assert.match(w.read(join(folder, "status.md")), /01-cart-extras: todo/);
  assert.equal(run("true", "false").status, 1);
  assert.equal(run("true").status, 0);
  assert.equal(w.read(join(w.top, "setups")), "first\n");
});

test("a check failing in a fresh checkout says it may not be set up, and what it lacks", () => {
  const w = world();
  w.write(".gitignore", "*.env\n");
  w.commit("chore: Ignore settings");
  w.git(["push", "-q", "origin", "main"]);
  w.write("dev.env", "KEY=1\n");
  w.plan({ name: "cart-extras", prs: [cart()] });
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "test -f dev.env"]);
  assert.equal(status, 1);
  assert.match(stderr, /no `--setup` was given/);
  assert.match(stderr, /lacks: dev\.env\. .*\.worktreeinclude/);
});

test("commit hooks a fresh checkout would skip are said", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["config", "core.hooksPath", ".husky/_"]);
  assert.match(w.wbc(start("cart-extras")).stdout, /hooks won't run in .*core\.hooksPath names \.husky\/_/);
  assert.doesNotMatch(w.wbc(start("cart-extras", "--setup", "mkdir -p .husky/_")).stdout, /hooks won't run/);
});
