import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { cart, type PrSpec, world } from "../world.ts";
import { credit, drafted } from "./specs.ts";

const part = (n: number, more: Partial<PrSpec> = {}) =>
  cart({ id: `0${n}-part`, title: `feat: Part ${n}`, branch: `feat/part-${n}`, ...more });
const URL = "https://github.com/acme/shop/pull/7";
const link = (n: number) => `[0${n}-part](tickets/0${n}-part.md)`;

/** A plan's note as `wbc vault new` leaves it, with a list someone wrote by hand and a line of the user's own. */
const NOTE = `---
type: plan
status: active
repos: []
updated: 2026-11-03
---

A plan.

## Files

- [[a-finding]]

## Branches

- \`feat/old-name\`

## My notes

## Branches

- mine
`;

/** What the plan's own note says under its Branches heading. */
const listed = (note: string) => note.split("## Branches\n")[1]?.split("\n## ")[0]?.trim();

test("approving lists the PRs in the plan's note, in order: what each comes from, needs and can be built beside", () => {
  const w = world();
  const { approve, folder } = drafted(w, [
    part(1, { needs: "none" }),
    part(2, { base: "feat/part-1", needs: "01", cli: "agy" }),
    part(3, { base: "feat/part-1", needs: "none" }),
    part(4, { base: "feat/part-2", needs: "02, 03" }),
  ]);
  const file = join(folder, "cart-extras.md");
  w.write("cart-extras.md", NOTE, folder);
  const { status, stderr } = approve();
  assert.equal(status, 0, stderr);
  const note = w.read(file);
  assert.equal(
    listed(note),
    [
      `1. ${link(1)}: \`feat/part-1\` from \`main\`, needs nothing, beside ${link(3)}`,
      `2. ${link(2)}: \`feat/part-2\` from \`feat/part-1\`, needs ${link(1)}, beside ${link(3)}`,
      `3. ${link(3)}: \`feat/part-3\` from \`feat/part-1\`, needs nothing, beside ${link(1)} and ${link(2)}`,
      `4. ${link(4)}: \`feat/part-4\` from \`feat/part-2\`, needs ${link(2)} and ${link(3)}`,
    ].join("\n"),
  );
  const [before = "", after = ""] = NOTE.split("- `feat/old-name`\n");
  assert.ok(note.startsWith(before) && note.endsWith(after), note);
});

test("a note with no Branches heading gets one, above the user's own notes", () => {
  const w = world();
  const { approve, folder } = drafted(w, [part(1)]);
  w.write("cart-extras.md", "---\ntype: plan\nstatus: active\n---\n\nA plan.\n\n## My notes\n\nMine.\n", folder);
  assert.equal(approve().status, 0);
  assert.match(
    w.read(join(folder, "cart-extras.md")),
    /A plan\.\n\n## Branches\n\n1\. .* from `main`, needs nothing\n\n## My notes\n\nMine\.\n$/,
  );
});

test("the order asked for says where each PR stands too, its link once it's open, and changes nothing", () => {
  const w = world();
  const folder = w.plan({
    name: "cart-extras",
    prs: [
      part(1, { state: "merged", needs: "none" }),
      part(2, { state: `open ${URL}`, base: "feat/part-1", needs: "01" }),
      part(3, { state: "building", needs: "none", cli: "agy" }),
      // An older plan's, with no `needs:` line, goes by its base.
      part(4, { base: "feat/part-2" }),
    ],
  });
  const files = ["status.md", "cart-extras.md"].map((name) => join(folder, name));
  const before = files.map(w.read);
  const { status, stdout, stderr } = w.wbc(["plan", "order", "cart-extras"]);
  assert.equal(status, 0, stderr);
  assert.deepEqual(stdout.trimEnd().split("\n"), [
    "1. 01-part: feat/part-1 from main, needs nothing, beside 03-part: merged",
    // What it was stacked on has merged, so it comes from there now.
    `2. 02-part: feat/part-2 from main, needs 01-part, beside 03-part: open ${URL}`,
    "3. 03-part: feat/part-3 from main, needs nothing, beside 01-part and 02-part and 04-part, for agy: building",
    "4. 04-part: feat/part-4 from feat/part-2, needs 02-part, beside 03-part: todo",
  ]);
  assert.deepEqual(files.map(w.read), before);
});

test("a plan with a PR that needs a later one, or one that isn't there, isn't approved, and every such line is named", () => {
  const w = world();
  const { approve, folder, tree, status } = drafted(w, [
    part(1, { needs: "02" }),
    part(2, { base: "feat/part-3", needs: "none" }),
    part(3, { needs: "07, 01" }),
  ]);
  const note = w.read(join(folder, "cart-extras.md"));
  const head = w.git(["rev-parse", "HEAD"], tree);
  const refused = approve();
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /tasks\/01-part\.md, `needs:`: 02-part comes after it/);
  assert.match(refused.stderr, /tasks\/02-part\.md, `base:`: feat\/part-3 is 03-part's, which comes after it/);
  assert.match(refused.stderr, /tasks\/03-part\.md, `needs:`: no PR 07 in the plan, only: 01-part, 02-part, 03-part/);
  assert.equal(w.git(["rev-parse", "HEAD"], tree), head);
  assert.match(status(), /^spec: draft/m);
  assert.equal(w.read(join(folder, "cart-extras.md")), note);
});

test("a PR already begun isn't held to it when its plan is approved again", () => {
  const w = world();
  const { approve, folder } = drafted(w, [part(1, { needs: "none" }), part(2, { needs: "01" })]);
  w.write("tasks/01-part.md", w.read(join(folder, "tasks/01-part.md")).replace("needs: none", "needs: 02"), folder);
  assert.equal(approve().status, 1);
  w.write("status.md", w.read(join(folder, "status.md")).replace("01-part: todo", "01-part: building"), folder);
  const again = approve();
  assert.equal(again.status, 0, again.stderr);
});

test("a PR given its ticket has its new branch put in the plan's note", () => {
  const w = world();
  const { approve, folder, tree } = drafted(w, [part(1), part(2, { base: "feat/part-1", needs: "01" })]);
  assert.equal(approve().status, 0);
  for (const id of ["01-part", "02-part"]) {
    const file = `tasks/${id}.md`;
    w.write(file, w.read(join(folder, file)).replace("feat/part-1", "feat/7-part-1"), folder);
  }
  w.git(["branch", "-m", "feat/part-1", "feat/7-part-1"], tree);
  const { status, stdout, stderr } = w.wbc(["plan", "mark", "cart-extras", "01-part", "ticket", "#7"]);
  assert.equal(status, 0, stderr);
  assert.equal(stdout, "cart-extras: 01-part (#7): todo\n");
  assert.equal(
    listed(w.read(join(folder, "cart-extras.md"))),
    [
      `1. ${link(1)}: \`feat/7-part-1\` from \`main\`, needs nothing`,
      `2. ${link(2)}: \`feat/part-2\` from \`feat/7-part-1\`, needs ${link(1)}`,
    ].join("\n"),
  );
  assert.equal(w.wbc(["plan", "approve", "cart-extras", ...credit], tree).status, 1);
});
