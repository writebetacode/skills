import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, world } from "./world.ts";

for (const [what, check, says] of [
  ["fails", "echo broken; exit 1", /broken/],
  ["can't run", "no-such-tool --check", /no-such-tool/],
] as const) {
  test(`a check that ${what} before anything has changed stops the start, keeping its checkout to go on in`, () => {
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
    assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras")), "feat/cart-extras");
    assert.equal(existsSync(join(w.tree("cart-extras"), "docs")), false);
    assert.equal(w.read(join(folder, "tasks/01-cart-extras.md")), before);
    assert.match(w.read(join(folder, "status.md")), /01-cart-extras: todo/);
    assert.equal(w.wbc(["start", "cart-extras", "--check", "true"]).status, 0);
  });
}

test("a check failing beside uncommitted work says that may be why, and leaves the work as it was", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("shop.py", "total = 2\n");
  w.write("new.py", "");
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "grep -q 1 shop.py"]);
  assert.equal(status, 1);
  assert.match(stderr, /Uncommitted changes may be the cause: shop\.py/);
  assert.equal(w.git(["status", "--porcelain"]), " M shop.py\n?? new.py");
  assert.equal(w.read(join(w.repo, "shop.py")), "total = 2\n");
});

test("a check that rewrites files is refused for the form that only checks", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "echo 'total = 3' > shop.py"]);
  assert.equal(status, 1);
  assert.match(stderr, /changed shop\.py/);
  assert.equal(w.git(["status", "--porcelain"]), "");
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
  assert.ok(stdout.endsWith(w.wbc(["next"]).stdout), stdout);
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
