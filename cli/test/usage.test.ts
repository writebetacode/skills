import assert from "node:assert/strict";
import { test } from "node:test";
import { parse, UsageError } from "../src/usage.ts";

test("next takes a plan, or none", () => {
  assert.deepEqual(parse(["next"]), { command: "next", plan: undefined });
  assert.deepEqual(parse(["next", "cart-extras"]), { command: "next", plan: "cart-extras" });
});

test("start takes every check and criterion it's given, in order", () => {
  assert.deepEqual(
    parse(["start", "fix/cart", "--criterion", "a", "--check", "x", "--criterion", "b", "--check", "y -z"]),
    {
      command: "start",
      what: "fix/cart",
      checks: ["x", "y -z"],
      criteria: ["a", "b"],
    },
  );
});

test("done tells its message from its files", () => {
  const args = ["done", "feat: Add a cart", "--why", "It sells", "--model", "Haiku", "--", "shop.py", "--odd name.py"];
  assert.deepEqual(parse(args), {
    command: "done",
    changes: true,
    message: "feat: Add a cart",
    why: ["It sells"],
    model: "Haiku",
    files: ["shop.py", "--odd name.py"],
  });
  assert.deepEqual(parse(["done", "--no-changes"]), { command: "done", changes: false });
});

const wrong: [string, string[], RegExp][] = [
  ["nothing", [], /say what to do/],
  ["an unknown command", ["go"], /no `wbc go`/],
  ["an unknown option", ["next", "--all"], /--all/],
  ["two plans", ["next", "a", "b"], /too many: b/],
  ["a start with nothing named", ["start", "--check", "x"], /needs a plan/],
  ["a start with no check", ["start", "fix/cart"], /needs a --check/],
  ["a start with checks and none", ["start", "fix/cart", "--check", "x", "--no-checks"], /no --check/],
  ["a done with no message", ["done", "--model", "Haiku", "--", "a"], /subject/],
  ["a done with no model", ["done", "fix: A", "--", "a"], /--model/],
  ["a done with no files", ["done", "fix: A", "--model", "Haiku"], /files/],
  ["files with nothing changed", ["done", "--no-changes", "--", "a"], /no files/],
  ["files for next", ["next", "--", "a"], /only `wbc done`/],
];
for (const [what, args, why] of wrong) {
  test(`${what} is refused, saying why`, () => {
    assert.throws(
      () => parse(args),
      (error) => error instanceof UsageError && why.test(error.message),
    );
  });
}
