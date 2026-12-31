import assert from "node:assert/strict";
import { existsSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, world } from "../world.ts";

const start = (name: string, ...more: string[]) => ["start", name, "--check", "true", ...more];

/** A plan of stacked PRs, each with what it's at. */
const stack = (...states: string[]) =>
  states.map((state, i) =>
    cart({
      id: `0${i + 1}-part`,
      branch: `feat/part-${i + 1}`,
      base: i ? `feat/part-${i}` : "main",
      state,
    }),
  );
const setState = (w: ReturnType<typeof world>, folder: string, id: string, state: string) =>
  w.sh(`sed -i.bak 's/^- ${id}: .*/- ${id}: ${state}/' '${folder}/status.md'`);

test("a plan's next PR never takes the main checkout, though one of its branches is out there", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: stack("todo", "todo", "todo") });
  for (const id of ["01-part", "02-part"]) {
    assert.equal(w.wbc(start("cart-extras")).status, 0);
    setState(w, folder, id, "committed");
  }
  w.git(["worktree", "remove", w.tree("cart-extras", "01-part")]);
  w.git(["switch", "-q", "feat/part-1"]);
  w.write("shop.py", "total = 2\n");
  w.write("mine.txt", "x\n");
  const { status, stdout, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  assert.doesNotMatch(stdout, /carry it on/);
  assert.equal(w.git(["branch", "--show-current"]), "feat/part-1");
  assert.equal(w.git(["status", "--porcelain"]), " M shop.py\n?? mine.txt");
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras", "03-part")), "feat/part-3");
});

test("two PRs of one plan are built at once, each task committed on its own branch and from its own files", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: stack("todo", "todo") });
  assert.equal(w.wbc(start("cart-extras")).status, 0);
  setState(w, folder, "01-part", "committed");
  assert.equal(w.wbc(start("cart-extras")).status, 0);
  setState(w, folder, "01-part", "building");
  const ids = ["01-part", "02-part"];
  const trees = ids.map((id) => w.tree("cart-extras", id));
  for (const [i, tree] of trees.entries()) w.write(`part-${i + 1}.py`, "x = 1\n", tree);
  const done = (i: number) =>
    `cd "${trees[i]}" && "${w.bin}" done --plan '${folder}' --task 1 'feat: Build it' --model m --no-test -- part-${i + 1}.py >/dev/null`;
  const { stdout, stderr } = w.sh(`${ids.map((_, i) => `( ${done(i)} ) || echo failed ${i} &`).join("\n")}\nwait`);
  assert.equal(stdout + stderr, "");
  for (const [i, tree] of trees.entries()) {
    assert.equal(w.git(["branch", "--show-current"], tree), `feat/part-${i + 1}`);
    assert.equal(w.git(["show", "--name-only", "--format=", "HEAD"], tree), `part-${i + 1}.py`);
    assert.equal(w.git(["status", "--porcelain"], tree), "");
    assert.match(w.read(join(folder, `tasks/${ids[i]}.md`)), /- \[x\] An order of 50/);
  }
});

test("a worktree of your own is never switched while a PR of the same plan is being built there", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: stack("todo", "todo") });
  const own = join(w.top, "a tree");
  w.git(["worktree", "add", "-q", "-b", "session", own]);
  assert.equal(w.wbc(start("cart-extras"), own).status, 0);
  assert.equal(w.git(["branch", "--show-current"], own), "feat/part-1");
  w.git(["branch", "feat/part-2", "feat/part-1"]);
  // Clean, as it is between two tasks.
  const { stdout, stderr } = w.wbc(["branch", "checkout", "cart-extras", "02-part"], own);
  assert.equal(stdout, `${w.tree("cart-extras", "02-part")}\n`, stderr);
  assert.equal(w.git(["branch", "--show-current"], own), "feat/part-1");
});

