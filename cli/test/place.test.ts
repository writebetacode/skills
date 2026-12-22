import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { lastLine, type PrSpec, world } from "./world.ts";

const cart = (more: Partial<PrSpec> = {}): PrSpec => ({
  id: "01-cart-extras",
  title: "feat: Reward bigger orders",
  state: "building",
  branch: "feat/cart-extras",
  checks: ["true"],
  tasks: [
    { title: "Ten percent off", criteria: [["An order over 100 costs 10% less", true]] },
    {
      title: "Shipping",
      how: "A `shipping` function in `shop.py`.",
      criteria: [
        ["An order of 50 or more ships free", true],
        ["An express order costs 12 to ship", false],
      ],
    },
    { title: "One-line summary", criteria: [["The summary of an empty order reads `No items`", false]] },
  ],
  ...more,
});

test("with several plans and none named they're listed", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart({ state: "todo" })] });
  w.plan({ name: "gift-cards", prs: [cart({ id: "01-gifts", state: "todo", branch: "feat/gifts" })] });
  const { status, stdout, stderr } = w.wbc(["next"]);
  assert.equal(status, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /cart-extras/);
  assert.match(stderr, /gift-cards/);
  assert.match(w.wbc(["next", "gift-cards"]).stdout, /^gift-cards, /);
  assert.match(w.wbc(["next", join(w.vault, "plans/gift-cards")]).stdout, /^gift-cards, /);
});

test("with several plans the one whose branch is checked out is meant", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.plan({ name: "gift-cards", prs: [cart({ id: "01-gifts", branch: "feat/gifts" })] });
  w.git(["switch", "-qc", "feat/gifts"]);
  assert.match(w.wbc(["next"]).stdout, /^gift-cards, /);
});

test("with no plan it says so, and how a request starts", () => {
  for (const vault of [true, false]) {
    const { status, stderr } = world({ vault }).wbc(["next"]);
    assert.equal(status, 1);
    assert.match(stderr, /no plan/);
    assert.match(lastLine(stderr), /wbc' start /);
  }
});

test("a plan nobody has is refused by name", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  const { status, stderr } = w.wbc(["next", "nope"]);
  assert.equal(status, 1);
  assert.match(stderr, /no active plan called nope.*cart-extras/s);
});

test("on another branch the step is to switch to the PR's", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["branch", "feat/cart-extras"]);
  const { stdout } = w.wbc(["next"]);
  assert.match(lastLine(stdout), /git switch feat\/cart-extras && .*wbc' next /);
  const then = w.sh(lastLine(stdout));
  assert.equal(then.status, 0, then.stderr);
  assert.match(then.stdout, /task 2 of 3, on feat\/cart-extras/);
});

test("from another repo it names the PR's own first, and its commands work from there", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("shop.py", "total = 2\n");
  const { stdout } = w.wbc(["next"], w.home);
  assert.ok(stdout.split("\n")[1]?.includes(w.repo), stdout);
  assert.match(stdout, /carry it on, don't redo it: shop\.py\n/);
  assert.ok(lastLine(stdout).startsWith(`cd '${w.repo}' && `), stdout);
});

test("in a worktree of the PR's repo it works there", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  const tree = join(w.top, "a tree");
  w.git(["worktree", "add", "-q", "-b", "feat/cart-extras", tree]);
  const { stdout } = w.wbc(["next"], tree);
  assert.match(stdout, /task 2 of 3/);
  assert.doesNotMatch(lastLine(stdout), /^cd /);
});

/** A plan as it is while it's being written: its note, and no status.md yet. */
function beingWritten(w: ReturnType<typeof world>, name: string) {
  w.write(`plans/${name}/${name}.md`, "---\ntype: plan\nstatus: active\nrepos: []\n---\n\nA plan.\n", w.vault);
}

test("a plan still being written stops nothing else, and named, says what it lacks", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  beingWritten(w, "gift-cards");
  assert.match(w.wbc(["next"]).stdout, /not checked out/, "the only one that can be built");
  w.git(["switch", "-qc", "feat/cart-extras"]);
  assert.match(w.wbc(["next"]).stdout, /^cart-extras, PR 1 of 1, task 2 of 3/);
  w.write("shop.py", "total = 2\n");
  const { status, stderr } = w.wbc(["done", "feat: Ship express", "--model", "m", "--", "shop.py"]);
  assert.equal(status, 0, stderr);
  assert.match(w.wbc(["next", "gift-cards"]).stderr, /gift-cards.*still being written/s);
});

test("with two places on one branch, the one being built is meant", () => {
  const w = world();
  const pr = { branch: "feat/session", checks: ["true"] };
  w.plan({ name: "a-earlier", prs: [cart({ ...pr, id: "01-a", state: "committed" })] });
  w.plan({ name: "b-follow-up", prs: [cart({ ...pr, id: "01-b" })] });
  w.plan({ name: "c-earlier", prs: [cart({ ...pr, id: "01-c", state: "committed" })] });
  w.git(["switch", "-qc", "feat/session"]);
  assert.match(w.wbc(["next"]).stdout, /^b-follow-up, /);
});
