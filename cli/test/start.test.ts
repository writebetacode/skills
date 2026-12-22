import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type PrSpec, world } from "./world.ts";

const cart = (more: Partial<PrSpec> = {}): PrSpec => ({
  id: "01-cart-extras",
  title: "feat: Reward bigger orders",
  state: "todo",
  branch: "feat/cart-extras",
  tasks: [
    { title: "Shipping", criteria: [["An order of 50 or more ships free", false]] },
    { title: "One-line summary", criteria: [["The summary of an empty order reads `No items`", false]] },
  ],
  ...more,
});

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
  assert.equal(w.git(["branch", "--show-current"]), "feat/cart-extras");
  assert.equal(w.read(join(w.repo, "docs/specs/cart.md")), "# Cart\n\nWhat an order costs.\n");
  assert.match(w.read(join(folder, "status.md")), /^- 01-cart-extras: building$/m);
  assert.match(
    w.read(join(folder, "tasks/01-cart-extras.md")),
    /^with: none\ncheck: test -f shop\.py\ncheck: echo 'a b'\n\n## 1\. /m,
  );
  assert.match(stdout, /^cart-extras, PR 1 of 1, task 1 of 2, on feat\/cart-extras\n/);
  // The next session finds them kept.
  assert.match(w.wbc(["next"]).stdout, /task 1 of 2/);
});

for (const [what, check, says] of [
  ["fails", "echo broken; exit 1", /broken/],
  ["can't run", "no-such-tool --check", /no-such-tool/],
] as const) {
  test(`a check that ${what} before anything has changed stops the start and leaves no branch`, () => {
    const w = world();
    const folder = w.plan({ name: "cart-extras", prs: [cart()], specs: { cart: "# Cart\n" } });
    w.git(["switch", "-qc", "somewhere"]);
    const before = w.read(join(folder, "tasks/01-cart-extras.md"));
    const { status, stdout, stderr } = w.wbc(["start", "cart-extras", "--check", "true", "--check", check]);
    assert.equal(status, 1);
    assert.equal(stdout, "");
    assert.ok(stderr.includes(check), stderr);
    assert.match(stderr, says);
    assert.doesNotMatch(stderr, /uncommitted/);
    assert.equal(w.git(["branch", "--show-current"]), "somewhere");
    assert.equal(w.git(["branch", "--list", "feat/*"]), "");
    assert.equal(existsSync(join(w.repo, "docs")), false);
    assert.equal(w.read(join(folder, "tasks/01-cart-extras.md")), before);
    assert.match(w.read(join(folder, "status.md")), /01-cart-extras: todo/);
  });
}

test("a check failing beside uncommitted work says that may be why, and leaves the work as it was", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.write("shop.py", "total = 2\n");
  w.write("new.py", "");
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "grep -q 1 shop.py"]);
  assert.equal(status, 1);
  assert.match(stderr, /Uncommitted changes may be the cause: shop\.py/);
  assert.equal(w.git(["branch", "--show-current"]), "main");
  assert.equal(w.git(["status", "--porcelain"]), " M shop.py\n?? new.py");
  assert.equal(w.read(join(w.repo, "shop.py")), "total = 2\n");
});

test("a check that rewrites files is refused for the form that only checks", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "echo 'total = 3' > shop.py"]);
  assert.equal(status, 1);
  assert.match(stderr, /changed shop\.py/);
  assert.equal(w.git(["branch", "--list", "feat/*"]), "");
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

test("a PR already begun only has its checks kept, whatever its leftover work does to them", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart({ state: "building" })] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("shop.py", "total = 2\n");
  const { status, stdout, stderr } = w.wbc(["start", "cart-extras", "--check", "grep -q 1 shop.py"]);
  assert.equal(status, 0, stderr);
  assert.match(w.read(join(folder, "tasks/01-cart-extras.md")), /^check: grep -q 1 shop\.py$/m);
  assert.match(stdout, /task 1 of 2/);
  assert.match(stdout, /carry it on, don't redo it: shop\.py/);
  // One that can't run at all is still a wrong command.
  assert.match(w.wbc(["start", "cart-extras", "--check", "no-such-tool"]).stderr, /no-such-tool/);
});

test("checks given again replace the ones kept", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart({ state: "building", checks: ["old"] })] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  assert.equal(w.wbc(["start", "cart-extras", "--check", "true"]).status, 0);
  assert.deepEqual(w.read(join(folder, "tasks/01-cart-extras.md")).match(/^check: .*$/gm), ["check: true"]);
});

test("a branch already there but not checked out stops the start, saying how to use it", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["branch", "feat/cart-extras"]);
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
  assert.equal(status, 1);
  assert.match(stderr, /feat\/cart-extras already exists/);
  assert.match(stderr, /git switch feat\/cart-extras/);
  assert.equal(w.git(["branch", "--list", "feat/*"]).trim(), "feat/cart-extras");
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

test("a check that fails on a branch that was there already leaves that branch alone", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  assert.equal(w.wbc(["start", "cart-extras", "--check", "false"]).status, 1);
  assert.equal(w.git(["branch", "--show-current"]), "feat/cart-extras");
});

test("a repo with no checks yet starts only when told so, and takes them once they're there", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()] });
  assert.match(w.wbc(["start", "cart-extras"]).stderr, /--no-checks/);
  const { status, stdout, stderr } = w.wbc(["start", "cart-extras", "--no-checks"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /task 1 of 2/);
  assert.match(stdout, /no checks/i);
  assert.match(stdout, /wbc' start '.*\/plans\/cart-extras' --check '<command>'`/);
  assert.equal(w.wbc(["next"]).stdout, stdout);
  const kept = w.wbc(["start", "cart-extras", "--check", "true"]).stdout;
  assert.doesNotMatch(kept, /no checks/i);
  assert.deepEqual(w.read(join(folder, "tasks/01-cart-extras.md")).match(/^check: .*$/gm), ["check: true"]);
});

test("a failing check that's only a placeholder is told apart from a broken one", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  const { stderr } = w.wbc(["start", "cart-extras", "--check", "echo 'no test specified'; exit 1"]);
  assert.match(stderr, /placeholder/);
  assert.match(stderr, /--no-checks/);
  assert.doesNotMatch(stderr, /could never pass/);
});

test("a PR already begun refuses a check that rewrites files, and keeps none", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart({ state: "building" })] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "echo 'total = 3' > shop.py"]);
  assert.equal(status, 1);
  assert.match(stderr, /changed shop\.py/);
  assert.doesNotMatch(w.read(join(folder, "tasks/01-cart-extras.md")), /^check: /m);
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
  assert.match(stdout, /^Fix first.*\n.*docs\/specs\/cart\.md.*BAD line/);
  assert.match(stdout, /task 1 of 2/);
});