test("each PR of a plan is opened or landed from the checkout it was built in, made again when that's gone", () => {
  const w = world();
  w.write(".gitignore", ".env\ndeps\n");
  w.write(".worktreeinclude", ".env\n");
  w.commit("chore: Say what a worktree needs");
  w.git(["push", "-q", "origin", "main"]);
  w.write(".env", "KEY=1\n");
  const folder = w.plan({ name: "cart-extras", prs: stack("todo", "todo") });
  const setup = ["--setup", `echo ran >> "${w.top}/setups"; echo x > deps`, "--check", "test -f deps"];
  for (const id of ["01-part", "02-part"]) {
    assert.equal(w.wbc(["start", "cart-extras", ...setup]).status, 0);
    setState(w, folder, id, "committed");
  }
  const checkout = (id: string) => w.wbc(["branch", "checkout", "cart-extras", id]);
  const [first, second] = ["01-part", "02-part"].map((id) => w.tree("cart-extras", id)) as [string, string];
  const { status, stdout, stderr } = checkout("01-part");
  assert.equal(status, 0, stderr);
  assert.equal(stdout, `${first}\n`);
  assert.equal(checkout("02-part").stdout, `${second}\n`);
  assert.deepEqual(
    [first, second].map((tree) => w.git(["branch", "--show-current"], tree)),
    ["feat/part-1", "feat/part-2"],
  );
  assert.equal(w.read(join(w.top, "setups")), "ran\nran\n");
  w.git(["worktree", "remove", "--force", second]);
  setState(w, folder, "02-part", "open https:\\/\\/example.com\\/2");
  setState(w, folder, "01-part", "merged");
  const listed = w.wbc(["next", "cart-extras"]).stdout;
  assert.match(listed, /02-part: open.*checked out nowhere: `'.*' branch checkout '.*' 02-part` gives it one/);
  assert.equal(checkout("02-part").stdout, `${second}\n`);
  assert.deepEqual([existsSync(join(second, ".env")), existsSync(join(second, "deps"))], [true, true]);
  assert.equal(w.read(join(w.top, "setups")), "ran\nran\nran\n");
  assert.match(checkout("03-part").stderr, /no PR 03-part in cart-extras, only: 01-part, 02-part/);
});

for (const name of ["cart-extras", "cart-extras-01-part"])
  test(`a plan under way in a checkout by an older name, ${name}, carries on there till it's merged`, () => {
    const w = world();
    w.plan({ name: "cart-extras", prs: stack("building", "todo") });
    const old = join(realpathSync(w.repo), ".worktrees", name);
    w.git(["worktree", "add", "-q", "-b", "feat/part-1", old]);
    const { status, stdout, stderr } = w.wbc(start("cart-extras"));
    assert.equal(status, 0, stderr);
    assert.ok(stdout.includes(`Work in ${old}, not here.`), stdout);
    assert.equal(existsSync(w.tree("cart-extras", "01-part")), false);
    w.write("part.py", "", old);
    w.commit("feat: Part 1", old);
    w.git(["push", "-q", "origin", "feat/part-1:main"]);
    const pruned = w.wbc(["branch", "prune", "feat/part-1"]);
    assert.equal(pruned.stdout, `deleted feat/part-1 and its checkout ${old}\n`, pruned.stderr);
  });

test("a PR's branch that's only on origin is fetched for its checkout, and one that's nowhere is refused", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: stack("open https://example.com/1", "todo") });
  w.git(["push", "-q", "origin", "main:feat/part-1"]);
  const { status, stderr } = w.wbc(["branch", "checkout", "cart-extras", "01-part"]);
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras", "01-part")), "feat/part-1");
  const none = w.wbc(["branch", "checkout", "cart-extras", "02-part"]);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no branch feat\/part-2 here or on origin/);
});

test("a PR's branch that's only on origin is checked out as it is there, not at a tag of its name", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: stack("open https://example.com/1", "todo") });
  w.git(["switch", "-q", "--detach"]);
  w.write("part.py", "");
  w.commit("feat: Part 1");
  w.git(["push", "-q", "origin", "HEAD:refs/heads/feat/part-1", "main:refs/tags/feat/part-1"]);
  const { status, stderr } = w.wbc(["branch", "checkout", "cart-extras", "01-part"]);
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(w.tree("cart-extras", "01-part"), "part.py")));
});

