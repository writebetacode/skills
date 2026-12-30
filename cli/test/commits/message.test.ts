import assert from "node:assert/strict";
import { test } from "node:test";
import { format, type Message } from "../../src/commits/message.ts";
import { Refused } from "../../src/shell.ts";
import { world } from "../world.ts";

const good: Message = { message: "feat: Ship", why: ["It sells"], model: "Claude Haiku 5.5" };
const long = "x".repeat(81);
const wrong: [what: string, message: Partial<Message>, says: RegExp][] = [
  ["no type", { message: "Ship big orders free" }, /<type>: <Summary>/],
  ["a made-up type", { message: "feature: Ship" }, /feature isn't a type/],
  ["a summary with no capital", { message: "feat: ship" }, /capital/],
  ["a subject too long", { message: `feat: S${long}` }, /88 characters.*80/],
  ["a ticket that isn't the branch's", { message: "feat(ABC-1): Ship" }, /drop \(ABC-1\)/],
  ["a breaking change that says nothing of it", { message: "feat!: Ship", why: [] }, /what breaks/],
  ["a why too long", { why: [long] }, /81 characters.*80/],
  ["a why of two lines", { why: ["a\nb"] }, /one line/],
  ["too many whys", { why: ["a", "b", "c", "d", "e", "f"] }, /6 whys.*5/],
  ["a model never filled in", { model: "<your model>" }, /--model/],
  ["a model with an address", { model: "Claude noreply@example.com" }, /--model/],
  ["an effort never filled in", { effort: "<level>" }, /--effort/],
];
const { repo } = world();
for (const [what, message, says] of wrong) {
  test(`${what} is refused with what to fix`, () => {
    assert.throws(
      () => format({ ...good, ...message }, repo),
      (error) => error instanceof Refused && says.test(error.message),
    );
  });
}

test("a release's commit is written its own way, on any branch", () => {
  const { subject, text } = format({ message: "chore(release): v1.3.0", why: [], model: "Claude Haiku 5.5" }, repo);
  assert.equal(subject, "chore(release): v1.3.0");
  assert.match(text, /^chore\(release\): v1\.3\.0\n\nCo-Authored-By: /);
  assert.throws(() => format({ ...good, message: "feat(release): v1.3.0" }, repo), /drop \(release\)/);
});

test("everything wrong is said at once", () => {
  assert.throws(
    () => format({ message: "feature: ship", why: [long], model: "<you>" }, repo),
    (error) => error instanceof Refused && error.message.split("\n- ").length === 5,
  );
});

test("a message with no why and no effort holds only the rest", () => {
  const { text } = format({ message: "docs: Say it", why: [], model: "Haiku" }, repo);
  assert.match(text, /^docs: Say it\n\nCo-Authored-By: Haiku \(\d{4}-\d\d-\d\d\)$/);
});
