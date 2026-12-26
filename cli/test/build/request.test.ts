import assert from "node:assert/strict";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { lastLine, world } from "../world.ts";

test("a request with no plan, and no vault, gets the same steps", () => {
  const w = world({ vault: false });
  const args = [
    "start",
    "fix/142-null-total",
    "--criterion",
    "An empty cart totals 0",
    "--criterion",
    "It doesn't crash",
  ];
  const { status, stdout, stderr } = w.wbc([...args, "--check", "true"]);
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["branch", "--show-current"]), "fix/142-null-total");
  assert.match(stdout, /^null-total, PR 1 of 1, task 1 of 1, on fix\/142-null-total\n/);
  assert.match(stdout, /- \[ \] An empty cart totals 0\n- \[ \] It doesn't crash/);
  assert.equal(w.wbc(["next"]).stdout, stdout);
  assert.equal(w.git(["status", "--porcelain"]), "", "nothing of it is in the repo");
  assert.match(lastLine(stdout), /wbc' done --plan .* --task 1 '/);
});

test("a request whose check fails leaves no branch and no place", () => {
  const w = world();
  assert.equal(w.wbc(["start", "fix/total", "--criterion", "x", "--check", "false"]).status, 1);
  assert.equal(w.git(["branch", "--list", "fix/*"]), "");
  assert.match(w.wbc(["next"]).stderr, /no request was started/);
});

test("two clones keep their own places, and a start clears those whose branch is gone", () => {
  const w = world();
  const start = (name: string, cwd = w.repo) => w.wbc(["start", name, "--criterion", name, "--check", "true"], cwd);
  const clone = join(w.top, "other", "shop");
  w.git(["clone", "-q", join(w.top, "origin.git"), clone]);
  assert.equal(start("fix/one").status, 0);
  assert.equal(start("fix/one", clone).status, 0);
  const places = join(w.home, ".local/state/wbc");
  assert.equal(readdirSync(places).length, 2);
  w.git(["switch", "-q", "main"]);
  w.git(["branch", "-qD", "fix/one"]);
  assert.equal(start("fix/two").status, 0);
  const kept = readdirSync(places).map((checkout) => readdirSync(join(places, checkout)));
  assert.deepEqual(kept.flat().sort(), ["fix-one", "fix-two"]);
  assert.match(w.wbc(["next"], clone).stdout, /- \[ \] fix\/one/);
});

test("requests on branches named alike each keep a place", () => {
  const w = world();
  const names = ["feat/a/b", "feat/a-b", "feat/a-b-2"];
  for (const name of names) {
    w.git(["switch", "-q", "main"]);
    const { status, stderr } = w.wbc(["start", name, "--criterion", `It's ${name}`, "--check", "true"]);
    assert.equal(status, 0, stderr);
  }
  for (const name of names) {
    w.git(["switch", "-q", name]);
    assert.match(w.wbc(["next"]).stdout, new RegExp(`- \\[ \\] It's ${name}\n`));
  }
  const places = join(w.home, ".local/state/wbc");
  const [checkout = ""] = readdirSync(places);
  assert.deepEqual(readdirSync(join(places, checkout)).sort(), ["feat-a-b", "feat-a-b-2", "feat-a-b-2-2"]);
});

test("a start cut off halfway can be run again on the branch it left", () => {
  const w = world();
  w.git(["switch", "-qc", "fix/total", "origin/main"]);
  const { status, stdout, stderr } = w.wbc(["start", "fix/total", "--criterion", "It adds up", "--check", "true"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /- \[ \] It adds up/);
});

test("a follow-up starts on its branch once the request before it is reviewed, not while it's being built", () => {
  const w = world();
  const start = (criterion: string) => w.wbc(["start", "fix/total", "--criterion", criterion, "--check", "true"]);
  assert.equal(start("First").status, 0);
  assert.match(start("Second").stderr, /was started already/);
  w.write("shop.py", "total = 2\n");
  assert.equal(w.wbc(["done", "fix: Add it up", "--model", "m", "--no-test", "--", "shop.py"]).status, 0);
  assert.equal(w.wbc(["done", "--no-changes"]).status, 0);
  const { status, stdout, stderr } = start("Second");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /- \[ \] Second/);
  assert.match(stdout, /task 1 of 1/);
});

test("a refused start leaves no branch, though a checkout hook fails", () => {
  const w = world();
  writeFileSync(join(w.repo, ".git/hooks/post-checkout"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  const { stderr } = w.wbc(["start", "feat/x", "--criterion", "It ships", "--check", "false"]);
  assert.doesNotMatch(stderr, /git wouldn't go back/);
  assert.equal(w.git(["branch", "--list", "feat/x"]), "");
});

test("a request cut from trunk goes back into trunk", () => {
  const w = world({ origin: false });
  w.git(["branch", "-qm", "main", "trunk"]);
  w.git(["branch", "backup"]);
  w.wbc(["branch", "new", "feat/more"]);
  w.wbc(["start", "feat/more", "--criterion", "More", "--check", "true"]);
  assert.match(w.sh(`cat "$HOME"/.local/state/wbc/*/feat-more/tasks/*.md`).stdout, /^base: trunk$/m);
});
