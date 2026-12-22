import assert from "node:assert/strict";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, type PrSpec, type World, world } from "./world.ts";

const CART = "# Cart\n\nFree from 50.\n\nTen percent off over 100.\n";
const start = (name = "cart-extras") => ["start", name, "--check", "true"];
const credit = ["--model", "Claude Haiku 5.5"];
const specsOnly = (more: Partial<PrSpec> = {}) =>
  cart({ tasks: [{ title: "Specs", criteria: [["specs ship (docs only: no new test)", false]] }], ...more });

/** A plan whose checkout is open and whose cart spec is written there, not approved. */
function drafted(w: World, prs = [cart()]) {
  const folder = w.plan({ name: "cart-extras", spec: "draft", prs });
  const opened = w.wbc(["plan", "open", "cart-extras"]);
  assert.equal(opened.status, 0, opened.stderr);
  const tree = w.tree("cart-extras");
  w.write("docs/specs/cart.md", CART, tree);
  const status = () => w.read(join(folder, "status.md"));
  const approve = (...files: string[]) =>
    w.wbc(
      ["plan", "approve", "cart-extras", ...credit, "--", ...(files.length ? files : ["docs/specs/cart.md"])],
      tree,
    );
  return { folder, tree, status, approve, opened: opened.stdout };
}
/** Someone else's change to a file, merged on origin. */
function elsewhere(w: World, path: string, text: string) {
  const other = join(w.top, "other");
  if (!existsSync(other)) w.git(["clone", "-q", join(w.top, "origin.git"), other]);
  w.write(path, text, other);
  w.commit(`docs: Change ${path}`, other);
  w.git(["push", "-q", "origin", "main"], other);
}

test("planning gives the specs a branch and a checkout of the plan's own, your checkout and vault left as they were", () => {
  const w = world();
  w.write("docs/specs/shop.md", "# Shop\n");
  w.commit("docs: Specify the shop");
  w.git(["push", "-q", "origin", "main"]);
  w.write("shop.py", "total = 2\n");
  const { folder, tree, opened } = drafted(w);
  assert.equal(opened, `shop: ${tree}, on feat/cart-extras; its specs in docs/specs\n`);
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/cart-extras");
  assert.equal(w.git(["branch", "--show-current"]), "main");
  assert.equal(w.git(["status", "--porcelain"]), " M shop.py");
  assert.equal(existsSync(join(folder, "specs")), false);
  // Asked again, by another session say, it gives the same one, the draft in it untouched.
  assert.equal(w.wbc(["plan", "open", "cart-extras"]).stdout, opened);
  assert.equal(w.read(join(tree, "docs/specs/cart.md")), CART);
});

test("a worktree of your own keeps its branch when you plan from it, unless it's fresh", () => {
  const w = world();
  const mine = join(realpathSync(w.top), "mine");
  w.git(["worktree", "add", "-q", "-b", "my-work", mine]);
  w.plan({ name: "cart-extras", spec: "draft", prs: [cart()] });
  w.write("mine.py", "", mine);
  w.commit("feat: Start on mine", mine);
  const { stdout } = w.wbc(["plan", "open", "cart-extras"], mine);
  assert.ok(stdout.startsWith(`shop: ${w.tree("cart-extras")}, on feat/cart-extras;`), stdout);
  assert.equal(w.git(["branch", "--show-current"], mine), "my-work");

  // A session given a worktree may not be let edit another, so one with nothing in it yet is the plan's.
  const fresh = join(realpathSync(w.top), "fresh");
  w.git(["worktree", "add", "-q", "--detach", fresh, "main"]);
  w.plan({ name: "gift", spec: "draft", prs: [cart({ branch: "feat/gift" })] });
  assert.ok(w.wbc(["plan", "open", "gift"], fresh).stdout.startsWith(`shop: ${fresh}, on feat/gift;`));
});

test("a plan following up on a branch's work edits the specs as that branch has them", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("docs/specs/cart.md", "# Cart\n\nFrom the work before.\n");
  w.write("before.py", "");
  w.commit("feat: Come before");
  w.write("shop.py", "total = 2\n");
  w.plan({ name: "cart-extras", spec: "draft", prs: [cart()] });
  const { stdout } = w.wbc(["plan", "open", "cart-extras"]);
  assert.ok(stdout.startsWith(`shop: ${realpathSync(w.repo)}, on feat/cart-extras;`), stdout);
  w.write("docs/specs/cart.md", "# Cart\n\nFrom the work before.\n\nAnd after.\n");
  const approved = w.wbc(["plan", "approve", "cart-extras", ...credit, "--", "docs/specs/cart.md"]);
  assert.equal(approved.status, 0, approved.stderr);
  assert.equal(w.git(["show", "--name-only", "--format=", "HEAD"]), "docs/specs/cart.md");
  assert.equal(w.git(["status", "--porcelain"]), " M shop.py");
  // Its branch is the session's, so a base that moved on is for landing it, not for starting on it.
  elsewhere(w, "new.py", "");
  const head = w.git(["rev-parse", "HEAD"]);
  const started = w.wbc(start());
  assert.equal(started.status, 0, started.stderr);
  assert.equal(w.git(["rev-parse", "HEAD"]), head);
});

