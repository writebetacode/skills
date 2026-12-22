import assert from "node:assert/strict";
import { utimesSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, type PrSpec, snapshot, world } from "../world.ts";

const gifts = (more: Partial<PrSpec> = {}) => cart({ id: "01-gifts", branch: "feat/gifts", ...more });
const halfway = cart({
  state: "building",
  checks: ["true"],
  tasks: cart().tasks.map((task, i) => ({ ...task, criteria: task.criteria.map(([text]) => [text, i === 0]) })),
});

/** Two plans that could be built, one under way on the branch checked out here. */
function two() {
  const w = world();
  w.plan({ name: "cart-extras", prs: [halfway, cart({ id: "02-later", branch: "feat/later" })] });
  const other = w.plan({ name: "gift-cards", prs: [gifts()] });
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("shop.py", "total = 2\n");
  return { ...w, other };
}

test("with several plans and none named, each is listed with how far it's got, and nothing is started", () => {
  const w = two();
  const old = new Date(Date.now() - 3 * 86_400_000);
  w.sh(`find "${w.other}" -exec touch -t 202001010000 {} +`);
  for (const path of ["status.md", "tasks/01-gifts.md"]) utimesSync(join(w.other, path), old, old);
  const before = [...snapshot(w.home), ...snapshot(w.repo)];
  const { status, stdout, stderr } = w.wbc(["next"]);
  assert.equal(status, 4, stderr);
  assert.match(
    stdout,
    /^- cart-extras: PR 1 of 2, being built, 1 of 2 tasks done, uncommitted work, touched (just now|\d minutes? ago), maybe by another session$/m,
  );
  assert.match(stdout, /^- gift-cards: PR 1 of 1, not started, 0 of 2 tasks done, touched 3 days ago$/m);
  assert.match(
    stdout,
    /^Stop: 2 plans .*named by you, not by them.*the branch checked out here says nothing.*`same-page`/s,
  );
  // No command to run beside it: one would invite a guess.
  assert.doesNotMatch(stdout, /^cd /m);
  assert.deepEqual([...snapshot(w.home), ...snapshot(w.repo)], before);
});

test("naming a plan skips the list, by its name or its folder", () => {
  const w = two();
  assert.match(w.wbc(["next", "gift-cards"]).stdout, /^gift-cards, /);
  assert.match(w.wbc(["next", w.other]).stdout, /^gift-cards, /);
  assert.match(w.wbc(["next", "cart-extras"]).stdout, /^cart-extras, PR 1 of 2, task 2 of 2/);
});

test("a plan still being written is mentioned in the list, never offered, and never makes one", () => {
  const w = two();
  w.plan({ name: "loyalty", spec: "draft", prs: [cart({ id: "01-loyalty", branch: "feat/loyalty" })] });
  const { stdout } = w.wbc(["next"]);
  assert.match(stdout, /Still being written, so not to pick: loyalty\./);
  assert.doesNotMatch(stdout, /^(- loyalty|cd .*loyalty)/m);
  const one = world();
  one.plan({ name: "cart-extras", prs: [cart()] });
  one.plan({ name: "loyalty", spec: "draft", prs: [gifts()] });
  assert.match(one.wbc(["next"]).stdout, /^cart-extras, /);
});

test("with only plans still being written, there's nothing to build yet", () => {
  const w = world();
  for (const name of ["loyalty", "gifts"]) w.plan({ name, spec: "draft", prs: [gifts()] });
  const { status, stdout } = w.wbc(["next"]);
  assert.equal(status, 4);
  assert.match(stdout, /still being written/);
  assert.doesNotMatch(stdout, /^cd /m);
});

test("this repo's plans come first, and another's says which repo it's in", () => {
  const w = world();
  w.sh(`git clone -q "${w.top}/origin.git" "${w.top}/web"`);
  w.plan({ name: "a-web", prs: [cart({ repo: join(w.top, "web") })] });
  w.plan({ name: "b-shop", prs: [gifts()] });
  const lines = w
    .wbc(["next"])
    .stdout.split("\n")
    .filter((line) => line.startsWith("- "));
  assert.match(lines[0] ?? "", /^- b-shop: PR 1/);
  assert.match(lines[1] ?? "", /^- a-web: in web, PR 1/);
});

test("a request under way here is meant when no plan could be built, and listed beside one that could", () => {
  const w = world();
  assert.equal(w.wbc(["start", "fix/total", "--criterion", "It adds up", "--check", "true"]).status, 0);
  w.plan({ name: "loyalty", spec: "draft", prs: [gifts()] });
  assert.match(w.wbc(["next"]).stdout, /^total, PR 1 of 1, task 1 of 1/);
  w.plan({ name: "cart-extras", prs: [cart()] });
  assert.match(w.wbc(["next"]).stdout, /^- total \(a request, no plan\): .*\n- cart-extras: /m);
  assert.match(w.wbc(["next", "total"]).stdout, /^total, PR 1 of 1, task 1 of 1/);
});
