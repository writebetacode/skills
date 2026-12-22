import assert from "node:assert/strict";
import { existsSync, lstatSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, type PrSpec, snapshot, world } from "./world.ts";

const gifts = (more: Partial<PrSpec> = {}) => cart({ id: "01-gifts", branch: "feat/gifts", ...more });
const start = (name: string, ...more: string[]) => ["start", name, "--check", "true", ...more];

test("starting a plan leaves the checkout you're in as it is, its uncommitted work too, and says so", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["switch", "-qc", "somewhere"]);
  w.write("shop.py", "total = 2\n");
  w.write("new.py", "");
  const { status, stdout, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  const main = realpathSync(w.repo);
  assert.ok(
    stdout.startsWith(`${main} stays as it was, on somewhere, its uncommitted work too: shop.py, new.py.\n`),
    stdout,
  );
  assert.ok(stdout.includes(`Work in ${w.tree("cart-extras")}, not here.`), stdout);
  assert.equal(w.git(["branch", "--show-current"]), "somewhere");
  // The folder hides itself from git, with nothing of the repo's changed.
  assert.equal(w.git(["status", "--porcelain"]), " M shop.py\n?? new.py");
  assert.equal(w.git(["status", "--porcelain"], w.tree("cart-extras")), "");
  assert.doesNotMatch(stdout, /carry it on/);
});

test("a plan whose branch is checked out already is built there, wherever that is", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  const own = join(w.top, "a tree");
  w.git(["worktree", "add", "-q", "-b", "feat/cart-extras", own]);
  const { status, stdout, stderr } = w.wbc(start("cart-extras"));
  assert.equal(status, 0, stderr);
  assert.ok(stdout.includes(`Work in ${realpathSync(own)}, not here.`), stdout);
  assert.equal(existsSync(w.tree("cart-extras")), false);
});

test("from a session's own clean worktree a plan is built there, not from one with work or another plan in it", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.plan({ name: "gift-cards", prs: [gifts()] });
  const own = join(w.top, "a tree");
  w.git(["worktree", "add", "-q", "-b", "session", own]);
  w.write("mine.py", "", own);
  assert.equal(w.wbc(start("cart-extras"), own).status, 0);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras")), "feat/cart-extras");
  assert.equal(w.git(["branch", "--show-current"], own), "session");
  w.sh(`rm "${own}/mine.py"`);
  assert.equal(w.wbc(start("gift-cards"), own).status, 0);
  assert.equal(w.git(["branch", "--show-current"], own), "feat/gifts");
  // Another plan's checkout is never taken over.
  w.plan({ name: "loyalty", prs: [cart({ id: "01-loyalty", branch: "feat/loyalty" })] });
  assert.equal(w.wbc(start("loyalty"), own).status, 0);
  assert.equal(w.git(["branch", "--show-current"], own), "feat/gifts");
  assert.equal(w.git(["branch", "--show-current"], w.tree("loyalty")), "feat/loyalty");
});

test("a plan's next PR goes on in the checkout it has", () => {
  const w = world();
  const prs = [cart({ state: "todo" }), cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras" })];
  const folder = w.plan({ name: "cart-extras", prs });
  w.wbc(start("cart-extras"));
  w.sh(`sed -i.bak 's/01-cart-extras: building/01-cart-extras: committed/' '${folder}/status.md'`);
  assert.equal(w.wbc(start("cart-extras")).status, 0);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras")), "feat/more");
  assert.equal(w.git(["worktree", "list"]).split("\n").length, 2);
});

test("two plans started at the same moment both start, and each task is committed and ticked on its own plan", () => {
  const w = world();
  const a = w.plan({ name: "cart-extras", prs: [cart()] });
  const b = w.plan({ name: "gift-cards", prs: [gifts()] });
  const run = (names: string[], each: (name: string) => string) =>
    w.sh(`${names.map((name) => `( ${each(name)} ) || echo "failed ${name}" &`).join("\n")}\nwait`);
  const names = ["cart-extras", "gift-cards"];
  const started = run(names, (name) => `"${w.bin}" start ${name} --check true >/dev/null`);
  assert.equal(started.stdout + started.stderr, "");
  for (const name of names) w.write(`${name}.py`, "x = 1\n", w.tree(name));
  const finished = run(
    names,
    (name) =>
      `cd "${w.tree(name)}" && "${w.bin}" done --plan ${name} --task 1 'feat: Build ${name}' --model m -- ${name}.py >/dev/null`,
  );
  assert.equal(finished.stdout + finished.stderr, "");
  assert.equal(
    w.git(["show", "--name-only", "--format=%s", "feat/cart-extras"]),
    "feat: Build cart-extras\n\ncart-extras.py",
  );
  assert.equal(w.git(["show", "--name-only", "--format=%s", "feat/gifts"]), "feat: Build gift-cards\n\ngift-cards.py");
  for (const path of [join(a, "tasks/01-cart-extras.md"), join(b, "tasks/01-gifts.md")]) {
    assert.match(w.read(path), /- \[x\] An order of 50/);
    assert.match(w.read(path), /- \[ \] The summary/);
  }
});

test("a request started inside a plan's checkout is sent to the main one", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.wbc(start("cart-extras"));
  const { status, stderr } = w.wbc(["start", "fix/x", "--criterion", "x", "--check", "true"], w.tree("cart-extras"));
  assert.equal(status, 1);
  assert.ok(stderr.includes(`cd '${realpathSync(w.repo)}'`), stderr);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras")), "feat/cart-extras");
});

