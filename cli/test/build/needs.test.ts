import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, lastLine, type PrSpec, type World, world } from "../world.ts";
import { CART, credit, drafted, elsewhere, start } from "./specs.ts";

const part = (n: number, state: string, more: Partial<PrSpec> = {}) =>
  cart({ id: `0${n}-part`, title: `feat: Part ${n}`, branch: `feat/part-${n}`, state, checks: ["true"], ...more });
const URL = "open https://github.com/acme/shop/pull/";

/** A plan whose PRs have what they're given, each one's branch there once it's begun, a file of its own on it. */
function planned(prs: PrSpec[], options: Parameters<typeof world>[0] = {}) {
  const w = world(options);
  const folder = w.plan({ name: "cart-extras", prs });
  for (const { id, branch, base: on = "main", state } of prs) {
    if (/^(todo|merged)$/.test(state)) continue;
    const base = prs.some((pr) => pr.branch === on && pr.state === "merged") ? "main" : on;
    const tree = w.tree("cart-extras", id);
    w.git(["worktree", "add", "-q", "-b", branch, tree, base]);
    w.write(`${id}.py`, "x = 1\n", tree);
    w.commit(`feat: Build ${id}`, tree);
  }
  const mark = (id: string, ...words: string[]) => {
    const { status, stderr } = w.wbc(["plan", "mark", "cart-extras", id, ...words]);
    assert.equal(status, 0, stderr);
  };
  const next = () => w.wbc(["next", "cart-extras"]);
  const begin = () => w.wbc(start());
  return { ...w, folder, mark, next, begin };
}

/** Has the first PR wait for the second, as a plan approved before that was refused could. */
function needsLater(w: World, folder: string) {
  const file = "tasks/01-cart-extras.md";
  w.write(file, w.read(join(folder, file)).replace("needs: none", "needs: 02"), folder);
}

test("a PR that needs nothing starts before the one whose branch has the specs is done, with the specs and none of its code", () => {
  const w = world();
  const second = cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras", needs: "none" });
  const { approve, folder, tree } = drafted(w, [cart({ needs: "none" }), second]);
  assert.equal(approve().status, 0);
  // Changed and approved again before anything's built.
  w.wbc(["plan", "approve", "--undo", "cart-extras"]);
  w.write("docs/specs/cart.md", `${CART}\nAnd more.\n`, tree);
  assert.equal(approve().status, 0);
  assert.equal(w.wbc(start()).status, 0);
  w.write("shop.py", "total = 2\n", tree);
  w.commit("feat: Half of it", tree);
  w.write("half.py", "x = 1\n", tree);
  w.sh(`sed -i.bak 's/01-cart-extras: building/01-cart-extras: committed/' '${folder}/status.md'`);
  const head = w.git(["rev-parse", "HEAD"], tree);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  const more = w.tree("cart-extras", "02-more");
  assert.equal(w.git(["branch", "--show-current"], more), "feat/more");
  assert.equal(w.read(join(more, "docs/specs/cart.md")), `${CART}\nAnd more.\n`);
  assert.equal(w.read(join(more, "shop.py")), "total = 1\n");
  assert.equal(w.git(["log", "--format=%s", "main..HEAD"], more), "docs: Specify cart\ndocs: Specify cart");
  assert.deepEqual([w.git(["rev-parse", "HEAD"], tree), existsSync(join(tree, "half.py"))], [head, true]);
});

test("a later PR started first has the specs brought up to date for it, and the one holding them starts after", () => {
  const w = world();
  const second = cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras", needs: "none" });
  const { approve, folder, tree } = drafted(w, [cart({ needs: "none" }), second]);
  assert.equal(approve().status, 0);
  needsLater(w, folder);
  elsewhere(w, "new.py", "");
  w.git(["worktree", "remove", tree]);
  const { status, stdout, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  assert.match(stdout, /PR 2 of 2, task 1 of 2, on feat\/more/);
  const more = w.tree("cart-extras", "02-more");
  assert.equal(existsSync(join(more, "new.py")), true);
  assert.equal(w.read(join(more, "docs/specs/cart.md")), CART);
  assert.equal(w.git(["rev-parse", "feat/cart-extras"]), w.git(["rev-parse", "HEAD"], more));
  assert.equal(w.wbc(["plan", "mark", "cart-extras", "02-more", "merged"]).status, 0);
  w.git(["worktree", "remove", tree]);
  const then = w.wbc(start());
  assert.equal(then.status, 0, then.stderr);
  assert.match(then.stdout, /PR 1 of 2, task 1 of 2, on feat\/cart-extras/);
});

test("specs someone else changed meanwhile stop a later PR started first, as they do the first", () => {
  const w = world();
  w.write("docs/specs/cart.md", "# Cart\n\nOld.\n");
  w.commit("docs: Specify the cart");
  w.git(["push", "-q", "origin", "main"]);
  const second = cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras", needs: "none" });
  const { approve, folder, tree } = drafted(w, [cart({ needs: "none" }), second]);
  assert.equal(approve().status, 0);
  needsLater(w, folder);
  elsewhere(w, "docs/specs/cart.md", "# Cart\n\nTheirs.\n");
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 1);
  assert.match(stderr, /main changed docs\/specs\/cart\.md.*`plan` skill/s);
  assert.ok(stderr.includes(tree), stderr);
  assert.equal(w.git(["branch", "--list", "feat/more"]), "");
});

