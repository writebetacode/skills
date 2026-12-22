import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, world } from "./world.ts";

test("starting a PR gives it its branch and specs, keeps its checks, and gives the first task", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()], specs: { cart: "# Cart\n\nWhat an order costs.\n" } });
  const { status, stdout, stderr } = w.wbc([
    "start",
    "cart-extras",
    "--check",
    "test -f shop.py",
    "--check",
    "echo 'a b'",
  ]);
  assert.equal(status, 0, stderr);
  const tree = w.tree("cart-extras");
  assert.equal(w.git(["branch", "--show-current"], tree), "feat/cart-extras");
  assert.equal(w.read(join(tree, "docs/specs/cart.md")), "# Cart\n\nWhat an order costs.\n");
  assert.match(w.read(join(folder, "status.md")), /^- 01-cart-extras: building$/m);
  assert.match(
    w.read(join(folder, "tasks/01-cart-extras.md")),
    /^with: none\ncheck: test -f shop\.py\ncheck: echo 'a b'\n\n## 1\. /m,
  );
  assert.match(stdout, /^cart-extras, PR 1 of 1, task 1 of 2, on feat\/cart-extras\n/m);
  // The next session finds them kept.
  assert.match(w.wbc(["next"]).stdout, /task 1 of 2/);
});

test("a spec someone else changed since sends the plan back to be revised", () => {
  const w = world();
  w.write("docs/specs/cart.md", "# Cart\n");
  w.commit("docs: Specify the cart");
  w.git(["push", "-q", "origin", "main"]);
  w.plan({ name: "cart-extras", prs: [cart()], specs: { cart: "# Cart\n\nOurs.\n" } });
  w.write("docs/specs/cart.md", "# Cart\n\nTheirs.\n");
  w.commit("docs: Change the cart");
  w.git(["push", "-q", "origin", "main"]);
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
  assert.equal(status, 1);
  assert.match(stderr, /docs\/specs\/cart\.md: main changed it/);
  assert.match(stderr, /`plan` skill.*revise/s);
  assert.equal(w.git(["branch", "--show-current"]), "main");
  assert.equal(w.git(["branch", "--list", "feat/*"]), "");
  assert.equal(existsSync(w.tree("cart-extras")), false);
  assert.equal(w.read(join(w.repo, "docs/specs/cart.md")), "# Cart\n\nTheirs.\n");
});

test("a stacked PR is cut from the one below it, or from its base once that merged", () => {
  for (const [state, from] of [
    ["committed", "feat/below"],
    ["merged", "origin/main"],
  ] as const) {
    const w = world();
    const below = cart({ id: "01-below", branch: "feat/below", state, checks: ["true"] });
    w.plan({ name: "cart-extras", prs: [below, cart({ id: "02-above", branch: "feat/above", base: "feat/below" })] });
    w.git(["switch", "-qc", "feat/below"]);
    w.write("below.py", "");
    w.commit("feat: Go below");
    const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
    assert.equal(status, 0, stderr);
    assert.equal(w.git(["branch", "--show-current"]), "feat/above");
    assert.equal(w.git(["rev-parse", "HEAD"]), w.git(["rev-parse", from]));
  }
});

test("a branch already there but not checked out stops the start, saying how to use it", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["branch", "feat/cart-extras"]);
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
  assert.equal(status, 1);
  assert.match(stderr, /feat\/cart-extras already exists/);
  assert.equal(w.git(["branch", "--list", "feat/*"]).trim(), "feat/cart-extras");
  const [, command = ""] = /`(git -C .*?)`/.exec(stderr) ?? [];
  assert.equal(w.sh(command).status, 0, command);
  assert.equal(w.wbc(["start", "cart-extras", "--check", "true"]).status, 0);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras")), "feat/cart-extras");
});

test("work meant for the branch checked out starts on it, its commits and changes kept", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()], specs: { cart: "# Cart\n" } });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("before.py", "");
  w.commit("feat: Come before");
  const head = w.git(["rev-parse", "HEAD"]);
  w.write("shop.py", "total = 2\n");
  const { status, stdout, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /task 1 of 2/);
  assert.match(w.read(join(folder, "status.md")), /01-cart-extras: building/);
  assert.equal(w.read(join(w.repo, "docs/specs/cart.md")), "# Cart\n");
  assert.equal(w.git(["rev-parse", "HEAD"]), head);
  assert.equal(w.read(join(w.repo, "shop.py")), "total = 2\n");
});

test("a plan that isn't approved, or has nothing left to start, isn't started", () => {
  const w = world();
  w.plan({ name: "draft", spec: "draft", prs: [cart()] });
  w.plan({ name: "over", prs: [cart({ state: "merged" })] });
  assert.match(w.wbc(["start", "draft", "--check", "true"]).stderr, /isn't approved/);
  assert.match(w.wbc(["start", "over", "--check", "true"]).stderr, /no PR left to start/);
  assert.equal(w.git(["branch", "--list", "feat/*"]), "");
});

test("a request needs its criteria, and a plan takes none", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  assert.equal(w.wbc(["start", "fix/total", "--check", "true"]).status, 2);
  assert.equal(w.wbc(["start", "cart-extras", "--criterion", "x", "--check", "true"]).status, 2);
  assert.equal(w.wbc(["start", "nope", "--check", "true"]).status, 1);
});

test("what lint can't fix in the plan's specs is given to fix first", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()], specs: { cart: "# Cart\n\nBAD line\n" } });
  const { status, stdout, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^Fix first.*\n.*docs\/specs\/cart\.md.*BAD line/m);
  assert.match(stdout, /task 1 of 2/);
});
