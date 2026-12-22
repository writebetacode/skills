import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { both, building, cart } from "./building.ts";
import { snapshot, world } from "./world.ts";

test("passing checks make one commit of the files named, tick the task and give the next step", () => {
  const w = building();
  w.write("notes.txt", "mine\n");
  const before = w.head();
  const { status, stdout, stderr } = w.done(both, undefined, "--effort", "high");
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["rev-parse", "HEAD^"]), before);
  assert.deepEqual(w.files(), both);
  assert.equal(
    w.git(["log", "-1", "--format=%B"]).trimEnd(),
    `feat: Ship big orders free\n\n- Shipping put people off\n\nCo-Authored-By: Claude Haiku 5.5 (high effort, ${w.today})`,
  );
  assert.match(w.tasks(), /- \[x\] An order of 50.*\n- \[x\] An express order.*\n[\s\S]*- \[ \] The summary/);
  const ticket = w.read(join(w.folder, "tickets/01-cart-extras.md"));
  assert.match(ticket, /- \[x\] An order of 50.*\n- \[x\] An express order.*\n- \[ \] The summary/);
  assert.match(stdout, /Committed [0-9a-f]{7,}: feat: Ship big orders free/);
  assert.match(stdout, /Still uncommitted: notes\.txt/);
  assert.match(stdout, /task 2 of 2, on feat\/cart-extras/);
});

test("a failing check's colours are left out, so a model can read what it said", () => {
  const w = building({ checks: ["printf '\\033[31mred\\033[0m line\\n'; exit 1"] });
  assert.match(w.done(both).stderr, /^red line$/m);
});

test("the plan's own specs go in with the first commit, and its copies match what shipped", () => {
  const w = building({}, { cart: "# Cart\n" });
  w.write("docs/specs/cart.md", "# Cart, linted\n");
  assert.equal(w.done(["shop.py"]).status, 0);
  assert.deepEqual(w.files(), ["docs/specs/cart.md", "shop.py"]);
  assert.equal(w.read(join(w.folder, "specs/cart.md")), "# Cart, linted\n");
});

test("a failing check commits and ticks nothing, keeps the task next, and shows the end of what it said", () => {
  const w = building({ checks: ["seq 1 60; test ! -f broken", "echo second; exit 3", "true"] });
  w.write("broken", "");
  const before = [w.head(), w.tasks(), w.git(["status", "--porcelain"])];
  const { status, stdout, stderr } = w.done(both);
  assert.equal(status, 1);
  assert.equal(stdout, "");
  // Every check runs, so one try shows all that fail.
  assert.match(stderr, /seq 1 60[\s\S]*\n60\n/);
  assert.doesNotMatch(stderr, /^20$/m);
  assert.match(stderr, /echo second; exit 3[\s\S]*exit 3[\s\S]*second/);
  const whole = /(\/\S.*\.log)/.exec(stderr)?.[1];
  assert.match(w.read(whole ?? ""), /^1\n2\n/);
  assert.deepEqual([w.head(), w.tasks(), w.git(["status", "--porcelain"])], before);
  assert.match(w.wbc(["next"]).stdout, /task 1 of 2/);
});

const ticked = () =>
  cart().tasks.map((t) => ({ ...t, criteria: t.criteria.map(([text]): [string, boolean] => [text, true]) }));

test("at the review its fixes are committed, or none were needed, and either way the stop comes next", () => {
  const fixed = building({ tasks: ticked() });
  const { status, stdout, stderr } = fixed.done(both, "fix: Round shipping to the cent");
  assert.equal(status, 0, stderr);
  assert.match(fixed.status(), /01-cart-extras: committed/);
  assert.match(stdout, /reviewed.*Stop here/s);

  const clean = building({ tasks: ticked() });
  const before = clean.head();
  assert.match(clean.wbc(["done", "--no-changes"]).stdout, /Stop here/);
  assert.match(clean.status(), /01-cart-extras: committed/);
  assert.equal(clean.head(), before);
});

test("--no-changes can't skip a task", () => {
  const w = building();
  const { status, stderr } = w.wbc(["done", "--no-changes"]);
  assert.equal(status, 1);
  assert.match(stderr, /task 1 .*isn't done/);
  assert.match(w.status(), /building/);
});

test("a change asked for at the stop is committed, and the stop stays next", () => {
  const w = building({ tasks: ticked(), state: "committed" });
  const { status, stdout } = w.done(both, "fix: Say it the way they asked");
  assert.equal(status, 0);
  assert.equal(w.git(["log", "-1", "--format=%s"]), "fix: Say it the way they asked");
  assert.match(w.status(), /committed/);
  assert.match(stdout, /Stop here/);
});

test("it refuses with nothing being built here, or no checks kept yet", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart({ state: "todo" })] });
  w.write("shop.py", "total = 2\n");
  const args = ["done", "feat: Ship", "--model", "Haiku", "--", "shop.py"];
  assert.match(w.wbc(args).stderr, /nothing is being built on main/);
  const none = building({ checks: [] });
  assert.match(none.done(both).stderr, /wbc' start /);
  assert.equal(none.git(["log", "--oneline"]).split("\n").length, 1);
});

test("a request with no plan is committed and ticked the same way", () => {
  const w = world({ vault: false });
  const start = ["start", "fix/12-total", "--criterion", "It totals", "--check", "true"];
  assert.equal(w.wbc(start).status, 0);
  w.write("shop.py", "total = 2\n");
  const { status, stdout, stderr } = w.wbc(["done", "fix: Total it", "--model", "Haiku", "--", "shop.py"]);
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["log", "-1", "--format=%s"]), "fix(#12): Total it");
  assert.match(stdout, /every task done/);
  assert.match(w.wbc(["done", "--no-changes"]).stdout, /say go to open the PR/);
});

test("a refusal changes nothing in the plan or the repo's files", () => {
  const w = building();
  w.write("broken", "");
  const before = [...snapshot(w.folder), ...snapshot(join(w.repo, "tests"))];
  assert.match(w.done(both).stderr, /1 of 1 checks failed/);
  assert.deepEqual([...snapshot(w.folder), ...snapshot(join(w.repo, "tests"))], before);
});

test("a change asked for at the stop of a PR whose checks were never kept says how to give them", () => {
  const b = building({ state: "committed", checks: [], tasks: ticked() });
  const before = b.head();
  const { status, stderr } = b.done(both);
  assert.equal(status, 1);
  assert.equal(b.head(), before);
  assert.match(stderr, /check: <command>/);
  assert.ok(stderr.includes(join(b.folder, "tasks/01-cart-extras.md")), stderr);
});

test("in a repo with no checks a task is still committed and ticked", () => {
  const b = building({ checks: ["none"] });
  const { status, stdout, stderr } = b.done(both);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /task 2 of 2/);
});
