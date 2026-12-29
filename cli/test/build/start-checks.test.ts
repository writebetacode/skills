import assert from "node:assert/strict";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, world } from "../world.ts";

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

test("a plan's file with no `with:` line keeps its checks, and a task's own lines that read like one stay", () => {
  const w = world();
  const how = "In CI's own file:\n\ncheck: npm test\nsetup: npm ci";
  const folder = w.plan({
    name: "cart-extras",
    prs: [cart({ tasks: [{ title: "One", how, criteria: [["It ships", false]] }] })],
  });
  const file = join(folder, "tasks/01-cart-extras.md");
  writeFileSync(file, w.read(file).replace("with: none\n", ""));
  assert.equal(w.wbc(["start", "cart-extras", "--check", "true"]).status, 0);
  assert.match(w.read(file), /^base: main\ncheck: true\n\n## 1\./m);
  assert.ok(w.read(file).includes(how));
  assert.match(w.wbc(["next", "cart-extras"]).stdout, /task 1 of 1/);
});

test("with no origin and a default branch of its own name, follow-up work keeps the base it had", () => {
  const w = world({ origin: false });
  w.git(["branch", "-qm", "main", "trunk"]);
  const start = ["start", "feat/ship", "--criterion", "It ships", "--check", "true"];
  assert.equal(w.wbc(start).status, 0);
  const base = () => /^base: (.*)$/m.exec(w.sh(`cat "$HOME"/.local/state/wbc/*/feat-ship/tasks/*.md`).stdout)?.[1];
  assert.equal(base(), "trunk");
  w.sh(`sed -i.bak 's/: building/: committed/' "$HOME"/.local/state/wbc/*/feat-ship/status.md`);
  assert.equal(w.wbc(start).status, 0);
  assert.equal(base(), "trunk");
  // Made by hand, so nothing says what it was cut from but git.
  w.git(["switch", "-qc", "feat/more"]);
  assert.equal(w.wbc(["start", "feat/more", "--criterion", "More", "--check", "true"]).status, 0);
  assert.match(w.sh(`cat "$HOME"/.local/state/wbc/*/feat-more/tasks/*.md`).stdout, /^base: (trunk|feat\/ship)$/m);
});

test("a vault that can't be written stops a start in a line, with nothing half made", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()] });
  chmodSync(join(folder, "tasks"), 0o555);
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
  chmodSync(join(folder, "tasks"), 0o755);
  assert.equal(status, 1);
  assert.match(stderr, /permission denied/);
  assert.equal(stderr.trim().split("\n").length, 1, stderr);
});

test("a plan whose base is nowhere is told so by the base's name", () => {
  for (const origin of [true, false]) {
    const w = world({ origin });
    w.plan({ name: "cart-extras", prs: [cart({ base: "nowhere" })], specs: { cart: "# Cart\n" } });
    const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "true"]);
    assert.equal(status, 1);
    assert.match(stderr, /^no branch nowhere here( or on origin)?\n$/);
  }
});

test("a check that only reformats a file is refused too, though the user's own diff tool shows no change there", () => {
  const w = world();
  w.git(["config", "--global", "diff.external", "true"]);
  w.plan({ name: "cart-extras", prs: [cart()] });
  const { status, stderr } = w.wbc(["start", "cart-extras", "--check", "echo 'total=1' > shop.py"]);
  assert.equal(status, 1);
  assert.match(stderr, /changed shop\.py/);
});
