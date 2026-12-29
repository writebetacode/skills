import assert from "node:assert/strict";
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { snapshot, world } from "../world.ts";

type World = ReturnType<typeof world>;
const copy = (w: World, args: string[], cwd = w.repo) => {
  const { status, stdout, stderr } = w.wbc(["copy", ...args], cwd);
  return status ? `${status}: ${stderr.trim()}` : stdout.trimEnd();
};

const NOT_HERE = "isn't one of this repo's worktrees: run this in the repo it was copied from";

test("a copy is HEAD alone, and with the changes when asked: staged, unstaged and new, never ignored ones", () => {
  const w = world();
  w.write("old.py", "old = 1\n");
  w.write(".gitignore", "secret.txt\n");
  writeFileSync(join(w.repo, "latin.txt"), Buffer.from("caf\xe9\n", "latin1"));
  w.commit("feat: Add files");
  w.git(["rm", "-q", "old.py"]);
  w.write("shop.py", "total = 2\n");
  w.git(["add", "shop.py"]);
  w.write("shop.py", "total = 3\n");
  writeFileSync(join(w.repo, "latin.txt"), Buffer.from("caf\xe9s\n", "latin1"));
  writeFileSync(join(w.repo, "new image.bin"), Buffer.from([0, 255, 1]));
  symlinkSync("shop.py", join(w.repo, "link.py"));
  w.write("deep/er/new.py", "new = 1\n");
  w.write("secret.txt", "shh\n");
  // A setting that changes what a diff looks like.
  w.git(["config", "diff.noprefix", "true"]);
  const before = [snapshot(w.repo).filter((line) => !line.startsWith(".git")), w.git(["status", "--porcelain"])];

  const plain = copy(w, ["add"]);
  assert.equal(readFileSync(join(plain, "shop.py"), "utf8"), "total = 1\n");
  assert.ok(existsSync(join(plain, "old.py")) && !existsSync(join(plain, "link.py")));
  assert.equal(w.git(["branch", "--show-current"], plain), "");

  const whole = copy(w, ["add", "--changes"], join(w.repo, "deep"));
  assert.equal(readFileSync(join(whole, "shop.py"), "utf8"), "total = 3\n");
  assert.deepEqual(readFileSync(join(whole, "latin.txt")), Buffer.from("caf\xe9s\n", "latin1"));
  assert.deepEqual(readFileSync(join(whole, "new image.bin")), Buffer.from([0, 255, 1]));
  assert.ok(lstatSync(join(whole, "link.py")).isSymbolicLink());
  assert.ok(existsSync(join(whole, "deep/er/new.py")));
  assert.ok(!existsSync(join(whole, "old.py")) && !existsSync(join(whole, "secret.txt")));

  assert.deepEqual(
    [snapshot(w.repo).filter((line) => !line.startsWith(".git")), w.git(["status", "--porcelain"])],
    before,
  );
  for (const each of [plain, whole]) assert.equal(copy(w, ["remove", each], w.home), "");
  assert.ok(!existsSync(plain) && !existsSync(whole) && !existsSync(`${whole}.patch`));
  assert.equal(w.git(["worktree", "list"]).split("\n").length, 1);
});

