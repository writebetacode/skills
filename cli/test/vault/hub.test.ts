import assert from "node:assert/strict";
import { chmodSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { changeHub } from "../../src/vault/history.ts";
import { isBareEvent, lostLines, opensLikeEvent } from "../../src/vault/lines.ts";
import { savingWorld, shop } from "./saving.ts";
import { today } from "./vault.ts";

const OLD = "- Totals round down, [[2026-11-02]]";
const EVENT = '- "feat: Add tills" merged, https://github.com/acme/shop/pull/3, [[2026-11-03]]';

test("a line that leaves a hub is word for word in its history, linked from the hub, under the day it left", () => {
  const w = savingWorld(shop([OLD, EVENT]));
  assert.equal(w.save([], "## shop\n~ Totals round => Totals round half-up\n").status, 0);
  const history = w.text("history/shop history.md");
  assert.match(history, /^---\ntype: history\nabout:\n {2}- "\[\[shop\]\]"\n/);
  assert.ok(history.includes(`## Lines\n\n### ${today}\n\n${OLD}\n${EVENT}\n\n## My notes\n`), history);
  const hub = w.text("repos/shop.md");
  assert.match(hub, /\n## Records\n\n!\[\[Hub\.base\]\]\n\nWhat it used to say: \[\[shop history\]\]\n\n## My notes\n/);
  // A second line joins the same day's, and the link stays one.
  assert.equal(w.save([], "## shop\n~ Totals round half-up => Totals round to whole cents\n").status, 0);
  assert.ok(
    w.text("history/shop history.md").includes(`${EVENT}\n- Totals round half-up, [[${today}]]\n\n## My notes`),
  );
  assert.equal(w.text("repos/shop.md").match(/shop history/g)?.length, 1);
});

test("a hub's history is found by what it's about, whatever it's called, and never takes another note's place", () => {
  const w = savingWorld(shop([OLD]));
  w.note(
    "history/till past.md",
    "history",
    'about: ["[[Shop]]"]\n',
    "Before.\n\n## Lines\n\n### 2026-11-01\n\n- Old, [[x]]\n",
  );
  assert.equal(w.save([], "## shop\n~ Totals round => Totals round up\n").status, 0);
  assert.deepEqual(readdirSync(join(w.root, "history")), ["till past.md"]);
  assert.match(
    w.text("history/till past.md"),
    /### 2026-11-01\n\n- Old, \[\[x\]\]\n\n### \d{4}-\d\d-\d\d\n\n- Totals round down/,
  );

  const taken = savingWorld(shop([OLD]));
  taken.note("topics/shop history.md", "topic");
  const before = taken.all();
  assert.match(taken.save([], "## shop\n~ Totals round => Totals round up\n").stderr, /shop history.*another note/s);
  assert.deepEqual(taken.all(), before);
});

test("a change that would lose a line is refused, naming it, with neither note touched", () => {
  const w = savingWorld(shop([OLD, EVENT]));
  const before = w.all();
  const hub = join(w.root, "repos/shop.md");
  const without = (lines: string[], gone: string) => lines.filter((line) => line !== gone);
  // What a slip in the code that makes a change would look like.
  w.inside(() => {
    assert.throws(
      () => changeHub(w.repo, hub, (lines) => ({ lines: without(lines, OLD), moved: [] })),
      /would lose.*\n- Totals round down, \[\[2026-11-02\]\]/s,
    );
    assert.throws(
      () => changeHub(w.repo, hub, (lines) => ({ lines: without(without(lines, OLD), EVENT), moved: [EVENT] })),
      /would lose.*Totals round down/s,
    );
    assert.throws(
      () => changeHub(w.repo, hub, (lines) => ({ lines: without(lines, OLD), moved: [`${OLD}.`] })),
      /would lose.*Totals round down/s,
    );
  });
  assert.deepEqual(w.all(), before);
});

test("the comparison counts repeats, and holds the rest of both notes to what they were", () => {
  const hub = [
    "---",
    "updated: 1",
    "---",
    "",
    "Hi.",
    "",
    "## Now",
    "",
    "- a",
    "- a",
    "- b",
    "",
    "## My notes",
    "",
    "mine",
  ];
  const past = ["", "## Lines", "", "### 1", "", "- a"];
  const less = (...gone: string[]) => gone.reduce((all, line) => all.toSpliced(all.indexOf(line), 1), hub);
  const lost = (after: string[], history: string[], day = "2") =>
    lostLines({ before: hub, after }, { before: past, after: history }, day);
  assert.deepEqual(lost(less("- a"), [...past, "", "### 2", "", "- a"]), []);
  assert.deepEqual(lost(less("- a", "- a"), [...past, "", "### 2", "", "- a"]), ["- a"]);
  assert.deepEqual(lost(less("- a"), past), ["- a"]);
  assert.deepEqual(lost(less("- b"), ["", "## Lines", "", "### 2", "", "- b"]), ["### 1", "- a"]);
  assert.deepEqual(lost(less("mine"), [...past, "", "### 2", "", "mine"]), ["mine"]);
  assert.deepEqual(lost(less("Hi."), [...past, "", "### 2", "", "Hi."]), ["Hi."]);
  assert.deepEqual(lost(hub.with(8, "- b").with(10, "- a"), past), ["- b"]);
  assert.deepEqual(lost(hub.with(1, "updated: 2"), past), []);
});

test("a hub changed while a line leaves it is worked out again, on what it says by then", () => {
  const w = savingWorld(shop([OLD]));
  const hub = join(w.root, "repos/shop.md");
  let tries = 0;
  w.inside(() =>
    changeHub(w.repo, hub, (lines) => {
      if (!tries++) w.put("repos/shop.md", w.text("repos/shop.md").replace(OLD, `${OLD}\n${EVENT}`));
      return { lines: lines.filter((line) => line !== OLD), moved: [OLD] };
    }),
  );
  assert.equal(tries, 2);
  assert.deepEqual(w.now(), [EVENT]);
  assert.equal(w.text("history/shop history.md").split(OLD).length, 2);
});

test("a history cut off as it was made is taken up again", () => {
  const w = savingWorld(shop([OLD]));
  w.note("history/shop history.md", "history", "about: []\n", "Before.\n\n## Lines\n");
  assert.equal(w.save([], "## shop\n~ Totals round => Totals round up\n").status, 0);
  assert.match(w.text("history/shop history.md"), /about:\n {2}- "\[\[shop\]\]"\n[\s\S]*- Totals round down/);
});

test("a bullet the user wrote under is theirs whole, however what they wrote hangs on it", () => {
  const event = "- v1.2.3 released, [[x]], 2026-11-02";
  for (const more of [
    "\n  Dana says wait a week.",
    "and we roll back on Friday",
    "\n  - only in the EU",
    "  so there",
  ]) {
    const w = savingWorld(shop([event, more, "", EVENT]));
    assert.match(w.save([], "## shop\n~ v1.2.3 released => v1.2.3 is out\n").stderr, /the user's/);
    w.save([], "## shop\n- New fact\n");
    assert.deepEqual(w.now(), [event, ...more.split("\n"), `- New fact, [[${today}]]`]);
  }
});

test("a heading in a code block is code, so a new line goes below the block and those after it still count", () => {
  const code = ["```sh", "# install", "npm i", "## Records", "```"];
  const w = savingWorld(shop([OLD, ...code, "- After it, [[2026-11-03]]"]));
  const { status, stderr } = w.save([], "## shop\n- New fact\n~ After it => Later\n");
  assert.equal(status, 0, stderr);
  const text = `${[OLD, ...code, `- Later, [[${today}]]`, `- New fact, [[${today}]]`].join("\n")}\n\n## Records\n\n![[Hub.base]]`;
  assert.ok(w.text("repos/shop.md").includes(text), w.text("repos/shop.md"));
});

test("in a hub with no My notes section every line is the user's, and a save only adds to it", () => {
  const w = savingWorld(shop([OLD, EVENT]).replace(/\n## My notes[\s\S]*/, ""));
  assert.match(w.save([], "## shop\n~ Totals round => Totals round up\n").stderr, /the user's/);
  assert.equal(w.save([], "## shop\n- New fact\n").status, 0);
  assert.deepEqual(w.now(), [OLD, EVENT, `- New fact, [[${today}]]`]);
  assert.equal(w.has("history"), false);
});

test("a history that can't be written leaves the hub as it was", () => {
  const w = savingWorld(shop([OLD]));
  w.note("history/shop history.md", "history", 'about: ["[[shop]]"]\n', "Before.\n\n## Lines\n");
  const before = w.text("repos/shop.md");
  chmodSync(join(w.root, "history"), 0o500);
  const { status, stderr } = w.save([], "## shop\n~ Totals round => Totals round up\n");
  chmodSync(join(w.root, "history"), 0o700);
  assert.equal(status, 1);
  assert.match(stderr, /can't write/);
  assert.equal(w.text("repos/shop.md"), before);
});

test("a lookup shows a hub's history only when it's asked for, and a tidy's check leaves its old links be", () => {
  const w = savingWorld(shop(["- Totals round down, [[gone-record]], 2026-11-02"]));
  w.save([], "## shop\n~ Totals round => Totals round up\n");
  assert.doesNotMatch(w.vault(["find", "shop"]), /history/);
  assert.doesNotMatch(w.vault(["find"]), /history/);
  assert.match(w.vault(["find", "--type", "history", "shop"]), /^history\/shop history\.md\thistory\t/);
  assert.doesNotMatch(w.vault(["check"]), /gone-record|orphan history/);
  // A renamed hub keeps it.
  w.vault(["rename", "shop", "store"]);
  w.save([], "## store\n~ Totals round up => Totals round to cents\n");
  assert.deepEqual(readdirSync(join(w.root, "history")), ["shop history.md"]);
});

test("a bare event is told from an event with a claim in it, and from a claim", () => {
  const pr = "https://github.com/acme/shop/pull/3";
  for (const line of [
    `"feat: Add tills" merged, ${pr}, [[2026-11-03]]`,
    `"feat(#12)!: Say "hi"" opened, <${pr}>, [[gift-cards]], 2026-11-03`,
    `"fix: Round up" merged (${pr}) and released in v0.17.1 (${pr}), [[2026-11-03]]`,
    `PR #12 merged, ${pr}, [[2026-11-03]]`,
    "v2.4.0 released, [[2026-11-03]]",
    `<${pr}> merged, [[2026-11-03]]`,
  ])
    assert.equal(isBareEvent(line), true, line);
  for (const line of [
    `"feat: Add tills" merged, ${pr}: a till holds two drawers, [[2026-11-03]]`,
    "v2.4.0 released, a patch on request, [[2026-11-03]]",
  ]) {
    assert.equal(isBareEvent(line), false, line);
    assert.equal(opensLikeEvent(line), true, line);
  }
  for (const line of [
    `Checkout retries a declined card once since "feat: Retry" merged, ${pr}, [[2026-11-03]]`,
    "Two branches merged at once lose a line, [[2026-11-03]]",
    "Merged carts keep the older price, [[2026-11-03]]",
    "[[legacy-checkout]] is closed, [[x]], 2026-11-03",
    "[[legacy-checkout]] closed in v2.0.0, [[x]], 2026-11-03",
  ]) {
    assert.equal(isBareEvent(line), false, line);
    assert.equal(opensLikeEvent(line), false, line);
  }
});