test("a PR that needs nothing of a plan whose specs have merged starts from the default branch", () => {
  const w = planned([
    part(1, "merged"),
    part(2, "committed", { base: "feat/part-1" }),
    part(3, "todo", { base: "feat/part-2", needs: "none" }),
  ]);
  const { status, stderr } = w.begin();
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["rev-parse", "feat/part-3"]), w.git(["rev-parse", "origin/main"]));
});

test("a stacked PR starts once the one below it is reviewed, whatever that one needs in turn", () => {
  const w = planned([
    part(1, "committed"),
    part(2, "committed", { base: "feat/part-1", needs: "01" }),
    part(3, "todo", { base: "feat/part-2", needs: "01, 02" }),
  ]);
  const { status, stdout, stderr } = w.begin();
  assert.equal(status, 0, stderr);
  assert.match(stdout, /PR 3 of 3, task 1 of 2, on feat\/part-3/);
  assert.equal(existsSync(join(w.tree("cart-extras", "03-part"), "02-part.py")), true);
});

test("a PR that waits is passed over for one that doesn't, and never started before what it needs has merged", () => {
  const w = planned([
    part(1, "committed"),
    part(2, "todo", { needs: "01" }),
    part(3, "todo", { needs: "none" }),
    part(4, "todo", { base: "feat/part-2", needs: "02" }),
  ]);
  const stop = w.next().stdout;
  assert.match(stop, /then the next PR, 03-part:/);
  assert.equal(w.sh(lastLine(stop)).status, 0);
  assert.match(w.next().stdout, /PR 3 of 4, task 1 of 2/);
  w.sh(`sed -i.bak 's/03-part: building/03-part: committed/' '${w.folder}/status.md'`);
  const { status, stdout, stderr } = w.begin();
  assert.equal(status, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /02-part waits for 01-part to merge \(reviewed, waiting for a go\)/);
  assert.match(stderr, /04-part waits for 02-part to be reviewed \(not started\)/);
  assert.equal(w.git(["branch", "--list", "feat/part-2"]), "");
});

