import assert from "node:assert/strict";
import { test } from "node:test";
import { lastLine, type PrSpec, world } from "../world.ts";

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

test("each step's last line is a command that runs as printed, in a plain shell", () => {
  const states: Record<string, PrSpec> = {
    task: cart(),
    review: ticked(),
    stop: ticked({ state: "committed" }),
    start: cart({ state: "todo" }),
    checks: cart({ checks: [] }),
    finish: ticked({ state: "merged" }),
  };
  for (const [name, pr] of Object.entries(states)) {
    const w = world();
    w.plan({ name: "cart-extras", prs: [pr] });
    if (name !== "start") w.git(["switch", "-qc", "feat/cart-extras"]);
    const step = w.wbc(["next"]);
    assert.equal(step.status, 0, `${name}: ${step.stderr}`);
    const { status, stderr } = w.sh(lastLine(step.stdout));
    assert.ok(status === 0 || status === 1, `${name}: exit ${status}: ${lastLine(step.stdout)}\n${stderr}`);
  }
});
