import assert from "node:assert/strict";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { whileHeld } from "../held.ts";
import { lastLine, snapshot, world } from "../world.ts";
import { both, building, cart } from "./building.ts";

test("a passing task makes one commit of the files named, is ticked and gives the next step", () => {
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

test("a failing test's colours are left out, so a model can read what it said", () => {
  const w = building();
  const red = "printf '\\033[31mred\\033[0m line\\n'; exit 1";
  assert.match(w.done(both, undefined, "--test", red).stderr, /^red line$/m);
});

/** What ran is noted in the git folder, out of every commit's way. */
const noting = (what: string) => `echo ${what} >> .git/ran`;
const ranIn = (w: ReturnType<typeof building>) => w.sh("cat .git/ran 2>/dev/null").stdout.trim().split("\n").join(" ");

test("a task runs only the tests given with it, and none of the repo's checks", () => {
  const w = building({ checks: [noting("suite"), "exit 1"] });
  const { status, stdout, stderr } = w.done(both, undefined, "--test", noting("one"), "--test", noting("two"));
  assert.equal(status, 0, stderr);
  assert.match(stdout, /task 2 of 2/);
  assert.equal(ranIn(w), "one two");
});

test("a task has to name its tests, or say outright that it has nothing new to test", () => {
  const w = building({ checks: [noting("suite")] });
  const before = [w.head(), w.tasks()];
  const args = ["done", "feat: Ship big orders free", "--model", "Haiku", "--", ...both];
  const { status, stderr } = w.wbc(args);
  assert.equal(status, 1);
  assert.match(stderr, /^Nothing committed or ticked: .*--test '<command>'.*--no-test/s);
  assert.deepEqual([w.head(), w.tasks()], before);
  const said = w.done(both, undefined, "--no-test");
  assert.equal(said.status, 0, said.stderr);
  assert.match(said.stdout, /task 2 of 2/);
  assert.equal(ranIn(w), "");
});

test("a failing test commits and ticks nothing, keeps the task next, and shows the end of what it said", () => {
  const w = building();
  w.write("broken", "");
  const before = [w.head(), w.tasks(), w.git(["status", "--porcelain"])];
  const tests = ["seq 1 60; test ! -f broken", "echo second; exit 3", "true"].flatMap((each) => ["--test", each]);
  const { status, stdout, stderr } = w.done(both, undefined, ...tests);
  assert.equal(status, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /2 of 3 tests failed/);
  // Every one runs, so one try shows all that fail.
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
  assert.match(clean.wbc(["done", "--no-changes"]).stdout, /Stop here.*each finding left.*its `## Not checked` lines/s);
  assert.match(clean.status(), /01-cart-extras: committed/);
  assert.equal(clean.head(), before);
});

test("the repo's checks run once the review is over, whether or not it led to fixes, and a failing one keeps it open", () => {
  for (const isFixed of [true, false]) {
    const w = building({ tasks: ticked(), checks: [noting("suite"), "test ! -f broken"] });
    if (!isFixed) w.git(["stash", "-qu"]);
    w.write("broken", "");
    const finish = () => (isFixed ? w.done(both, "fix: Round it") : w.wbc(["done", "--no-changes"]));
    const before = w.head();
    const { status, stderr } = finish();
    assert.equal(status, 1);
    assert.match(stderr, /1 of 2 checks failed/);
    assert.match(stderr, /never `--no-changes`/);
    assert.match(stderr, /copy add/);
    assert.match(w.status(), /01-cart-extras: building/);
    assert.equal(w.head(), before);
    w.sh("rm broken .git/ran");
    const { status: then, stdout, stderr: why } = finish();
    assert.equal(then, 0, why);
    assert.match(
      stdout,
      /Stop here.*the full checks, which `wbc` already ran, all passing: `.*suite.*`, `test ! -f broken`;/s,
    );
    assert.equal(ranIn(w), "suite");
  }
  const none = building({ tasks: ticked(), checks: ["none"] });
  none.git(["stash", "-qu"]);
  assert.doesNotMatch(none.wbc(["done", "--no-changes"]).stdout, /full checks/);
});

test("past the last task every check runs, so a test named there is refused", () => {
  const w = building({ tasks: ticked() });
  const { status, stderr } = w.done(both, "fix: Round it", "--test", "true");
  assert.equal(status, 1);
  assert.match(stderr, /^Nothing committed or ticked: .*every check.*no --test/s);
  assert.match(w.status(), /building/);
});

test("a change asked for at the stop is refused while a check fails", () => {
  const w = building({ tasks: ticked(), state: "committed" });
  w.write("broken", "");
  const before = w.head();
  assert.match(w.done(both, "fix: Say it their way").stderr, /1 of 1 checks failed/);
  assert.equal(w.head(), before);
});

test("a review can't be closed over work left uncommitted in a plan's own checkout, and says so elsewhere", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart({ tasks: ticked() })] });
  const tree = w.tree("cart-extras");
  w.git(["worktree", "add", "-q", "-b", "feat/cart-extras", tree]);
  w.write("shop.py", "total = 2\n", tree);
  const close = ["done", "--plan", "cart-extras", "--no-changes"];
  const { status, stderr } = w.wbc(close, tree);
  assert.equal(status, 1);
  assert.match(stderr, /^Nothing committed or ticked: shop\.py/);
  w.git(["checkout", "-q", "."], tree);
  assert.equal(w.wbc(close, tree).status, 0);

  const theirs = building({ tasks: ticked() });
  assert.match(theirs.wbc(["done", "--no-changes"]).stdout, /^Still uncommitted: shop\.py, tests\/test shipping\.py\n/);
});

