import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, type PrSpec, world } from "../world.ts";

const _gifts = (more: Partial<PrSpec> = {}) => cart({ id: "01-gifts", branch: "feat/gifts", ...more });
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
  const tree = w.tree("cart-extras");
  w.git(["switch", "-q", "feat/part-1"]);
  w.write("shop.py", "total = 2\n");
  w.write("mine.txt", "x\n");
  const { status, stdout, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  assert.doesNotMatch(stdout, /carry it on/);
  assert.equal(w.git(["branch", "--show-current"]), "feat/part-1");
  assert.equal(w.git(["status", "--porcelain"]), " M shop.py\n?? mine.txt");
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/part-3");
});

test("a plan's PRs take turns in its checkout, one with uncommitted work in it left alone", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: stack("todo", "todo") });
  w.wbc(start("cart-extras"));
  setState(w, folder, "01-part", "committed");
  const tree = w.tree("cart-extras");
  w.write("shop.py", "total = 2\n", tree);
  const { status, stdout, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  assert.doesNotMatch(stdout, /carry it on/);
  assert.equal(w.git(["status", "--porcelain"], tree), " M shop.py");
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/part-1");
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras-feat-part-2")), "feat/part-2");
});

test("each PR of a plan is given its checkout when its turn to be opened or landed comes", () => {
  const w = world();
  w.write(".gitignore", ".env\ndeps\n");
  w.write(".worktreeinclude", ".env\n");
  w.commit("chore: Say what a worktree needs");
  w.git(["push", "-q", "origin", "main"]);
  w.write(".env", "KEY=1\n");
  const folder = w.plan({ name: "cart-extras", prs: stack("todo", "todo") });
  const tree = w.tree("cart-extras");
  const setup = ["--setup", `echo ran >> "${w.top}/setups"; echo x > deps`, "--check", "test -f deps"];
  for (const id of ["01-part", "02-part"]) {
    assert.equal(w.wbc(["start", "cart-extras", ...setup]).status, 0);
    setState(w, folder, id, "committed");
  }
  const checkout = (id: string) => w.wbc(["branch", "checkout", "cart-extras", id]);
  const { status, stdout, stderr } = checkout("01-part");
  assert.equal(status, 0, stderr);
  assert.equal(stdout, `${tree}\n`);
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/part-1");
  assert.equal(checkout("02-part").stdout, `${tree}\n`);
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/part-2");
  assert.equal(w.read(join(w.top, "setups")), "ran\n");
  // Gone with the first one merged, it's made again with all it needs.
  w.git(["worktree", "remove", "--force", tree]);
  setState(w, folder, "02-part", "open https:\\/\\/example.com\\/2");
  setState(w, folder, "01-part", "merged");
  const listed = w.wbc(["next", "cart-extras"]).stdout;
  assert.match(listed, /02-part: open.*checked out nowhere: `'.*' branch checkout '.*' 02-part` gives it one/);
  assert.equal(checkout("02-part").stdout, `${tree}\n`);
  assert.deepEqual([existsSync(join(tree, ".env")), existsSync(join(tree, "deps"))], [true, true]);
  assert.equal(w.read(join(w.top, "setups")), "ran\nran\n");
  assert.match(checkout("03-part").stderr, /no PR 03-part in cart-extras, only: 01-part, 02-part/);
});

test("a PR's branch that's only on origin is fetched for its checkout, and one that's nowhere is refused", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: stack("open https://example.com/1", "todo") });
  w.git(["push", "-q", "origin", "main:feat/part-1"]);
  const { status, stderr } = w.wbc(["branch", "checkout", "cart-extras", "01-part"]);
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras")), "feat/part-1");
  const none = w.wbc(["branch", "checkout", "cart-extras", "02-part"]);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no branch feat\/part-2 here or on origin/);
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

test("a task another session finishes while the checks run is neither committed nor ticked twice", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()] });
  // The other session finishes it from inside the check, once asked to.
  const check = `if [ -f "${w.top}/go" ]; then rm "${w.top}/go"; "${w.bin}" done --plan '${folder}' --task 1 'feat: First' --model m -- a.py; fi`;
  assert.equal(w.wbc(["start", "cart-extras", "--check", check]).status, 0);
  const tree = w.tree("cart-extras");
  for (const file of ["a.py", "b.py"]) w.write(file, "x = 1\n", tree);
  w.write("go", "", w.top);
  const late = w.wbc(["done", "--plan", folder, "--task", "1", "feat: Second", "--model", "m", "--", "b.py"], tree);
  assert.equal(late.status, 1, late.stdout);
  assert.match(late.stderr, /^Nothing committed or ticked: task 1 .*\n\n.*cart-extras, PR 1 of 1, task 2 of 2/s);
  assert.equal(w.git(["log", "--format=%s", "main..HEAD"], tree), "feat: First");
  assert.equal(w.git(["status", "--porcelain"], tree), "?? b.py");
});

test("a plan's checkout deleted by hand is made again", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: stack("todo", "todo") });
  assert.equal(w.wbc(start("cart-extras")).status, 0);
  const tree = w.tree("cart-extras");
  rmSync(tree, { recursive: true });
  const { status, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/part-1");
  setState(w, folder, "01-part", "committed");
  rmSync(tree, { recursive: true });
  const next = w.wbc(start("cart-extras"));
  assert.equal(next.status, 0, next.stderr);
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/part-2");
});
