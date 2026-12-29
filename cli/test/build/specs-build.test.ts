import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, world } from "../world.ts";
import { CART, credit, drafted, elsewhere, specsOnly, start } from "./specs.ts";

test("a PR of only specs goes to its review with nothing left to commit", () => {
  const w = world();
  const { approve, tree } = drafted(w, [specsOnly()]);
  assert.equal(approve().status, 0);
  assert.match(w.wbc(start()).stdout, /every task done, not reviewed/);
  const { status, stdout, stderr } = w.wbc(["done", "--plan", "cart-extras", "--no-changes"], tree);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /reviewed/);
});

test("starting a plan that waited brings its branch up to date with its base first", () => {
  const w = world();
  const { approve, tree } = drafted(w);
  approve();
  elsewhere(w, "new.py", "");
  elsewhere(w, "docs/specs/other.md", "# Other\n");
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "test -f new.py"]);
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["rev-parse", "HEAD^"], tree), w.git(["rev-parse", "origin/main"]));
  assert.equal(w.read(join(tree, "docs/specs/cart.md")), CART);
});

test("a spec someone else changed meanwhile sends the plan back, though git could merge the two", () => {
  const w = world();
  w.write("docs/specs/cart.md", "# Cart\n\nFree from 50.\n\nNo discounts.\n");
  w.commit("docs: Specify the cart");
  w.git(["push", "-q", "origin", "main"]);
  const { approve, tree, status } = drafted(w);
  approve();
  elsewhere(w, "docs/specs/cart.md", "# Cart\n\nNever free.\n\nNo discounts.\n");
  const before = [w.git(["rev-parse", "HEAD"], tree), status()];
  const { status: code, stderr } = w.wbc(start());
  assert.equal(code, 1);
  assert.match(stderr, /main changed docs\/specs\/cart\.md.*`plan` skill.*revise/s);
  assert.deepEqual([w.git(["rev-parse", "HEAD"], tree), status()], before);
  // Revised as it says, it starts.
  w.wbc(["plan", "approve", "--undo", "cart-extras"]);
  assert.match(
    w.wbc(["plan", "open", "cart-extras"]).stdout,
    /origin\/main has moved on.*git rebase --autostash origin\/main/,
  );
  w.git(["rebase", "-q", "origin/main"], tree);
  assert.match(w.read(join(tree, "docs/specs/cart.md")), /Never free\.\n\nTen percent off/);
  w.write("docs/specs/cart.md", "# Cart\n\nNever free.\n\nTen percent off over 200.\n", tree);
  assert.equal(approve().status, 0);
  const again = w.wbc(start());
  assert.equal(again.status, 0, again.stderr);
});

test("a spec the base had once and took out again stays on the plan's branch", () => {
  const w = world();
  const { approve, tree } = drafted(w);
  assert.equal(approve().status, 0);
  w.git(["push", "-q", "origin", "feat/cart-extras"], tree);
  elsewhere(w, "new.py", "");
  const other = join(w.top, "other");
  w.git(["cherry-pick", "origin/feat/cart-extras"], other);
  w.git(["revert", "--no-edit", "HEAD"], other);
  w.git(["push", "-q", "origin", "main"], other);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  assert.equal(w.read(join(tree, "docs/specs/cart.md")), CART);
});

