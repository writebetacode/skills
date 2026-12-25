import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, lastLine, type PrSpec, world } from "../world.ts";
import { CART, credit, elsewhere, start } from "./specs.ts";

const spec = "docs/specs/cart.md";
const second = (more: Partial<PrSpec> = {}) =>
  cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras", needs: "none", ...more });

/** A plan whose specs were approved, then two of its PRs begun, each in its own checkout. */
function twoBuilding(prs = [cart({ needs: "none" }), second()], old?: string) {
  const w = world();
  if (old) {
    w.write(spec, old);
    w.commit("docs: Specify the cart");
    w.git(["push", "-q", "origin", "main"]);
  }
  const folder = w.plan({ name: "cart-extras", spec: "draft", prs });
  let minute = 0;
  const wbc = (args: string[], cwd = w.repo) => {
    const ran = w.wbc(args, cwd);
    assert.equal(ran.status, 0, ran.stderr);
    return ran.stdout;
  };
  /** Opens the plan, writes its spec where it says and approves it, a minute after the last time. */
  const revise = (edit: (text: string) => string): string => {
    const opened = wbc(["plan", "open", "cart-extras"]);
    const top = /^shop: (.*), on /.exec(opened)?.[1] ?? "";
    w.write(spec, edit(existsSync(join(top, spec)) ? w.read(join(top, spec)) : ""), top);
    w.env.GIT_AUTHOR_DATE = `2026-11-03T10:${10 + minute++}:00Z`;
    wbc(["plan", "approve", "cart-extras", ...credit, "--", spec], top);
    delete w.env.GIT_AUTHOR_DATE;
    delete process.env.GIT_AUTHOR_DATE;
    return top;
  };
  const again = (edit: (text: string) => string) => {
    wbc(["plan", "approve", "--undo", "cart-extras"]);
    return revise(edit);
  };
  const state = (id: string, to: string) => w.sh(`sed -i.bak 's/- ${id}: .*/- ${id}: ${to}/' '${folder}/status.md'`);
  const [one, two] = prs.map(({ id }) => w.tree("cart-extras", id)) as [string, string];
  revise(() => CART);
  const begin = (tool?: string) => {
    w.goInto(tool === "agy" ? "agy" : "claude");
    wbc(start());
    w.goInto("claude");
  };
  begin(prs[0]?.cli);
  state("01-cart-extras", "committed");
  begin(prs[1]?.cli);
  state("01-cart-extras", "building");
  const specIn = (top: string) => w.git(["show", `HEAD:${spec}`], top);
  /** Does it as a PR's own session would, the other PR out of its way, since both are being built here. */
  const as = <T>(id: string, run: () => T): T => {
    const other = id === "02-more" ? "01-cart-extras" : "02-more";
    const [, was = ""] = new RegExp(`^- ${other}: (.*)$`, "m").exec(w.read(join(folder, "status.md"))) ?? [];
    state(other, "merged");
    const ran = run();
    state(other, was);
    return ran;
  };
  const next = (id: string) => as(id, () => w.wbc(["next", "cart-extras"]));
  /** Runs what that says to. */
  const go = (id: string) => as(id, () => w.sh(lastLine(w.wbc(["next", "cart-extras"]).stdout)));
  return { ...w, folder, revise: again, state, one, two, specIn, next, go };
}
type Shared = ReturnType<typeof twoBuilding>;
/** Squash-merges a PR's branch into main on origin, as its host would, and marks it. */
function squash(w: Shared, id: string, branch: string) {
  w.git(["switch", "-q", "main"]);
  w.git(["pull", "-q", "--ff-only", "origin", "main"]);
  w.git(["merge", "-q", "--squash", branch]);
  w.commit(`feat: Merge ${id}`);
  w.git(["push", "-q", "origin", "main"]);
  w.state(id, "merged");
}
/** Takes a PR back to not started, its branch and checkout gone. */
function unbegun(w: Shared, id: string, branch: string) {
  w.git(["worktree", "remove", w.tree("cart-extras", id)]);
  w.git(["branch", "-qD", branch]);
  w.state(id, "todo");
}
const plus = (line: string) => (text: string) => `${text}\n${line}\n`;

