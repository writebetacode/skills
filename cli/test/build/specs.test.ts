import assert from "node:assert/strict";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, world } from "../world.ts";
import { CART, credit, drafted, elsewhere, start } from "./specs.ts";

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
  const webTree = join(realpathSync(web), ".worktrees/cart-extras-02-web");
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

test("a spec with a comma in its name is the plan's from its approval to the task that takes it away", () => {
  const w = world();
  const { status, approve, tree } = drafted(w);
  const [comma, quote, at] = ["docs/specs/cart, and gifts.md", '"old", cart.md', "docs/specs/cart@2 (new).md"];
  for (const path of [comma, quote, at]) w.write(path, CART, tree);
  assert.equal(approve("docs/specs/cart.md", comma, quote, at).status, 0);
  // Changed again, it knows the ones that aren't named this time.
  w.wbc(["plan", "approve", "--undo", "cart-extras"]);
  w.write("docs/specs/cart.md", `${CART}\nMore.\n`, tree);
  assert.equal(approve().status, 0);
  const said = `shop "${comma}", shop "\\"old\\", cart.md", shop ${at}`;
  assert.ok(status().includes(`: ${said}, shop docs/specs/cart.md\n`), status());
  const { status: code, stderr } = w.wbc(start());
  assert.equal(code, 0, stderr);
  w.git(["rm", "-q", comma], tree);
  const done = w.wbc(["done", "feat: Drop gifts", "--no-test", ...credit, "--", comma], tree);
  assert.equal(done.status, 0, done.stderr);
  assert.ok(status().includes(`: ${said.replace(", shop", " (deleted), shop")}, shop docs/specs/cart.md\n`), status());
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
  const done = [
    "done",
    "--plan",
    "cart-extras",
    "--task",
    "1",
    "feat: Ship it",
    ...credit,
    "--no-test",
    "--",
    "shop.py",
  ];
  for (const args of [start(), done]) assert.match(w.wbc(args, tree).stderr, /isn't approved/);
  assert.match(w.wbc(["next"]).stdout, /isn't approved/);
  w.write("docs/specs/cart.md", `${CART}\nAnd more.\n`, tree);
  assert.equal(approve().status, 0);
  assert.equal(w.wbc(done, tree).status, 0);
});

test("a plan opens on a default branch just renamed", () => {
  const w = world();
  const origin = join(w.top, "origin.git");
  w.git(["branch", "-m", "main", "trunk"], origin);
  w.git(["symbolic-ref", "HEAD", "refs/heads/trunk"], origin);
  const folder = w.plan({ name: "cart-extras", spec: "draft", prs: [cart({ base: "trunk" })] });
  const { status, stderr } = w.wbc(["plan", "open", folder]);
  assert.equal(status, 0, stderr);
});