test("a spec the plan deleted is still its own: brought up to date, watched for others' changes, never put back", () => {
  const w = world();
  w.write("docs/specs/gone.md", "# Gone\n");
  w.commit("docs: Specify what goes");
  w.git(["push", "-q", "origin", "main"]);
  const { approve, tree, status } = drafted(w);
  w.write("docs/specs/brief.md", "# Brief\n", tree);
  w.sh(`rm "${tree}/docs/specs/gone.md"`);
  assert.equal(approve("docs/specs/cart.md", "docs/specs/gone.md", "docs/specs/brief.md").status, 0);
  assert.match(
    status(),
    /^spec: approved \S+: shop docs\/specs\/cart\.md, shop docs\/specs\/gone\.md \(deleted\), shop docs\/specs\/brief\.md$/m,
  );
  // One the plan wrote itself and then dropped was never anyone's, so it leaves no trace.
  w.wbc(["plan", "approve", "--undo", "cart-extras"]);
  w.sh(`rm "${tree}/docs/specs/brief.md"`);
  w.git(["commit", "-qam", "docs: Drop it"], tree);
  assert.equal(w.wbc(["plan", "approve", "cart-extras", ...credit], tree).status, 0);
  assert.match(status(), /cart\.md, shop docs\/specs\/gone\.md \(deleted\)$/m);

  elsewhere(w, "docs/specs/gone.md", "# Gone\n\nNot yet.\n");
  assert.match(w.wbc(start()).stderr, /main changed docs\/specs\/gone\.md/);
  elsewhere(w, "docs/specs/gone.md", "# Gone\n");
  elsewhere(w, "new.py", "");
  const { status: code, stdout, stderr } = w.wbc(start());
  assert.equal(code, 0, stderr);
  assert.doesNotMatch(stdout, /gone\.md/);
  assert.equal(existsSync(join(tree, "new.py")), true);
});

test("the same change made there by someone else stops nothing", () => {
  const w = world();
  const { approve } = drafted(w);
  approve();
  elsewhere(w, "docs/specs/cart.md", CART);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
});

test("a change to a spec that nobody approved is kept, and stops the start", () => {
  const w = world();
  const { approve, tree } = drafted(w);
  approve();
  w.write("docs/specs/cart.md", "# Cart\n\nMine.\n", tree);
  w.write("docs/specs/cart.md", "# Cart\n\nThe user's.\n");
  assert.match(w.wbc(start()).stderr, /docs\/specs\/cart\.md in .* has a change nobody approved/);
  assert.equal(w.read(join(tree, "docs/specs/cart.md")), "# Cart\n\nMine.\n");
  w.git(["checkout", "-q", "docs"], tree);
  // The one in your own checkout is no concern of the plan's.
  assert.equal(w.wbc(start()).status, 0);
  assert.equal(w.read(join(w.repo, "docs/specs/cart.md")), "# Cart\n\nThe user's.\n");
});

test("a task's commit takes a change to the plan's spec only when it's named", () => {
  const w = world();
  const { approve, tree } = drafted(w);
  approve();
  w.wbc(start());
  w.write("docs/specs/cart.md", "# Cart\n\nEasier.\n", tree);
  w.write("shop.py", "total = 2\n", tree);
  const done = (...files: string[]) =>
    w.wbc(
      ["done", "--plan", "cart-extras", "--task", "1", "feat: Ship it", ...credit, "--no-test", "--", ...files],
      tree,
    );
  const { status, stdout, stderr } = done("shop.py");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Still uncommitted: docs\/specs\/cart\.md/);
  assert.equal(w.git(["show", "--name-only", "--format=", "HEAD"], tree), "shop.py");
});

test("a later PR whose base hasn't the plan's specs takes them in, with none of the other PR's code", () => {
  for (const old of ["", "# Cart\n\nOld.\n"]) {
    const w = world();
    if (old) {
      w.write("docs/specs/cart.md", old);
      w.commit("docs: Specify the cart");
      w.git(["push", "-q", "origin", "main"]);
    }
    const { approve, folder, tree } = drafted(w, [cart(), cart({ id: "02-more", branch: "feat/more" })]);
    assert.equal(approve().status, 0);
    w.write("shop.py", "total = 2\n", tree);
    w.commit("feat: Ship it", tree);
    w.sh(`sed -i.bak 's/01-cart-extras: todo/01-cart-extras: committed/' '${folder}/status.md'`);
    const { status, stderr } = w.wbc(start());
    assert.equal(status, 0, stderr);
    const more = w.tree("cart-extras", "02-more");
    assert.equal(w.read(join(more, "docs/specs/cart.md")), CART);
    assert.equal(w.git(["log", "--format=%s", "origin/main..HEAD"], more), "docs: Specify cart");
    assert.equal(w.git(["branch", "--show-current"], tree), "feat/cart-extras");
  }
});