test("a plan changed while two PRs are built has each take the new specs in before its next task, leftover work kept", () => {
  const w = twoBuilding();
  for (const tree of [w.one, w.two]) w.write("half.py", "x = 1\n", tree);
  assert.equal(w.revise(plus("Shipped.")), w.one);
  assert.equal(w.specIn(w.one), `${CART}\nShipped.`);
  assert.match(w.next("01-cart-extras").stdout, /task 1 of 2/);
  const step = w.next("02-more");
  assert.match(step.stdout, /PR 2 of 2, .*specs .*to take in/);
  assert.doesNotMatch(step.stdout, /task 1 of 2/);
  const { status, stdout, stderr } = w.go("02-more");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /PR 2 of 2, task 1 of 2/);
  assert.equal(w.specIn(w.two), `${CART}\nShipped.`);
  assert.equal(w.read(join(w.two, "half.py")), "x = 1\n");
  assert.equal(w.git(["log", "--format=%s", "main..HEAD"], w.two), "docs: Specify cart\ndocs: Specify cart");
});

test("specs changed while a PR waits for its review are taken in before it, though the one that has them is done", () => {
  const done = cart().tasks.map((t) => ({
    ...t,
    criteria: t.criteria.map(([text]): [string, boolean] => [text, true]),
  }));
  const w = twoBuilding([cart({ needs: "none" }), second({ tasks: done })]);
  w.revise(plus("Shipped."));
  w.state("01-cart-extras", "committed");
  const closed = w.wbc(["done", "--plan", "cart-extras", "--no-changes"], w.two);
  assert.equal(closed.status, 1, closed.stdout);
  assert.match(closed.stderr, /specs .*to take in/);
  const step = w.wbc(["next", "cart-extras"]);
  assert.match(step.stdout, /PR 2 of 2, .*specs .*to take in/);
  const { status, stdout, stderr } = w.sh(lastLine(step.stdout));
  assert.equal(status, 0, stderr);
  assert.match(stdout, /every task done, not reviewed/);
  assert.equal(w.specIn(w.two), `${CART}\nShipped.`);
});

test("a plan changed twice keeps the first change in the second, whichever PR each was made on", () => {
  const w = twoBuilding();
  assert.equal(w.revise(plus("Shipped.")), w.one);
  w.state("01-cart-extras", "merged");
  // As a merge that's here but not on origin's main yet.
  assert.equal(w.revise(plus("Tracked.")), w.two);
  assert.equal(w.specIn(w.two), `${CART}\nShipped.\n\nTracked.`);
  w.state("01-cart-extras", "building");
  const { status, stderr } = w.go("01-cart-extras");
  assert.equal(status, 0, stderr);
  assert.equal(w.specIn(w.one), `${CART}\nShipped.\n\nTracked.`);
  assert.match(w.next("01-cart-extras").stdout, /task 1 of 2/);
  assert.match(w.next("02-more").stdout, /task 1 of 2/);
});

test("a plan revised from one tool leaves the checkout another is building in as it is", () => {
  const w = twoBuilding([cart({ needs: "none", cli: "agy" }), second({ cli: "claude" })]);
  const head = w.git(["rev-parse", "HEAD"], w.one);
  assert.equal(w.revise(plus("Shipped.")), w.two);
  assert.equal(w.git(["rev-parse", "HEAD"], w.one), head);
  // With nothing else to write them on, it's said whose it is.
  w.state("02-more", "merged");
  w.wbc(["plan", "approve", "--undo", "cart-extras"]);
  const { stdout } = w.wbc(["plan", "open", "cart-extras"]);
  assert.ok(stdout.startsWith(`shop: ${w.one}, on feat/cart-extras;`), stdout);
  assert.match(stdout, /Antigravity CLI is building 01-cart-extras there.*have it stop/);
  assert.match(stdout, /`git cherry-pick [0-9a-f]+`/);
  assert.equal(w.git(["rev-parse", "HEAD"], w.one), head);
});

test("a PR not started, its branch cut to write a change on, has what it's built on by the time it starts", () => {
  const w = twoBuilding([cart({ needs: "none", cli: "agy" }), second({ needs: "01", cli: "claude" })]);
  w.git(["worktree", "remove", w.two]);
  w.git(["branch", "-qD", "feat/more"]);
  w.state("02-more", "todo");
  assert.equal(w.revise(plus("Shipped.")), w.two);
  w.write("shop.py", "total = 2\n", w.one);
  w.commit("feat: Build it", w.one);
  w.state("01-cart-extras", "committed");
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  assert.equal(w.read(join(w.two, "shop.py")), "total = 2\n");
  assert.equal(w.specIn(w.two), `${CART}\nShipped.`);
});