test("a review another session closes while the checks run isn't closed twice", () => {
  const w = building({ tasks: ticked() });
  const check = `if [ -f '${w.top}/go' ]; then rm '${w.top}/go'; '${w.bin}' done --no-changes; fi`;
  w.sh(`sed -i.bak "s|^check: .*|check: ${check.replaceAll("'", "'\\''")}|" '${w.folder}/tasks/01-cart-extras.md'`);
  w.write("go", "", w.top);
  const late = w.wbc(["done", "--no-changes"]);
  assert.equal(late.status, 1, late.stdout);
  assert.match(late.stderr, /^Nothing committed or ticked: the review .*\n\n.*Stop here/s);
});

test("a task's step has only a fix's or change's tests seen to fail, in one go, and leaves the rest to the end", () => {
  const w = building();
  const { stdout } = w.wbc(["next"]);
  assert.match(lastLine(stdout), / --test '<command>' /);
  assert.match(stdout, /`no new test` → `--no-test`/);
  assert.match(stdout, /full suite.*wait for the PR's end/);
  // A round for each criterion cost more and proved no more.
  assert.match(
    stdout,
    /^1\. A test for each unticked criterion, then .*fixes or changes.*run once in a command of their own.*fail.*something new: test and code together/m,
  );
});

test("the task after leaves out what every task shares, and asked where things stand gives it in full", () => {
  const shared = [/^Read whole/m, /^1\. A test for each unticked/m, /^`--test`: the narrowest/m, /^Type: feat/m];
  const w = building();
  const { stdout } = w.done(both, undefined, "--test", "true");
  const [, after = ""] = stdout.split(/^(?=.*task 2 of 2)/m);
  for (const rule of shared) assert.doesNotMatch(after, rule);
  assert.match(after, /- \[ \] The summary/);
  assert.match(
    after,
    /As the last task.*seen to fail.* only where.*fixes or changes.*its diff cut.*in full: `.+ next .+`\.$/m,
  );
  assert.match(lastLine(after), / done .*--task 2 .*--test '<command>' /);
  const { stdout: full } = w.wbc(["next"]);
  for (const rule of shared) assert.match(full, rule);
  assert.equal(lastLine(full), lastLine(after));
  // One refused may be anyone's, and long after the step it's for.
  const refused = w.done(both, undefined, "--test", "true", "--task", "1").stderr;
  for (const rule of shared) assert.match(refused, rule);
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
  const { status, stdout, stderr } = w.wbc([
    "done",
    "fix: Total it",
    "--model",
    "Haiku",
    "--test",
    "true",
    "--",
    "shop.py",
  ]);
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["log", "-1", "--format=%s"]), "fix(#12): Total it");
  assert.match(stdout, /every task done/);
  assert.match(w.wbc(["done", "--no-changes"]).stdout, /say go to open the PR/);
});

