import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { localDay } from "../../src/vault/check.ts";
import { vaultFiles } from "../../src/vault/files.ts";
import { today, vaultWorld } from "./vault.ts";

const linked = 'repos:\n  - "[[shop]]"\nabout:\n  - "[[farm]]"\n';

function vaultWithIdea() {
  const w = vaultWorld();
  w.note("ideas/farm/farm.md", "idea");
  const kind = (path: string) => vaultFiles(w.root, [join(w.root, path)])[0]?.kind;
  return { ...w, check: (path: string) => w.vault(["check", path]), kind };
}

for (const path of ["ideas/farm/sound.md", "ideas/farm/feel/feel.md", "ideas/farm/first/first.md"]) {
  const type = path.includes("first") ? "plan" : "research";
  test(`${type} at ${path} is clean once it links its repo's hub, and has no hub when it links nothing`, () => {
    const w = vaultWithIdea();
    w.note(path, type, linked);
    assert.equal(w.check(path), "");
    w.note(path, type);
    assert.equal(w.check(path), "no-hub");
  });
}

test("a research folder in an idea's folder is a record: its own note, and working files beside it", () => {
  const w = vaultWithIdea();
  w.note("ideas/farm/feel/feel.md", "research", linked);
  w.put("ideas/farm/feel/research/looks.md", "# Looks\n");
  assert.equal(w.kind("ideas/farm/feel/feel.md"), "note");
  assert.equal(w.kind("ideas/farm/feel/research/looks.md"), "work");
});

test("an idea's own docs stay the user's, whatever folder they sit in", () => {
  const w = vaultWithIdea();
  w.put("ideas/farm/story.md", "# Story\n\nThe type: research of crops.\n");
  w.put("ideas/farm/art/art.md", "# Art\n");
  for (const path of ["ideas/farm/story.md", "ideas/farm/art/art.md"]) assert.equal(w.kind(path), "doc");
});

test("a file that isn't a note is said to be one that's never checked, not one with no hub", () => {
  const w = vaultWithIdea();
  w.put("ideas/farm/story.md", "# Story\n");
  w.note("plans/cart/cart.md", "plan", linked);
  w.put("plans/cart/status.md", "ticket: none\n");
  const kinds = {
    "ideas/farm/story.md": "one of an idea's docs",
    "plans/cart/status.md": "a record's working file",
    "templates/idea.md": "a template",
  };
  for (const [path, kind] of Object.entries(kinds))
    assert.equal(w.check(path), `1: ${path} is ${kind}, not a note: nothing to check`);
});

test("a link is unresolved only when no file has its name or place, code, headings and web links aside", () => {
  const w = vaultWorld();
  w.put("bases/all.base", "x\n");
  w.note(
    "topics/till.md",
    "topic",
    'about:\n  - "[[lost one]]"\n',
    "[[SHOP#Now|the shop]] [[repos/shop]] [[all.base]] [a](../repos/shop.md) [b](repos/shop.md#x) [c](https://x.y) " +
      "`[[in code]]` [[till]] [[gone]] [d](missing.md)\n\n```\n[[fenced]]\n```\n\n| [[shop\\|s]] |\n",
  );
  assert.equal(w.vault(["check", "till"]), "unresolved gone\nunresolved lost one\nunresolved missing.md");
});

test("a tidy lists links that lead nowhere, notes on their own, twins, tags that differ in case, and old hubs", () => {
  const w = vaultWorld();
  w.note("repos/shop.md", "repo", `aliases:\n  - storefront\nverified: ${today}\n`);
  w.note(
    "topics/store-fronts.md",
    "topic",
    `verified: ${localDay(-91)}\ntags: [Point-Of-Sale]\n`,
    "[[shop]] [[gone]]\n",
  );
  w.note("topics/old.md", "topic", "status: replaced\n", "By [[shop]].\n");
  w.note("todos/alone.md", "todo", "", "#point_of_sale\n");
  w.note("daily/2026/12/2026-12-01.md", "day");
  assert.equal(
    w.vault(["check"]),
    [
      "duplicate repos/shop.md topics/store-fronts.md",
      "orphan todos/alone.md",
      `stale topics/store-fronts.md ${localDay(-91)}`,
      "tag point_of_sale Point-Of-Sale",
      "unresolved topics/store-fronts.md gone",
    ].join("\n"),
  );
});

test("what Obsidian's tool finds is added, and when it fails the files alone decide", () => {
  const on = vaultWorld("work");
  assert.equal(on.vault(["check", "shop"]), "unresolved ghost");
  assert.match(on.vault(["check"]), /^orphan repos\/shop\.md$/m);
  const failing = vaultWorld("fail");
  failing.note("topics/till.md", "topic", "", "[[shop]]\n");
  assert.equal(failing.vault(["check", "shop"]), "");
  assert.doesNotMatch(failing.vault(["check"]), /orphan/);
});