test("a link that leads nowhere is copied as it is, and a file that can't be read leaves no copy behind", () => {
  const w = world();
  symlinkSync("nowhere", join(w.repo, "dangling"));
  w.write("deep/er/new.py", "new = 1\n");
  symlinkSync("/no/such/file", join(w.repo, "deep/dangling"));
  const made = copy(w, ["add", "--changes"]);
  assert.equal(readlinkSync(join(made, "dangling")), "nowhere");
  assert.equal(readlinkSync(join(made, "deep/dangling")), "/no/such/file");
  assert.ok(existsSync(join(made, "deep/er/new.py")));
  assert.equal(copy(w, ["remove", made]), "");
  w.write("locked.txt", "x\n");
  chmodSync(join(w.repo, "locked.txt"), 0o000);
  assert.match(copy(w, ["add", "--changes"]), /^1: couldn't copy locked\.txt: .*permission denied/);
  assert.equal(w.git(["worktree", "list"]).split("\n").length, 1);
});

test("removing takes only a copy it made, changes and all", () => {
  const w = world();
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", own]);
  assert.equal(copy(w, ["remove", own]), `1: ${own} isn't a copy wbc made`);
  const lookalike = join(w.top, "scratch.mine");
  w.write("notes.md", "mine\n", lookalike);
  assert.equal(copy(w, ["remove", lookalike]), `1: ${lookalike} ${NOT_HERE}`);
  assert.ok(existsSync(own) && existsSync(join(lookalike, "notes.md")));
  const made = copy(w, ["add"]);
  w.write("shop.py", "total = 9\n", made);
  assert.equal(copy(w, ["remove", made]), "");
  assert.ok(!existsSync(made));
});

test("a copy another checkout was copied over is removed, and that checkout and its work stay", () => {
  const w = world();
  const beside = join(w.top, "beside");
  w.git(["worktree", "add", "-q", "--detach", beside]);
  const other = world();
  const elsewhere = join(other.top, "elsewhere");
  other.git(["worktree", "add", "-q", "--detach", elsewhere]);
  for (const over of [beside, elsewhere]) {
    const made = copy(w, ["add"]);
    w.write("notes.md", "mine\n", over);
    // Its .git comes along, so git takes the copy for that checkout.
    cpSync(over, made, { recursive: true });
    assert.equal(copy(w, ["remove", made]), "");
    assert.ok(!existsSync(made));
    assert.equal(w.git(["status", "--porcelain"], over), "?? notes.md");
  }
  assert.equal(w.git(["worktree", "list"]).split("\n").length, 2);
  assert.equal(other.git(["worktree", "list"]).split("\n").length, 2);
});

test("a copy whose git folder leads to another repo, or is its own, goes only from the repo it was made in", () => {
  const w = world();
  const other = world();
  const elsewhere = join(other.top, "elsewhere");
  other.git(["worktree", "add", "-q", "--detach", elsewhere]);
  for (const over of [elsewhere, w.repo]) {
    const made = copy(w, ["add"]);
    rmSync(join(made, ".git"));
    cpSync(over, made, { recursive: true });
    assert.equal(copy(w, ["remove", made], w.home), `1: ${made} ${NOT_HERE}`);
    assert.ok(existsSync(join(made, "shop.py")));
    assert.equal(copy(w, ["remove", made]), "");
    assert.ok(!existsSync(made));
  }
  assert.equal(w.git(["worktree", "list"]).split("\n").length, 1);
});

test("a copy already gone is still cleared from its repo", () => {
  const w = world();
  const made = copy(w, ["add"]);
  rmSync(made, { recursive: true });
  assert.equal(copy(w, ["remove", made]), "");
  assert.doesNotMatch(w.git(["worktree", "list"]), /scratch\./);
  assert.match(copy(w, ["remove", made], w.vault), /^1: /);
});

test("there's no copy of a folder outside a repo", () => {
  const w = world();
  assert.match(copy(w, ["add"], w.vault), /^1: .*not a git repository/);
});

test("a copy is removed in a repo whose git folder is bare or kept elsewhere", () => {
  const bare = world();
  bare.git(["clone", "-q", "--bare", bare.repo, join(bare.top, "hub/.bare")], bare.top);
  bare.git(["worktree", "add", "-q", join(bare.top, "hub/main"), "main"], join(bare.top, "hub/.bare"));
  const apart = world();
  apart.git(["init", "-q", `--separate-git-dir=${join(apart.top, "gits")}`, "."]);
  for (const [w, cwd] of [
    [bare, join(bare.top, "hub/main")],
    [apart, apart.repo],
  ] as const) {
    const made = copy(w, ["add"], cwd);
    assert.equal(copy(w, ["remove", made], w.home), "");
    assert.equal(existsSync(made), false);
  }
});

test("a checkout hook that fails leaves the copy made, and no stray folder", () => {
  const w = world();
  writeFileSync(join(w.repo, ".git/hooks/post-checkout"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  const { status, stdout, stderr } = w.wbc(["copy", "add"]);
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(stdout.trim(), "shop.py")));
  assert.equal(w.wbc(["copy", "remove", stdout.trim()]).status, 0);
});

test("a copy carries a change made in the middle of a file", () => {
  const w = world();
  w.write("cart.py", "a = 1\nb = 1\nc = 1\nd = 1\ne = 1\n");
  w.commit("feat: Save a cart");
  w.write("cart.py", "a = 1\nb = 1\nc = 2\nd = 1\ne = 1\n");
  const made = copy(w, ["add", "--changes"]);
  assert.equal(readFileSync(join(made, "cart.py"), "utf8"), w.read(join(w.repo, "cart.py")));
});

test("a copy with the changes holds no other checkout or repo that sits in the one it's made from", () => {
  const w = world();
  const theirs = join(w.repo, ".claude/worktrees/theirs");
  w.git(["worktree", "add", "-q", "-b", "feat/theirs", theirs]);
  w.git(["clone", "-q", join(w.top, "origin.git"), join(w.repo, "vendor/shop")]);
  w.write("vendor/new.py", "new = 1\n");
  const made = copy(w, ["add", "--changes"]);
  assert.ok(existsSync(join(made, "vendor/new.py")));
  // Its .git would lead back to theirs, so a switch in the copy would move the branch they're on.
  assert.ok(!existsSync(join(made, ".claude")) && !existsSync(join(made, "vendor/shop")));
});

test("a copy with the changes is made with a submodule moved on, however the user's diffs show one", () => {
  const w = world();
  const add = ["-c", "protocol.file.allow=always", "submodule", "--quiet", "add", join(w.top, "origin.git"), "lib"];
  w.git(add);
  w.commit("feat: Take in a library");
  const lib = join(w.repo, "lib");
  w.write("shop.py", "total = 5\n", lib);
  w.commit("fix: Change the library", lib);
  w.write("shop.py", "total = 6\n");
  const made = copy(w, ["add", "--changes"]);
  assert.equal(readFileSync(join(made, "shop.py"), "utf8"), "total = 6\n");
});
