import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { lastLine, type PrSpec, snapshot, world } from "../world.ts";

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
const ticked = (more: Partial<PrSpec> = {}) =>
  cart({ tasks: cart().tasks.map((t) => ({ ...t, criteria: t.criteria.map(([text]) => [text, true]) })), ...more });

test("a plan stopped halfway through task 2 of 3 carries on with task 2", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("shop.py", "total = 2\n");
  w.write("tests/test shipping.py", "");
  const { status, stdout, stderr } = w.wbc(["next"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^cart-extras, PR 1 of 1, task 2 of 3, on feat\/cart-extras\n/);
  assert.match(stdout, /## 2\. Shipping\n\nA `shipping` function in `shop\.py`\./);
  assert.match(stdout, /- \[ \] An express order costs 12 to ship/);
  assert.match(stdout, /carry it on, don't redo it: shop\.py, tests\/test shipping\.py\n/);
  assert.ok(stdout.includes(join(folder, "tickets/01-cart-extras.md")), stdout);
  assert.doesNotMatch(stdout, /Ten percent off|One-line summary|No items/);
  assert.match(lastLine(stdout), /^cd .* && .*wbc' done --plan '.*\/plans\/cart-extras' --task 2 '/);
});

test("with nothing uncommitted it doesn't say there's work to carry on", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  const { stdout } = w.wbc(["next"]);
  assert.match(stdout, /task 2 of 3/);
  assert.doesNotMatch(stdout, /carry it on/);
});

test("the plan's own specs are named to read, in the checkout that has them", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()], specs: { cart: "# Cart\n" } });
  const { stdout } = w.wbc(["next"]);
  assert.doesNotMatch(stdout, /carry it on/);
  assert.ok(stdout.includes(join(w.tree("cart-extras"), "docs/specs/cart.md")), stdout);
});

test("a task's code is asked for the way the repo already does it, and a review's fix is checked against that too", () => {
  const shows = (pr: PrSpec) => {
    const w = world();
    w.plan({ name: "cart-extras", prs: [pr] });
    w.git(["switch", "-qc", "feat/cart-extras"]);
    return w.wbc(["next"]).stdout;
  };
  const asked =
    /then the least code that passes, the way the repo already does it \(its rules, helpers, names and places\), and docs in the fewest words that read easily/i;
  assert.match(shows(cart()), asked);
  assert.match(shows(cart()), /Reread this task's diff and cut what its criteria don't need/);
  const stdout = shows(ticked());
  assert.match(stdout, asked);
  assert.match(
    stdout,
    /no test can fail for \(a convention, smaller code, wording\) → the suite passes before and after/,
  );
  assert.match(
    stdout,
    /reread the fix's own diff for anything unlike the repo's rules or code, or more than it needs, and change it/,
  );
});

test("with every task ticked it gives the review, then the stop", () => {
  const w = world();
  const later = cart({ id: "02-gift-cards", title: "feat: Sell gift cards", state: "todo", branch: "feat/gift-cards" });
  const folder = w.plan({ name: "cart-extras", prs: [ticked(), later] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  const review = w.wbc(["next"]).stdout;
  assert.match(review, /every task done/);
  assert.match(review, /`review` skill/);
  assert.match(review, /from main\b/);
  assert.match(review, /feat: Sell gift cards/);
  assert.ok(review.includes(join(folder, "tickets/01-cart-extras.md")), review);
  assert.match(lastLine(review), /wbc' done --plan '.*' --no-changes$/);
  // A finding only the user can settle once ended the work here, with the review never closed.
  assert.match(review, /only the user can settle/);
  assert.match(review, /Findings kept or not, run a command below/);
  assert.match(review, /slower run this repo's own rules ask for once a PR/);
  assert.doesNotMatch(review, /--test/);

  w.sh(`sed -i.bak 's/01-cart-extras: building/01-cart-extras: committed/' '${folder}/status.md'`);
  const stop = w.wbc(["next"]).stdout;
  assert.match(stop, /^cart-extras, PR 1 of 2, reviewed, on feat\/cart-extras\n/);
  assert.match(stop, /Stop/);
  assert.match(stop, /Look it over; say go to carry on\./);
  assert.doesNotMatch(stop, /`review` skill/);
  assert.match(stop, /say go to carry on\."\nYour reply to the user: .*no bold label.*\n\nOn their go.*02-gift-cards/s);
});

test("after a plan's last PR a go leads to opening them", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [ticked({ state: "committed" })] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  assert.match(w.wbc(["next"]).stdout, /On their go.*skills\/build\/finish\.md/s);
});

test("with no origin the stop offers the merge into the default branch", () => {
  const w = world({ origin: false });
  w.plan({ name: "cart-extras", prs: [ticked({ state: "committed" })] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  assert.match(w.wbc(["next"]).stdout, /say go to merge it into `main`\./);
});

test("a PR stacked on a merged one is reviewed from that one's own base", () => {
  const w = world();
  const first = ticked({ state: "merged" });
  w.plan({
    name: "cart-extras",
    prs: [first, ticked({ id: "02-gifts", branch: "feat/gifts", base: "feat/cart-extras" })],
  });
  w.git(["switch", "-qc", "feat/gifts"]);
  assert.match(w.wbc(["next"]).stdout, /from main\b/);
});

test("a PR not started yet is started, once its repo's checks are found", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart({ state: "todo", checks: [] })] });
  const { stdout } = w.wbc(["next"]);
  assert.match(stdout, /not started/);
  assert.match(stdout, /tests?.*formatter.*linter/s);
  assert.match(lastLine(stdout), /wbc' start '.*cart-extras' --setup '<command>' --check '/);
});

test("a PR begun before wbc kept its checks is asked for them", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart({ checks: [] })] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  assert.match(lastLine(w.wbc(["next"]).stdout), /wbc' start '.*cart-extras' --setup '<command>' --check '/);
});