test("once all that's left waits for a merge the built PRs are opened, and a merge unlocks the rest", () => {
  const w = planned([part(1, "committed"), part(2, "committed"), part(3, "todo", { needs: "01, 02" })]);
  const stop = w.next().stdout;
  assert.match(stop, /Stop here/);
  assert.match(stop, /On their go.*skills\/build\/finish\.md/);
  assert.match(stop, /03-part waits for 01-part to merge .*02-part to merge/);
  assert.doesNotMatch(stop, /the next PR/);
  for (const n of [1, 2]) w.mark(`0${n}-part`, ...`${URL}${n}`.split(" "));
  const open = w.next();
  assert.equal(open.status, 0, open.stderr);
  assert.doesNotMatch(open.stdout, /no PR left to build/);
  assert.match(open.stdout, /03-part waits for 01-part to merge \(open\) and 02-part to merge \(open\)/);
  assert.match(open.stdout, /skills\/build\/finish\.md/);
  assert.doesNotMatch(open.stdout, /branch checkout '?[^`]*03-part/);
  w.mark("01-part", "merged");
  assert.match(w.next().stdout, /03-part waits for 02-part to merge \(open\)/);
  w.mark("02-part", "merged");
  assert.match(w.next().stdout, /PR 3 of 3, not started/);
  assert.equal(w.begin().status, 0);
});

test("a list of plans says when all that's left of one waits for a merge", () => {
  const w = planned([part(1, URL + 1), part(2, "todo", { needs: "01" })]);
  w.plan({ name: "gift-cards", prs: [cart({ branch: "feat/gifts" })] });
  const { status, stdout } = w.wbc(["next"]);
  assert.equal(status, 4);
  assert.match(stdout, /- cart-extras: 1 of 2 PRs built, the rest waiting for a merge/);
});

test("PRs that wait for each other, or for one that isn't there, are said to be the plan's fault", () => {
  const w = planned([part(1, "todo", { needs: "02" }), part(2, "todo", { needs: "01" })]);
  for (const { status, stderr } of [w.begin(), w.next()]) {
    assert.equal(status, 1);
    assert.match(stderr, /wait for each other.*`needs:`.*tasks\/01-part\.md/);
  }
  const lost = planned([part(1, "todo", { needs: "07" })]);
  for (const { status, stderr } of [lost.begin(), lost.next()]) {
    assert.equal(status, 1);
    assert.match(stderr, /tasks\/01-part\.md needs 07, and cart-extras has no such PR/);
  }
});

test("other PRs' work is named at a review, but for what the PR is built on", () => {
  const done = cart().tasks.map((t) => ({
    ...t,
    criteria: t.criteria.map(([text]): [string, boolean] => [text, true]),
  }));
  const w = planned([
    part(1, "committed"),
    part(2, "building", { base: "feat/part-1", needs: "01", tasks: done }),
    part(3, "committed", { needs: "none" }),
  ]);
  const { stdout } = w.next();
  assert.match(stdout, /Other PRs' work, not missing: feat: Part 3\./);
  assert.doesNotMatch(stdout, /feat: Part 1/);
});

test("with no remote, a PR that needs nothing merges past the one whose branch it's based on, and one's own merge unlocks the next", () => {
  const w = planned(
    [
      part(1, "committed", { needs: "none" }),
      part(2, "committed", { base: "feat/part-1", needs: "none" }),
      part(3, "todo", { needs: "02" }),
    ],
    { origin: false },
  );
  const stop = w.next().stdout;
  assert.match(stop, /say go to merge it into `main`/);
  assert.match(stop, /Go \(feat\/part-2, onto main, in /);
  assert.match(stop, /then the next PR, 03-part:/);
  const below = w.git(["rev-parse", "feat/part-1"]);
  assert.equal(w.wbc(["branch", "merge", "feat/part-2", "main"]).status, 0);
  assert.equal(w.git(["rev-parse", "feat/part-1"]), below);
  assert.equal(w.sh(lastLine(stop)).status, 0);
  assert.match(w.next().stdout, /PR 3 of 3, task 1 of 2/);
});

test("a task of specs changed for a plan still counts as the plan's, though one of them was dropped again", () => {
  const w = world();
  const second = cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras", needs: "none" });
  const { approve, folder, tree } = drafted(w, [cart(), second]);
  w.write("docs/specs/brief.md", "# Brief\n", tree);
  assert.equal(approve("docs/specs/cart.md", "docs/specs/brief.md").status, 0);
  w.wbc(["plan", "approve", "--undo", "cart-extras"]);
  w.git(["rm", "-q", "docs/specs/brief.md"], tree);
  w.git(["commit", "-qm", "docs: Drop it"], tree);
  assert.equal(w.wbc(["plan", "approve", "cart-extras", ...credit], tree).status, 0);
  w.write("shop.py", "total = 2\n", tree);
  w.commit("feat: Half of it", tree);
  w.sh(`sed -i.bak 's/01-cart-extras: todo/01-cart-extras: committed/' '${folder}/status.md'`);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  const more = w.tree("cart-extras", "02-more");
  assert.equal(w.read(join(more, "shop.py")), "total = 1\n");
  assert.equal(existsSync(join(more, "docs/specs/brief.md")), false);
});

test("a PR that needs nothing never gets another's docs as if they were specs, though they've moved since", () => {
  const w = world();
  const more = cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras", needs: "none" });
  const last = cart({ id: "03-last", branch: "feat/last", base: "feat/cart-extras", needs: "none" });
  const { approve, folder, tree } = drafted(w, [cart({ needs: "none" }), more, last]);
  assert.equal(approve().status, 0);
  const state = (id: string, to: string) => w.sh(`sed -i.bak 's/${id}: .*/${id}: ${to}/' '${folder}/status.md'`);
  state("01-cart-extras", "committed");
  assert.equal(w.wbc(start()).status, 0);
  w.write("docs/guide.md", "# Guide\n", tree);
  w.commit("docs: Say how it ships", tree);
  w.git(["mv", "docs/guide.md", "docs/shipping.md"], tree);
  w.git(["commit", "-qm", "docs: Name it for what it says"], tree);
  // Being built already, and cut now.
  assert.match(w.wbc(["next", "cart-extras"]).stdout, /PR 2 of 3, task 1 of 2/);
  state("02-more", "committed");
  assert.equal(w.wbc(start()).status, 0);
  for (const id of ["02-more", "03-last"])
    assert.equal(w.git(["log", "--format=%s", "main..HEAD"], w.tree("cart-extras", id)), "docs: Specify cart");
});

test("a PR that needs nothing starts without the other's half-built work on a session's own branch too", () => {
  const w = world();
  w.git(["switch", "-q", "-c", "feat/cart-extras"]);
  w.write("earlier.py", "x = 1\n");
  w.commit("feat: Earlier work");
  w.git(["switch", "-q", "main"]);
  const tree = join(w.repo, ".worktrees/feat-cart-extras");
  w.git(["worktree", "add", "-q", tree, "feat/cart-extras"]);
  const more = cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras", needs: "none" });
  const { approve, folder } = drafted(w, [cart({ needs: "none" }), more]);
  assert.equal(approve().status, 0);
  w.write("half.py", "x = 1\n", tree);
  w.commit("feat: Build half", tree);
  w.sh(`sed -i.bak 's/01-cart-extras: .*/01-cart-extras: committed/' '${folder}/status.md'`);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  assert.equal(
    w.git(["log", "--format=%s", "main..HEAD"], w.tree("cart-extras", "02-more")),
    "docs: Specify cart\nfeat: Earlier work",
  );
});