test("a plan's checkout, there or removed, answers with its main one", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.wbc(start("cart-extras"));
  const tree = w.tree("cart-extras");
  const main = () => w.wbc(["repo", "main", tree]).stdout.trimEnd();
  assert.equal(main(), realpathSync(w.repo));
  w.git(["worktree", "remove", tree]);
  // Asked afresh, since an answer is kept for as long as wbc runs.
  assert.equal(w.sh(`"${w.bin}" repo main "${tree}"`).stdout.trimEnd(), realpathSync(w.repo));
});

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
  // The next PR's start knows how, and has no need to.
  w.sh(`sed -i.bak 's/01-cart-extras: building/01-cart-extras: committed/' '${folder}/status.md'`);
  assert.match(w.wbc(["next"]).stdout, /start '.*' --setup 'echo ran .*' --check 'test -f deps'$/m);
  assert.equal(w.wbc(["start", "cart-extras", "--check", "test -f deps"]).status, 0);
  assert.equal(w.read(join(w.top, "setups")), "ran\n");
  // Made again, it's set up again.
  w.git(["worktree", "remove", tree]);
  assert.equal(w.wbc(["start", "cart-extras", "--check", "test -f deps"]).status, 0);
  assert.equal(w.read(join(w.top, "setups")), "ran\nran\n");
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

test("finishing a task that isn't the one under way commits and ticks nothing, saying where the plan stands", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()] });
  w.wbc(start("cart-extras"));
  const tree = w.tree("cart-extras");
  w.write("shop.py", "total = 2\n", tree);
  const done = (cwd: string, ...more: string[]) =>
    w.wbc(["done", "--plan", folder, ...more, "feat: Ship it", "--model", "m", "--", "shop.py"], cwd);
  assert.equal(done(tree, "--task", "1").status, 0);
  w.write("shop.py", "total = 3\n", tree);
  const before = [w.git(["rev-parse", "HEAD"], tree), ...snapshot(folder)];
  const late = done(tree, "--task", "1");
  assert.equal(late.status, 1);
  assert.match(late.stderr, /^Nothing committed or ticked: task 1 .*\n\n.*cart-extras, PR 1 of 1, task 2 of 2/s);
  // From somewhere else it's sent to the right checkout.
  const lost = done(w.repo, "--task", "2");
  assert.equal(lost.status, 1);
  assert.ok(lost.stderr.includes(`Work in ${tree}, not here.`), lost.stderr);
  assert.deepEqual([w.git(["rev-parse", "HEAD"], tree), ...snapshot(folder)], before);
  assert.equal(done(tree, "--task", "2").status, 0);
});

test("a repo whose git folder is kept elsewhere is built in the same way", () => {
  const w = world();
  w.git(["init", "-q", `--separate-git-dir=${join(w.top, "gits")}`, "."]);
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.plan({ name: "gift-cards", prs: [gifts()] });
  w.git(["switch", "-qc", "feat/gifts"]);
  assert.equal(w.wbc(start("cart-extras")).status, 0);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras")), "feat/cart-extras");
  const { status, stdout, stderr } = w.wbc(start("gift-cards"), w.tree("cart-extras"));
  assert.equal(status, 0, stderr);
  assert.ok(stdout.includes(`Work in ${realpathSync(w.repo)}, not here.`), stdout);
});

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
