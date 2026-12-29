import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { snapshot } from "../world.ts";
import { today, vaultWorld } from "./vault.ts";

const taken = (path: string) => `1: ${path} is there already: the same thing → use it, else another name`;

test("a note is made from the vault's own template, else the plugin's, in its kind's place", () => {
  const w = vaultWorld();
  w.put("templates/topic.md", "---\ntype: topic\ncreated: {{date}}\n---\n\n# {{title}}\n");
  assert.equal(w.vault(["new", "topic", "Carts"]), "topics/Carts.md");
  assert.equal(w.text("topics/Carts.md"), `---\ntype: topic\ncreated: ${today}\n---\n\n# Carts\n`);
  assert.equal(w.vault(["new", "plan", "gift-cards"]), "plans/gift-cards/gift-cards.md");
  assert.match(w.text("plans/gift-cards/gift-cards.md"), /^type: plan$/m);
  assert.equal(w.vault(["new", "todo", "Buy: milk/eggs [soon]?"]), "todos/Buy milk eggs soon.md");
  assert.equal(w.vault(["new", "nonsense", "x"]).slice(0, 2), "1:");
});

test("a name that's taken is refused, naming the note that has it, whatever its case and wherever it sits", () => {
  const w = vaultWorld();
  assert.equal(w.vault(["new", "topic", "SHOP"]), taken("repos/shop.md"));
  w.put("plans/cart/notes.txt", "x\n");
  assert.equal(w.vault(["new", "plan", "cart"]), taken("plans/cart"));
  assert.equal(w.has("topics"), false);
});

test("a day has one note, filed by its month, past years aside, and asking again gives the same one", () => {
  const w = vaultWorld();
  const [year, month] = today.split("-");
  const path = `daily/${year}/${month}/${today}.md`;
  assert.equal(w.vault(["new", "day", today]), path);
  assert.equal(w.vault(["new", "day", today]), path);
  assert.equal(w.vault(["new", "day", "2020-02-03"]), "daily/past-years/2020/02/2020-02-03.md");
});