test("a refusal changes nothing in the plan or the repo's files", () => {
  const w = building();
  w.write("broken", "");
  const before = [...snapshot(w.folder), ...snapshot(join(w.repo, "tests"))];
  assert.match(w.done(both, undefined, "--test", "test ! -f broken").stderr, /1 of 1 tests failed/);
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

test("two tasks with a criterion in the same words are each ticked when their own is done", () => {
  const same: [string, boolean][] = [["suite passes (no behaviour change: no new test)", false]];
  const w = building({
    tasks: [
      { title: "One", criteria: same },
      { title: "Two", criteria: same },
    ],
  });
  const { status, stdout, stderr } = w.done(["shop.py"], "refactor: One", "--no-test");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /task 2 of 2/);
  assert.deepEqual(w.tasks().match(/^- \[.\]/gm), ["- [x]", "- [ ]"]);
});

test("a file whose folder is gone is named by a path through a link like any other", () => {
  const w = world();
  w.write("lib/a.py", "a = 1\n");
  w.commit("feat: Add a library");
  w.plan({ name: "cart-extras", prs: [cart({ state: "building", checks: ["true"] })] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.git(["rm", "-q", "lib/a.py"]);
  symlinkSync(w.repo, join(w.top, "linked"));
  const gone = join(w.top, "linked/lib/a.py");
  const said = w.wbc(["done", "refactor: Drop the library", "--model", "Opus", "--no-test", "--", gone]);
  assert.equal(said.status, 0, said.stderr);
  assert.equal(w.git(["show", "--format=", "--name-only", "HEAD"]), "lib/a.py");
});

const isTasks = (path: string) => path.endsWith("tasks/01-cart-extras.md");

test("a task is ticked though a synced folder holds the plan's file for a moment", () => {
  const w = building();
  const { status, stderr } = whileHeld(
    (path) => path.endsWith("cart-extras/status.md"),
    3,
    () => w.done(both),
  );
  assert.equal(status, 0, stderr);
  assert.match(w.tasks(), /- \[x\] An order of 50/);
});

test("a commit that can't be recorded says it's in, and the same command again records it, committing nothing twice", () => {
  const w = building();
  const before = w.head();
  const first = whileHeld(
    (path) => isTasks(path) && w.head() !== before,
    1000,
    () => w.done(both, "feat: Ship big orders free", "--task", "1"),
  );
  assert.equal(first.status, 1);
  assert.match(
    first.stderr,
    /^Committed [0-9a-f]+: feat: Ship big orders free, and not recorded in the plan yet: EPERM: .*01-cart-extras\.md'\. The same/,
  );
  assert.match(w.tasks(), /- \[ \] An order of 50/);
  const commit = w.head();
  const again = w.done(both, "feat: Ship big orders free", "--task", "1");
  assert.equal(again.status, 0, again.stderr);
  assert.equal(w.head(), commit);
  assert.match(w.tasks(), /- \[x\] An order of 50/);
  assert.match(again.stdout, /task 2 of 2/);
});

test("only the last commit's own message and files, unchanged since, stand for a task that's committed already", () => {
  const w = building();
  const before = w.head();
  whileHeld(
    (path) => isTasks(path) && w.head() !== before,
    1000,
    () => w.done(both, "feat: Ship big orders free", "--task", "1"),
  );
  const commit = w.head();
  const other = w.done(both, "feat: Ship every order free");
  assert.equal(other.status, 1);
  assert.match(other.stderr, /no change there to commit/);
  w.write("shop.py", "total = 3\n");
  assert.equal(w.done(["shop.py"]).status, 0);
  assert.equal(w.git(["rev-parse", "HEAD^"]), commit);
});

test("whichever of the plan's files couldn't be written, the same command again records the rest", () => {
  const w = building();
  const before = w.head();
  const again = () => w.done(both, "feat: Ship big orders free", "--task", "1");
  const isTicket = (path: string) => path.endsWith("tickets/01-cart-extras.md");
  const first = whileHeld((path) => isTicket(path) && w.head() !== before, 1000, again);
  assert.match(first.stderr, /not recorded in the plan yet/);
  const { status, stderr } = again();
  assert.equal(status, 0, stderr);
  assert.match(w.read(join(w.folder, "tickets/01-cart-extras.md")), /- \[x\] An order of 50/);
  assert.match(w.tasks(), /- \[x\] An order of 50/);
});

test("a command that names no task, run twice, never ticks the next one", () => {
  const w = building();
  assert.equal(w.done(both).status, 0);
  assert.equal(w.done(both).status, 1);
  assert.match(w.tasks(), /- \[ \] The summary of an empty order/);
});

test("a command that names no task and can't be recorded is told to name it", () => {
  const w = building();
  const before = w.head();
  const isTasks = (path: string) => path.endsWith("tasks/01-cart-extras.md");
  const { stderr } = whileHeld(
    (path) => isTasks(path) && w.head() !== before,
    1000,
    () => w.done(both),
  );
  assert.match(stderr, /The same command again, with `--task 1`, records it/);
  assert.equal(w.done(both, "feat: Ship big orders free", "--task", "1").status, 0);
});