for (const [name, mark] of [
  ["a tag main", ["tag", "main"]],
  ["a tag origin/main", ["tag", "origin/main"]],
  ["a branch origin/main", ["branch", "origin/main"]],
] as const)
  test(`a later PR takes the specs in, and nothing else, with ${name} where the first one is`, () => {
    const w = world();
    const { approve, folder, tree } = drafted(w, [cart(), cart({ id: "02-more", branch: "feat/more" })]);
    assert.equal(approve().status, 0);
    w.write("shop.py", "total = 2\n", tree);
    w.commit("feat: Ship it", tree);
    w.sh(`sed -i.bak 's/01-cart-extras: todo/01-cart-extras: committed/' '${folder}/status.md'`);
    w.git([...mark, "feat/cart-extras"]);
    const { status, stderr } = w.wbc(start());
    assert.equal(status, 0, stderr);
    const more = w.tree("cart-extras", "02-more");
    assert.equal(w.read(join(more, "docs/specs/cart.md")), CART);
    assert.equal(w.git(["log", "--format=%s", "refs/remotes/origin/main..HEAD"], more), "docs: Specify cart");
  });

test("a later PR is never built without the specs its plan agreed, where git has them nowhere", () => {
  const w = world();
  const { approve, folder, tree } = drafted(w, [cart(), cart({ id: "02-more", branch: "feat/more" })]);
  approve();
  w.sh(`sed -i.bak 's/01-cart-extras: todo/01-cart-extras: committed/' '${folder}/status.md'`);
  w.git(["worktree", "remove", tree]);
  w.git(["branch", "-qD", "feat/cart-extras"]);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 1);
  assert.match(stderr, /docs\/specs\/cart\.md, which cart-extras agreed, isn't on feat\/more.*`base:`/s);
  assert.equal(w.git(["branch", "--list", "feat/more"]), "");
});

for (const old of ["# Cart\n\nOld.\n", undefined])
  test(`a begun plan from before gives each later PR its specs, ${old ? "changed" : "new"} ones alike`, () => {
    const w = world();
    if (old) {
      w.write("docs/specs/cart.md", old);
      w.commit("docs: Specify the cart");
      w.git(["push", "-q", "origin", "main"]);
    }
    const prs = [cart({ state: "committed", checks: ["true"] }), cart({ id: "02-more", branch: "feat/more" })];
    w.plan({ name: "cart-extras", prs, specs: { cart: CART }, old: true });
    w.git(["branch", "feat/cart-extras", "main"]);
    w.git(["worktree", "add", "-q", w.tree("cart-extras"), "feat/cart-extras"]);
    const tree = w.tree("cart-extras");
    // As its first PR committed it, a hook's wording fix included.
    w.write("docs/specs/cart.md", `${CART}\nLinted.\n`, tree);
    w.commit("feat: Ship it", tree);
    assert.match(w.wbc(["start", "cart-extras", "--check", "false"]).stderr, /a check fails already/);
    const { status, stderr } = w.wbc(start());
    assert.equal(status, 0, stderr);
    const next = w.tree("cart-extras", "02-more");
    assert.equal(w.git(["branch", "--show-current"], next), "feat/more");
    assert.equal(w.read(join(next, "docs/specs/cart.md")), `${CART}\nLinted.\n`);
    w.write("shop.py", "total = 2\n", next);
    const done = w.wbc(
      ["done", "--plan", "cart-extras", "--task", "1", "feat: More", ...credit, "--no-test", "--", "shop.py"],
      next,
    );
    assert.equal(done.status, 0, done.stderr);
    assert.equal(w.git(["show", "--name-only", "--format=", "HEAD"], next), "docs/specs/cart.md\nshop.py");
  });