test("a day whose name another note has is refused, so nothing is written there", () => {
  const w = vaultWorld();
  w.note(`topics/Dana's/${today}.md`, "topic");
  const rename = `wbc vault rename 'topics/Dana'\\''s/${today}.md' '<new name>'`;
  const said = `1: topics/Dana's/${today}.md has the name ${today}'s day note needs, so it has to be renamed. Ask the user what to: \`${rename}\`, which fixes each link to it, then the same command again`;
  assert.equal(w.vault(["new", "day", today]), said);
  assert.equal(w.vault(["touch", "shop"]), said);
  w.vault(["rename", `topics/Dana's/${today}.md`, "v1.3.0"]);
  assert.match(w.vault(["new", "day", today]), /^daily\//);
});

test("day notes lying loose are filed, one whose place is taken stays, and folders left empty go", () => {
  const w = vaultWorld();
  w.put("daily/2020/2020-05-06-trip.md", "a\n");
  w.put("daily/2020-05-07.md", "b\n");
  w.put("daily/past-years/2020/05/2020-05-07.md", "c\n");
  const said = w.vault(["days"]).split("\n").sort();
  assert.deepEqual(said, [
    "daily/past-years/2020/05/2020-05-06-trip.md",
    "left daily/2020-05-07.md where it is: daily/past-years/2020/05/2020-05-07.md is there",
  ]);
  assert.equal(w.has("daily/2020"), false);
  assert.equal(w.text("daily/2020-05-07.md"), "b\n");
});

test("an idea needs a vault with ideas on, and a plan can go in its folder, never over the user's docs there", () => {
  const w = vaultWorld();
  assert.equal(w.vault(["new", "idea", "farm"]), "ideas/farm/farm.md");
  assert.equal(w.vault(["new", "plan", "first", `${w.root}/ideas/farm/first`]), "ideas/farm/first/first.md");
  // A plan has working files, so it gets a folder of its own when handed the one to go in.
  assert.equal(w.vault(["new", "plan", "second", `${w.root}/ideas/farm`]), "ideas/farm/second/second.md");
  w.put("ideas/farm/art/sketch.md", "Mine.\n");
  for (const kind of ["plan", "research"]) {
    const said = w.vault(["new", kind, "art", `${w.root}/ideas/farm/art`]);
    assert.equal(said, "1: ideas/farm/art is there already, and what's in it is the user's: another name");
  }
  assert.deepEqual(readdirSync(join(w.root, "ideas/farm/art")), ["sketch.md"]);
  const plain = vaultWorld();
  plain.sh(`rm "${plain.root}/templates/idea.md"`);
  assert.equal(
    plain.vault(["new", "idea", "farm"]),
    "1: this vault has no idea kind yet: a rerun of /wbc:setup adds it",
  );
});

test("a review's note is named for its repo and number and placed in that repo's active folder", () => {
  const w = vaultWorld();
  w.git(["remote", "set-url", "origin", "git@github.com:acme/shop.git"]);
  assert.equal(w.vault(["new", "review", "7"]), "reviews/shop/active/shop-7.md");
  assert.equal(w.vault(["new", "review", "8", w.repo], w.home), "reviews/shop/active/shop-8.md");
});

test("nothing outside the vault is made, moved or changed, even through a path that climbs out or a link", () => {
  const w = vaultWorld();
  const outside = join(w.home, "docs/mine.md");
  w.write("docs/mine.md", "---\ntype: topic\n---\n\nMine.\n", w.home);
  w.sh(`ln -s "${w.home}/docs" "${w.root}/out"`);
  w.sh(`mkdir "${w.root}/topics"; ln -s "${outside}" "${w.root}/topics/mine.md"`);
  w.sh(`ln -s "${w.home}/docs/none.md" "${w.root}/topics/none.md"`);
  const before = [snapshot(join(w.home, "docs")), snapshot(w.repo), readdirSync(w.home)];
  const tries = [
    ["set", outside, "status", "x"],
    ["add", `${w.root}/../docs/mine.md`, "Now", "x"],
    ["push", "out/mine.md", "tags", "x"],
    ["touch", "topics/../../docs/mine.md"],
    ["add", `${w.root}/topics/mine.md`, "Now", "- x"],
    ["set", "topics/mine.md", "status", "x"],
    ["new", "topic", "mine"],
    ["new", "topic", "none"],
    ["move", outside, `${w.root}/topics`],
    ["move", "shop", w.home],
    ["move", "shop", `${w.root}/not/there/../../..`],
    ["new", "topic", "x", w.home],
    ["archive", w.repo],
    ["rename", outside, "yours"],
  ];
  for (const args of tries) assert.match(w.vault(args), /^1: /, args.join(" "));
  assert.deepEqual([snapshot(join(w.home, "docs")), snapshot(w.repo), readdirSync(w.home)], before);
  assert.equal(w.has("repos/shop.md"), true);
});

test("moving a note, or a record by its note, never lands on something there", () => {
  const w = vaultWorld();
  w.note("research/slow/slow.md", "research");
  w.put("research/slow/research/path.md", "x\n");
  assert.equal(w.vault(["move", "slow", `${w.root}/plans`]), "plans/slow");
  assert.equal(w.text("plans/slow/research/path.md"), "x\n");
  w.note("topics/shop.md", "topic");
  assert.equal(w.vault(["move", "repos/shop.md", `${w.root}/topics`]), taken("topics/shop.md"));
});

test("archiving takes a finished record to completed/, dated, once, and leaves one in an idea's folder", () => {
  const w = vaultWorld();
  w.note("plans/cart/cart.md", "plan");
  const done = `plans/completed/${today}-cart`;
  assert.equal(w.vault(["archive", `${w.root}/plans/cart`]), done);
  assert.equal(w.has(`${done}/cart.md`), true);
  assert.match(w.vault(["archive", `${w.root}/${done}`]), /archived already$/);
  assert.match(w.vault(["archive", `${w.root}/repos`]), /isn't a plan, research or idea folder/);
  w.note("ideas/farm/first/first.md", "plan");
  assert.equal(w.vault(["archive", `${w.root}/ideas/farm/first`]), "ideas/farm/first");
});

test("renaming a note fixes each link to it, in notes and an idea's docs, and a record's folder keeps its date", () => {
  const w = vaultWorld();
  w.note("topics/till.md", "topic", 'about:\n  - "[[shop]]"\n', "[[Shop#Now|s]] [[repos/shop]] [[shopping]]\n");
  w.put("ideas/farm/sketch.md", "By [[shop.md]].\n");
  assert.equal(w.vault(["rename", "shop", "Corner: shop"]), "repos/Corner shop.md");
  assert.equal(
    w.text("topics/till.md"),
    '---\ntype: topic\nabout:\n  - "[[Corner shop]]"\n---\n\n[[Corner shop#Now|s]] [[Corner shop]] [[shopping]]\n',
  );
  assert.equal(w.text("ideas/farm/sketch.md"), "By [[Corner shop]].\n");
  w.note("plans/completed/2026-01-02-cart/cart.md", "plan");
  assert.equal(w.vault(["rename", "cart", "basket"]), "plans/completed/2026-01-02-basket/basket.md");
  assert.equal(w.vault(["rename", "basket", "till"]), taken("topics/till.md"));
});

test("a note is found by its name or path, never by a file of that name where the session runs", () => {
  const w = vaultWorld();
  w.write("shop", "not a note\n");
  assert.equal(w.vault(["path", "Shop"]), "repos/shop.md");
  assert.equal(w.vault(["set", "shop", "status", "live"]), "repos/shop.md");
  assert.equal(w.vault(["set", "repos/shop.md", "status", "live"]), "repos/shop.md");
  assert.equal(w.vault(["path", "gone"]), `1: no note named gone in ${w.root}`);
});

test("with Obsidian's tool on it makes and moves notes, and when it fails the files are changed all the same", () => {
  for (const app of ["work", "fail"] as const) {
    const w = vaultWorld(app);
    w.put("templates/topic.md", "---\ntype: topic\n---\n\n# {{title}}\n");
    w.note("topics/till.md", "topic");
    w.note("features/x.md", "feature");
    w.vault(["new", "topic", "Carts"]);
    assert.match(w.text("topics/Carts.md"), app === "work" ? /# by the app/ : /# Carts/);
    assert.equal(w.vault(["move", "till", `${w.root}/features`]), "features/till.md");
    assert.deepEqual([w.has("features/till.md"), w.has("topics/till.md")], [true, false], app);
    assert.equal(w.vault(["set", "till", "status", "live"]), "features/till.md");
    assert.match(w.text("features/till.md"), /^status: live$/m, app);
    assert.match(w.said(), /^property:set path=features\/till\.md name=status value=live$/m);
    assert.doesNotMatch(w.said(), /delete/);
  }
});

test("a property with a colon in its name is set in place", () => {
  const w = vaultWorld();
  w.put("topics/till.md", "---\ntype: topic\nog:title: Till\n---\n\nThe till.\n");
  w.vault(["set", "till", "og:title", "Tills"]);
  assert.equal(w.text("topics/till.md").match(/og:title/g)?.length, 1);
});

test("a push keeps the rest of the list", () => {
  const w = vaultWorld();
  w.put(
    "topics/till.md",
    "---\ntype: topic\naliases:\n  - cash desk by\n    the door\n# Dana's\n  - register\n---\n\nThe till.\n",
  );
  w.vault(["push", "till", "aliases", "checkout"]);
  assert.match(w.text("topics/till.md"), /the door/);
  assert.match(w.text("topics/till.md"), /# Dana's/);
});

test("a rename fixes a link after code in double backticks", () => {
  const w = vaultWorld();
  w.note("topics/pricing.md", "topic");
  w.note("topics/t.md", "topic", "", "Run ``a ` b``, see [[pricing]], then `c`.\n");
  w.vault(["rename", "pricing", "costs"]);
  assert.match(w.text("topics/t.md"), /\[\[costs\]\]/);
});