test("a revision squash-merged with its PR isn't asked for again, though it overlaps the specs before it", () => {
  const w = twoBuilding([cart({ needs: "none" }), second(), cart({ id: "03-last", branch: "feat/last", needs: "01" })]);
  w.revise((text) => text.replace("Free from 50.", "Free from 60."));
  assert.equal(w.go("02-more").status, 0);
  w.git(["switch", "-q", "main"]);
  w.git(["merge", "-q", "--squash", "feat/cart-extras"]);
  w.commit("feat: Reward bigger orders");
  w.git(["push", "-q", "origin", "main"]);
  w.state("01-cart-extras", "merged");
  w.state("02-more", "open https:\\/\\/example.com\\/2");
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  const last = w.tree("cart-extras", "03-last");
  assert.equal(w.git(["rev-parse", "HEAD"], last), w.git(["rev-parse", "origin/main"]));
  assert.match(w.specIn(last), /Free from 60\./);
});

test("specs aren't taken in over staged changes, which stay as they are", () => {
  const w = twoBuilding();
  w.revise(plus("Shipped."));
  w.write("half.py", "x = 1\n", w.two);
  w.git(["add", "half.py"], w.two);
  const head = w.git(["rev-parse", "HEAD"], w.two);
  const { status, stderr } = w.go("02-more");
  assert.equal(status, 1);
  assert.match(stderr, /staged.*half\.py/s);
  assert.equal(w.git(["rev-parse", "HEAD"], w.two), head);
  assert.equal(w.git(["status", "--porcelain"], w.two), "A  half.py");
});