test("with every PR open or merged it goes on to finishing the plan, naming each open one's checkout or how to get it", () => {
  const w = world();
  const open = (id: string) =>
    ticked({ id, branch: `feat/${id}`, state: `open https://github.com/acme/shop/pull/${id.slice(1, 2)}` });
  w.plan({ name: "cart-extras", prs: [ticked({ id: "00-over", state: "merged" }), open("01-a"), open("02-b")] });
  for (const branch of ["feat/01-a", "feat/02-b"]) w.git(["branch", branch]);
  const line = (stdout: string, id: string) => stdout.split("\n").find((each) => each.startsWith(`- ${id}:`)) ?? "";
  const { status, stdout } = w.wbc(["next"]);
  assert.equal(status, 0);
  assert.match(stdout, /skills\/build\/finish\.md/);
  assert.equal(line(stdout, "00-over"), "");
  // Out nowhere: a checkout of its own, whatever the others have.
  const get = /`(.* branch checkout .*)`/.exec(line(stdout, "01-a"))?.[1] ?? "";
  assert.equal(w.sh(get).status, 0, get);
  const then = w.wbc(["next"]).stdout;
  assert.ok(line(then, "01-a").endsWith(`, feat/01-a, in ${w.tree("cart-extras", "01-a")}`), then);
  assert.match(line(then, "02-b"), /checked out nowhere: `.* branch checkout '.*cart-extras' 02-b` gives it one$/);
  assert.equal(w.git(["branch", "--show-current"]), "main");
});

test("asking changes nothing, however often", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.plan({ name: "cart-extras", prs: [cart()], specs: { cart: "# Cart\n" } });
  w.write("shop.py", "total = 2\n");
  const before = [...snapshot(w.home), ...snapshot(w.repo)];
  const answers = [1, 2, 3].map(() => w.wbc(["next"]).stdout);
  assert.match(answers[0] ?? "", /task 2 of 3/);
  assert.equal(new Set(answers).size, 1);
  assert.deepEqual([...snapshot(w.home), ...snapshot(w.repo)], before);
});

test("a plan that isn't approved goes back to planning", () => {
  const w = world();
  const folder = w.plan({ name: "cart-extras", spec: "draft", prs: [cart({ state: "todo" })] });
  const { status, stdout } = w.wbc(["next"]);
  assert.equal(status, 0);
  assert.match(stdout, /isn't approved/);
  assert.match(stdout, /`plan` skill/);
  assert.ok(stdout.includes(folder));
  assert.doesNotMatch(stdout, /wbc' (start|done)/);
});

test("a checkout halfway through a rebase is said to be, by next and done alike", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.wbc(["start", "cart-extras", "--check", "true"]);
  const tree = w.tree("cart-extras");
  w.write("shop.py", "total = 2\n", tree);
  w.commit("feat: Two", tree);
  w.write("shop.py", "total = 3\n");
  w.git(["commit", "-qam", "feat: Three"]);
  w.sh("git rebase main", tree);
  const { stdout } = w.wbc(["next", "cart-extras"]);
  assert.match(stdout, /^cart-extras, PR 1 of 1, halfway through a rebase, on feat\/cart-extras\n/);
  const done = [
    "done",
    "--plan",
    "cart-extras",
    "--task",
    "2",
    "--no-test",
    "feat: Two",
    "--model",
    "X",
    "--",
    "shop.py",
  ];
  assert.match(w.wbc(done, tree).stderr, /halfway through a rebase/);
});