test("a begun plan from before stops when someone else changed its spec since", () => {
  const w = world();
  const prs = [cart({ state: "committed", checks: ["true"] }), cart({ id: "02-more", branch: "feat/more" })];
  w.plan({ name: "cart-extras", prs, specs: { cart: CART }, old: true });
  w.git(["branch", "feat/cart-extras", "main"]);
  w.git(["worktree", "add", "-q", w.tree("cart-extras"), "feat/cart-extras"]);
  w.write("docs/specs/cart.md", CART, w.tree("cart-extras"));
  w.commit("feat: Ship it", w.tree("cart-extras"));
  elsewhere(w, "docs/specs/cart.md", "# Cart\n\nTheirs.\n");
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 1);
  assert.match(stderr, /main changed docs\/specs\/cart\.md.*`plan` skill/s);
  assert.equal(w.git(["branch", "--list", "feat/more"]), "");
});

test("a begun plan from before finds its specs on its first PR's branch, not at a tag of its name", () => {
  const w = world();
  const prs = [cart({ state: "committed", checks: ["true"] }), cart({ id: "02-more", branch: "feat/more" })];
  w.plan({ name: "cart-extras", prs, specs: { cart: CART }, old: true });
  w.git(["tag", "feat/cart-extras"]);
  w.git(["branch", "feat/cart-extras", "main"]);
  const tree = w.tree("cart-extras");
  w.git(["worktree", "add", "-q", tree, "feat/cart-extras"]);
  w.git(["switch", "-q", "feat/cart-extras"], tree);
  w.write("docs/specs/cart.md", CART, tree);
  w.commit("feat: Ship it", tree);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 0, stderr);
  assert.equal(w.read(join(w.tree("cart-extras", "02-more"), "docs/specs/cart.md")), CART);
});

test("a plan from before specs lived on its branch carries on once begun, and else has them moved first", () => {
  const w = world();
  const specs = { cart: CART };
  const begun = w.plan({ name: "begun", prs: [cart({ state: "building", checks: ["true"] })], specs, old: true });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("docs/specs/cart.md", CART);
  w.write("shop.py", "total = 2\n");
  const { status, stderr } = w.wbc(["done", "feat: Ship it", ...credit, "--no-test", "--", "shop.py"]);
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["show", "--name-only", "--format=", "HEAD"]), "docs/specs/cart.md\nshop.py");
  assert.match(w.read(join(begun, "status.md")), /@/);

  const other = world();
  const folder = other.plan({ name: "cart-extras", prs: [cart()], specs, old: true });
  assert.match(other.wbc(start()).stderr, /specs are in .*\/specs, .*`plan` skill/s);
  assert.equal(other.git(["branch", "--list", "feat/*"]), "");
  other.wbc(["plan", "approve", "--undo", "cart-extras"]);
  other.wbc(["plan", "open", "cart-extras"]);
  const tree = other.tree("cart-extras");
  const approve = ["plan", "approve", "cart-extras", ...credit];
  assert.match(other.wbc(approve, tree).stderr, /each over its file.*docs\/specs\/cart\.md/s);
  other.write("docs/specs/cart.md", CART, tree);
  assert.equal(other.wbc([...approve, "--", "docs/specs/cart.md"], tree).status, 0);
  assert.match(other.read(join(folder, "status.md")), /^spec: approved .*: shop docs\/specs\/cart\.md$/m);
  assert.equal(other.wbc(start()).status, 0);
});

test("specs asked to be kept out of the repo stay in the plan's folder, named to read", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", spec: "draft", prs: [cart()] });
  w.write("specs/cart.md", CART, folder);
  assert.equal(w.wbc(["plan", "approve", "cart-extras", ...credit]).status, 0);
  const { stdout } = w.wbc(start());
  assert.ok(stdout.includes(join(folder, "specs/cart.md")), stdout);
  assert.equal(w.git(["log", "--format=%s", "-1", "feat/cart-extras"]), "feat: Start a shop");
});