test("specs that conflict stop a start with the branch as it was, and planning says how to take them in", () => {
  const w = twoBuilding(undefined, CART.replace("Ten percent off over 100.", "No discounts."));
  // Someone changes on main what the plan then changes too, and the second PR is brought up to date with that.
  elsewhere(
    w,
    spec,
    CART.replace("Ten percent off over 100.", "No discounts.").replace("Free from 50.", "Never free."),
  );
  w.git(["fetch", "-q"]);
  w.git(["rebase", "-q", "origin/main"], w.two);
  w.revise((text) => text.replace("Free from 50.", "Free from 60."));
  w.write("half.py", "x = 1\n", w.two);
  const head = w.git(["rev-parse", "HEAD"], w.two);
  const { status, stderr } = w.go("02-more");
  assert.equal(status, 1);
  assert.match(stderr, /conflict.*`plan` skill.*then stop/s);
  assert.equal(w.git(["rev-parse", "HEAD"], w.two), head);
  assert.equal(w.git(["status", "--porcelain"], w.two), "?? half.py");
  w.state("01-cart-extras", "open https:\\/\\/example.com\\/1");
  w.wbc(["plan", "approve", "--undo", "cart-extras"]);
  const { stdout } = w.wbc(["plan", "open", "cart-extras"]);
  assert.ok(stdout.startsWith(`shop: ${w.two}, on feat/more;`), stdout);
  const [, pick = ""] = /first `(git cherry-pick [0-9a-f ]+)`, both sides' intent kept.* there/.exec(stdout) ?? [];
  assert.equal(w.git(["rev-parse", "HEAD"], w.two), head);
  const [, record = ""] = /nothing left to change → `(git commit [^`]*)`/.exec(stdout) ?? [];
  // Settled either way, it isn't asked for again: with some of both, or with nothing of it left.
  for (const settled of [CART.replace("Free from 50.", "Free from 60, if ever."), undefined]) {
    w.git(["reset", "-q", "--hard", head], w.two);
    assert.notEqual(w.sh(pick, w.two).status, 0);
    if (settled) w.write(spec, settled, w.two);
    else w.git(["checkout", "-q", "HEAD", "--", spec], w.two);
    w.git(["add", spec], w.two);
    const go = w.sh(settled ? "git -c core.editor=true cherry-pick --continue" : record, w.two);
    assert.equal(go.status, 0, go.stderr);
    assert.doesNotMatch(w.wbc(["plan", "open", "cart-extras"]).stdout, /cherry-pick/);
  }
});

test("specs merged with their PR and changed since on main aren't asked for again", () => {
  for (const old of [undefined, CART.replace("Free from 50.", "Never free.")]) {
    const w = twoBuilding([cart({ needs: "none" }), second({ needs: "01" })], old);
    unbegun(w, "02-more", "feat/more");
    squash(w, "01-cart-extras", "feat/cart-extras");
    elsewhere(w, spec, CART.replace("Free from 50.", "Free from 50, gift cards counted."));
    const { status, stderr } = w.wbc(start());
    assert.equal(status, 0, stderr);
    assert.match(w.specIn(w.two), /gift cards counted/);
  }
});

test("a PR whose branch was cut from another's half-built work, to write a change on, starts with all of it", () => {
  for (const how of ["squashed", "rebased"]) {
    const w = twoBuilding([cart({ needs: "none", cli: "agy" }), second({ needs: "01", cli: "claude" })]);
    unbegun(w, "02-more", "feat/more");
    w.write("half.py", "x = 1\n", w.one);
    w.commit("feat: Build half", w.one);
    assert.equal(w.revise(plus("Shipped.")), w.two);
    assert.ok(existsSync(join(w.two, "half.py")));
    w.write("half.py", "x = 2\n", w.one);
    w.write("rest.py", "y = 1\n", w.one);
    w.commit("feat: Build the rest", w.one);
    if (how === "squashed") squash(w, "01-cart-extras", "feat/cart-extras");
    else {
      elsewhere(w, "other.py", "z = 1\n");
      w.git(["fetch", "-q"]);
      w.git(["rebase", "-q", "origin/main"], w.one);
      w.state("01-cart-extras", "open https:\\/\\/example.com\\/1");
    }
    const { status, stderr } = w.wbc(start());
    assert.equal(status, 0, `${how}: ${stderr}`);
    assert.deepEqual(
      ["half.py", "rest.py"].map((file) => w.read(join(w.two, file))),
      ["x = 2\n", "y = 1\n"],
    );
    assert.equal(w.specIn(w.two), `${CART}\nShipped.`);
    assert.equal(w.git(["log", "--format=%s", "feat/more"], w.two).split("\n")[0], "docs: Specify cart");
  }
});

test("a PR that waited for two merges starts once they've merged, though the plan was changed twice and last on it", () => {
  const w = twoBuilding([
    cart({ needs: "none" }),
    second({ cli: "agy", base: "main" }),
    cart({ id: "03-last", branch: "feat/last", base: "main", needs: "01, 02" }),
  ]);
  w.revise((text) => text.replace("Free from 50.", "Free from 60."));
  w.goInto("agy");
  assert.equal(w.go("02-more").status, 0);
  w.goInto("claude");
  w.write("one.py", "x = 1\n", w.one);
  w.commit("feat: Build one", w.one);
  w.write("two.py", "x = 1\n", w.two);
  w.commit("feat: Build two", w.two);
  for (const id of ["01-cart-extras", "02-more"]) w.state(id, "open https:\\/\\/example.com\\/1");
  const last = w.tree("cart-extras", "03-last");
  assert.equal(
    w.revise((text) => text.replace("Free from 60.", "Free from 70.")),
    last,
  );
  squash(w, "01-cart-extras", "feat/cart-extras");
  squash(w, "02-more", "feat/more");
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  assert.match(w.specIn(last), /Free from 70\./);
  assert.ok(existsSync(join(last, "one.py")) && existsSync(join(last, "two.py")));
  assert.equal(w.git(["log", "--format=%s", "origin/main..HEAD"], last), "docs: Specify cart");
});

const doing = (w: Shared, message: string, files: string[]) => {
  const ran = w.wbc(["done", "--plan", "cart-extras", message, "--test", "true", ...credit, "--", ...files], w.one);
  assert.equal(ran.status, 0, ran.stderr);
};

test("a task can change its plan's spec: with code it stays that PR's, and alone it reaches the plan's others", () => {
  const w = twoBuilding();
  w.write(spec, CART.replace("Free from 50.", "Free from 60."), w.one);
  w.write("shop.py", "total = 2\n", w.one);
  doing(w, "feat: Ship big orders free", [spec, "shop.py"]);
  assert.match(w.specIn(w.one), /Free from 60\./);
  assert.match(w.next("02-more").stdout, /PR 2 of 2, task 1 of 2/);
  w.write(spec, `${w.read(join(w.one, spec))}\nShipped.\n`, w.one);
  doing(w, "docs: Say what's shipped", [spec]);
  const { status, stderr } = w.go("02-more");
  assert.equal(status, 0, stderr);
  assert.equal(w.specIn(w.two), `${CART}\nShipped.`);
});

test("a spec a task takes away isn't waited for by a PR that starts after it", () => {
  const w = twoBuilding([cart({ needs: "none" }), second({ needs: "01" })]);
  unbegun(w, "02-more", "feat/more");
  w.git(["rm", "-q", spec], w.one);
  w.write("docs/specs/basket.md", CART, w.one);
  doing(w, "refactor: Call the cart a basket", [spec, "docs/specs/basket.md"]);
  assert.match(w.read(join(w.folder, "status.md")), /^spec: approved .*docs\/specs\/cart\.md \(deleted\)$/m);
  w.state("01-cart-extras", "committed");
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(w.two, "docs/specs/basket.md")));
});