test("a branch there before its plan started is given a checkout by the command the refusal names, then started", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  const setup = [
    "start",
    "cart-extras",
    "--setup",
    `echo ran >> "${w.top}/setups"; echo x > deps`,
    "--check",
    "test -f deps",
  ];
  assert.equal(w.wbc([...setup.slice(0, -1), "false"]).status, 1);
  const tree = w.tree("cart-extras");
  w.git(["worktree", "remove", "--force", tree]);
  const refused = w.wbc(setup);
  assert.equal(refused.status, 1);
  const [, command = ""] = /Meant for this work → `(.*)`, same command again/.exec(refused.stderr) ?? [];
  assert.match(command, / branch checkout /);
  const made = w.sh(command);
  assert.equal(made.status, 0, made.stderr);
  const { status, stderr } = w.wbc(setup);
  assert.equal(status, 0, stderr);
  assert.equal(w.read(join(w.top, "setups")), "ran\nran\n");
});

test("a task another session finishes while its tests run is neither committed nor ticked twice", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()] });
  // The other session finishes it from inside the test.
  const test = `"${w.bin}" done --plan '${folder}' --task 1 'feat: First' --model m --no-test -- a.py`;
  assert.equal(w.wbc(["start", "cart-extras", "--check", "true"]).status, 0);
  const tree = w.tree("cart-extras");
  for (const file of ["a.py", "b.py"]) w.write(file, "x = 1\n", tree);
  const args = ["done", "--plan", folder, "--task", "1", "feat: Second", "--model", "m", "--test", test, "--", "b.py"];
  const late = w.wbc(args, tree);
  assert.equal(late.status, 1, late.stdout);
  assert.match(late.stderr, /^Nothing committed or ticked: task 1 .*\n\n.*cart-extras, PR 1 of 1, task 2 of 2/s);
  assert.equal(w.git(["log", "--format=%s", "main..HEAD"], tree), "feat: First");
  assert.equal(w.git(["status", "--porcelain"], tree), "?? b.py");
});

test("a plan's checkout deleted by hand is made again", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: stack("todo", "todo") });
  assert.equal(w.wbc(start("cart-extras")).status, 0);
  const tree = w.tree("cart-extras", "01-part");
  rmSync(tree, { recursive: true });
  const { status, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/part-1");
  setState(w, folder, "01-part", "committed");
  rmSync(tree, { recursive: true });
  const next = w.wbc(start("cart-extras"));
  assert.equal(next.status, 0, next.stderr);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras", "02-part")), "feat/part-2");
});

test("a PR's checkout stopped halfway through a rebase is still its checkout", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart({ checks: ["true"] })] });
  assert.equal(w.wbc(start("cart-extras")).status, 0);
  const tree = w.tree("cart-extras");
  w.write("shop.py", "total = 2\n", tree);
  w.commit("feat: Two", tree);
  w.write("shop.py", "total = 3\n");
  w.commit("feat: Three");
  assert.notEqual(w.sh("git rebase main", tree).status, 0);
  const { status, stdout, stderr } = w.wbc(["branch", "checkout", "cart-extras", "01-cart-extras"]);
  assert.equal(status, 0, stderr);
  assert.equal(stdout.trim(), tree);
  assert.ok(!w.wbc(["next", "cart-extras"]).stdout.includes("not checked out"));
});

test("only the ignored files a repo asks for are copied, never another session's checkout inside a folder of them", () => {
  const w = world();
  w.write(".gitignore", ".claude/\n");
  w.write(".worktreeinclude", ".claude/\n");
  w.commit("chore: Ignore it");
  w.git(["push", "-q", "origin", "main"]);
  w.write(".claude/settings.local.json", "{}\n");
  w.git(["worktree", "add", "-q", "-b", "session", ".claude/worktrees/session"]);
  w.plan({ name: "cart-extras", prs: [cart()] });
  const { status, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  const own = join(w.tree("cart-extras"), ".claude");
  assert.deepEqual([existsSync(join(own, "settings.local.json")), existsSync(join(own, "worktrees"))], [true, false]);
});
