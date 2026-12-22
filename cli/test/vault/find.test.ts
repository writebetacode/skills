import assert from "node:assert/strict";
import { test } from "node:test";
import { vaultWorld } from "./vault.ts";

function stocked() {
  const w = vaultWorld();
  w.note("topics/carts.md", "topic", "verified: 2026-02-01\nupdated: 2026-03-01\n", "How the shop's total works.\n");
  w.note("features/SHOP-7.md", "feature", 'status: active\nabout:\n  - "[[shop]]"\nupdated: 2026-05-01\n');
  w.note("research/slow-total/slow-total.md", "research", 'repos:\n  - "[[shop]]"\nday:\n  - "[[2026-04-02]]"\n');
  w.put("research/slow-total/research/path.md", "Found in the Quokka cache.\n");
  w.note("plans/gift/gift.md", "plan", "status: active\nupdated: 2026-06-01\n");
  w.note("plans/wrap/wrap.md", "plan", "status: completed\nupdated: 2026-06-02\n");
  const paths = (...args: string[]) =>
    w
      .vault(["find", ...args])
      .split("\n")
      .map((line) => line.split("\t")[0]);
  return { ...w, paths };
}

test("a name is looked for in names and aliases, then in what a note is about, then in its text, hubs first", () => {
  const w = stocked();
  assert.deepEqual(w.paths("SHOP"), [
    "features/SHOP-7.md",
    "repos/shop.md",
    "topics/carts.md",
    "research/slow-total/slow-total.md",
  ]);
  assert.deepEqual(w.paths("Storefront"), ["repos/shop.md"]);
  assert.deepEqual(w.paths("nothing like it"), [""]);
});

test("a record counts its working files' text as its own, and none is listed itself", () => {
  assert.deepEqual(stocked().paths("quokka"), ["research/slow-total/slow-total.md"]);
});

test("each line holds the path, type, status and the day it was last verified, else updated", () => {
  const w = stocked();
  assert.equal(w.vault(["find", "carts"]), "topics/carts.md\ttopic\t\t2026-02-01");
  assert.equal(w.vault(["find", "--type", "feature"]), "features/SHOP-7.md\tfeature\tactive\t2026-05-01");
});

test("kind, status and day narrow it, and with no name every note that fits is listed, newest first", () => {
  const w = stocked();
  assert.deepEqual(w.paths("--type", "plan"), ["plans/wrap/wrap.md", "plans/gift/gift.md"]);
  assert.deepEqual(w.paths("--type", "plan", "--status", "active"), ["plans/gift/gift.md"]);
  assert.deepEqual(w.paths("--day", "2026-04-02"), ["research/slow-total/slow-total.md"]);
  assert.ok(!w.paths().includes("Vault guide.md"));
});

test("at most 20 notes are listed for their text alone", () => {
  const w = vaultWorld();
  for (let i = 0; i < 25; i++) w.note(`topics/n${i}.md`, "topic", "", "About quokkas.\n");
  assert.equal(w.vault(["find", "quokka"]).split("\n").length, 20);
});