test("a plan with no PR yet, one that's approved, and a repo with no commit are told apart", () => {
  const w = world();
  w.plan({ name: "early", spec: "draft", prs: [] });
  assert.match(w.wbc(["plan", "open", "early"]).stderr, /no PR to put its specs on.*`branch:`/s);
  w.plan({ name: "over", prs: [cart()] });
  assert.match(w.wbc(["plan", "open", "over"]).stderr, /is approved.*plan approve --undo/s);
  const empty = join(w.top, "empty");
  w.git(["init", "-q", empty]);
  w.plan({ name: "first", spec: "draft", prs: [cart({ repo: empty })] });
  assert.match(w.wbc(["plan", "open", "first"]).stderr, /no branch main/);
});

test("approving commits each repo's specs once, by name, linted, then marks the plan", () => {
  const w = world();
  const web = join(w.top, "web");
  w.git(["clone", "-q", join(w.top, "origin.git"), web]);
  const { status, tree } = drafted(w, [
    cart({ branch: "feat/142-cart" }),
    cart({ id: "02-web", branch: "feat/web", repo: web }),
  ]);
  const webTree = join(realpathSync(web), ".worktrees/cart-extras");
  w.write("docs/specs/page.md", "# Page FIXABLE\n", webTree);
  w.write("docs/specs/other.md", "# Other\n", webTree);
  const {
    status: code,
    stdout,
    stderr,
  } = w.wbc([
    ...["plan", "approve", "cart-extras", ...credit, "--effort", "high", "--"],
    ...[join(tree, "docs/specs/cart.md"), join(webTree, "docs/specs/page.md")],
  ]);
  assert.equal(code, 0, stderr);
  assert.match(
    w.git(["log", "-1", "--format=%B"], tree),
    /^docs\(#142\): Specify cart\n\nCo-Authored-By: Claude Haiku 5\.5 \(high/,
  );
  assert.equal(
    w.git(["show", "--format=%s", "--name-only", "HEAD"], webTree),
    "docs: Specify page\n\ndocs/specs/page.md",
  );
  assert.equal(w.read(join(webTree, "docs/specs/page.md")), "# Page\n");
  assert.match(stdout, /and not named: docs\/specs\/other\.md/);
  assert.match(status(), /^spec: approved \d{4}-\d\d-\d\d: shop docs\/specs\/cart\.md, web docs\/specs\/page\.md$/m);
  assert.match(w.wbc(["next"]).stdout, /not started/);
});

test("a hook that refuses keeps the plan a draft, and the same command goes on from there", () => {
  const w = world();
  const { status, approve, tree } = drafted(w);
  const hook = join(w.repo, ".git/hooks/pre-commit");
  w.write(".git/hooks/pre-commit", "#!/bin/sh\necho no ticket; exit 1\n");
  w.sh(`chmod +x "${hook}"`);
  const { status: code, stderr } = approve();
  assert.equal(code, 1);
  assert.match(stderr, /still a draft.*no ticket/s);
  assert.match(status(), /^spec: draft$/m);
  assert.equal(w.git(["status", "--porcelain", "-uall"], tree), "?? docs/specs/cart.md");
  assert.match(w.wbc(["start", "cart-extras", "--check", "true"]).stderr, /isn't approved/);
  w.sh(`rm "${hook}"`);
  // Committed by a try cut off before it said so.
  w.commit("docs: Specify cart", tree);
  assert.equal(approve().status, 0);
  assert.equal(w.git(["rev-list", "--count", "main..feat/cart-extras"]), "1");
  assert.match(status(), /^spec: approved .*: shop docs\/specs\/cart\.md$/m);
});

test("what isn't the plan's to approve is refused, with nothing committed", () => {
  const w = world();
  const { approve, tree } = drafted(w);
  w.write("docs/specs/page.md", "# Page\n\nBAD line\n", tree);
  assert.match(approve("shop.py").stderr, /shop\.py: feat\/cart-extras changes nothing there/);
  assert.match(
    approve(join(w.repo, "README.md")).stderr,
    /isn't in cart-extras's checkout, .*\.worktrees\/cart-extras/,
  );
  assert.match(approve("docs/specs/cart.md", "docs/specs/page.md").stderr, /Fix first.*BAD line/s);
  w.git(["add", "docs/specs/page.md"], tree);
  assert.match(approve().stderr, /docs\/specs\/page\.md: staged/);
  assert.equal(w.git(["rev-parse", "HEAD"], tree), w.git(["rev-parse", "main"]));
});

test("a plan being changed again isn't built until it's approved again", () => {
  const w = world();
  const { approve, status, tree } = drafted(w);
  assert.equal(approve().status, 0);
  assert.equal(w.wbc(start()).status, 0);
  assert.equal(w.wbc(["plan", "approve", "--undo", "cart-extras"]).status, 0);
  assert.match(status(), /^spec: draft: shop docs\/specs\/cart\.md$/m);
  w.write("shop.py", "total = 2\n", tree);
  const done = ["done", "--plan", "cart-extras", "--task", "1", "feat: Ship it", ...credit, "--", "shop.py"];
  for (const args of [start(), done]) assert.match(w.wbc(args, tree).stderr, /isn't approved/);
  assert.match(w.wbc(["next"]).stdout, /isn't approved/);
  w.write("docs/specs/cart.md", `${CART}\nAnd more.\n`, tree);
  assert.equal(approve().status, 0);
  assert.equal(w.wbc(done, tree).status, 0);
});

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
  w.write("docs/specs/gone.md", "# Back\n", tree);
  const done = ["done", "--plan", "cart-extras", "--task", "1", "feat: Ship it", ...credit, "--", "docs/specs/gone.md"];
  assert.match(w.wbc(done, tree).stderr, /gone\.md.*agreed/s);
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

test("a task's commit can't change a spec the plan agreed", () => {
  const w = world();
  const { approve, tree } = drafted(w);
  approve();
  w.wbc(start());
  w.write("docs/specs/cart.md", "# Cart\n\nEasier.\n", tree);
  w.write("shop.py", "total = 2\n", tree);
  const done = (...files: string[]) =>
    w.wbc(["done", "--plan", "cart-extras", "--task", "1", "feat: Ship it", ...credit, "--", ...files], tree);
  assert.match(done("shop.py", "docs/specs/cart.md").stderr, /docs\/specs\/cart\.md.*agreed.*`plan` skill/s);
  assert.match(w.wbc(["next"]).stdout, /carry it on, don't redo it: docs\/specs\/cart\.md, shop\.py/);
  assert.equal(done("shop.py").status, 0);
  assert.equal(w.git(["show", "--name-only", "--format=", "HEAD"], tree), "shop.py");
});

test("a later PR is never built without the specs its plan agreed", () => {
  const w = world();
  const second = cart({ id: "02-more", branch: "feat/more" });
  const { approve, folder, tree } = drafted(w, [cart(), second]);
  approve();
  w.sh(`sed -i.bak 's/01-cart-extras: todo/01-cart-extras: committed/' '${folder}/status.md'`);
  const { status, stderr } = w.wbc(start());
  assert.equal(status, 1);
  assert.match(stderr, /docs\/specs\/cart\.md, which cart-extras agreed, isn't on feat\/more.*`base:`/s);
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/cart-extras");
  w.sh(`sed -i.bak 's/^base: main/base: feat\\/cart-extras/' '${folder}/tasks/02-more.md'`);
  assert.equal(w.wbc(start()).status, 0);
});

test("a later PR on the spec as it was before the plan is refused too", () => {
  const w = world();
  w.write("docs/specs/cart.md", "# Cart\n\nOld.\n");
  w.commit("docs: Specify the cart");
  w.git(["push", "-q", "origin", "main"]);
  const { approve, folder } = drafted(w, [cart(), cart({ id: "02-more", branch: "feat/more" })]);
  approve();
  w.sh(`sed -i.bak 's/01-cart-extras: todo/01-cart-extras: committed/' '${folder}/status.md'`);
  assert.match(w.wbc(start()).stderr, /docs\/specs\/cart\.md, which cart-extras agreed, isn't on feat\/more.*`base:`/s);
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
    const { status, stderr } = w.wbc(start());
    assert.equal(status, 0, stderr);
    assert.equal(w.git(["branch", "--show-current"], tree), "feat/more");
    assert.equal(w.read(join(tree, "docs/specs/cart.md")), `${CART}\nLinted.\n`);
    w.write("shop.py", "total = 2\n", tree);
    const done = w.wbc(
      ["done", "--plan", "cart-extras", "--task", "1", "feat: More", ...credit, "--", "shop.py"],
      tree,
    );
    assert.equal(done.status, 0, done.stderr);
    assert.equal(w.git(["show", "--name-only", "--format=", "HEAD"], tree), "docs/specs/cart.md\nshop.py");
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

test("a plan from before specs lived on its branch carries on once begun, and else has them moved first", () => {
  const w = world();
  const specs = { cart: CART };
  const begun = w.plan({ name: "begun", prs: [cart({ state: "building", checks: ["true"] })], specs, old: true });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("docs/specs/cart.md", CART);
  w.write("shop.py", "total = 2\n");
  const { status, stderr } = w.wbc(["done", "feat: Ship it", ...credit, "--", "shop.py"]);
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
