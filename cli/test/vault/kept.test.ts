// What a save, a rename or any other change to a note keeps: every line, link and property the user put there.

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { savingWorld, shop } from "./saving.ts";
import { today, vaultWorld } from "./vault.ts";

const idea = (body: string) => `---\ntype: idea\nstatus: exploring\n---\n\nA farm.\n\n${body}\n## My notes\n`;

test("a save keeps the links the user put under an idea's Files, and lists each file once by a link that leads there", () => {
  const w = savingWorld(shop([]));
  w.note("topics/checkout.md", "topic");
  for (const file of ["sketch.png", "sketch (1).png", "what? [now] 5%.md"]) w.put(`ideas/farm/${file}`, "x\n");
  const own = "- [How checkout works](topics/checkout.md)\n- [Dana's first sketch, the one she liked](sketch.png)";
  w.put("ideas/farm/farm.md", idea(`## Files\n\n${own}\n- [gone.md](gone.md)\n`));
  const { stdout } = w.save(["farm", "--about", "checkout"]);
  assert.doesNotMatch(stdout, /in \[\[farm\]\] leads nowhere/);
  const text = w.text("ideas/farm/farm.md");
  assert.ok(text.includes(own), text);
  assert.doesNotMatch(text, /gone\.md/);
  for (const file of ["[sketch.png](sketch.png)", "[sketch (1).png](sketch%20%281%29.png)"])
    assert.ok(text.includes(`\n- ${file}\n`), text);
  w.save(["farm", "--about", "checkout"]);
  assert.equal(w.text("ideas/farm/farm.md"), text);
});

test("an arrow in a claim's code is the code's, not the mark's", () => {
  const w = savingWorld(shop(["- `items.map(i => i.id)` is what the cart sends, [[old-cart]], 2026-11-02"]));
  w.save([], "## shop\n~ `items.map(i => i.id)` is what => `items.map(i => i.sku)` is what the cart sends\n");
  assert.deepEqual(w.now(), [`- \`items.map(i => i.sku)\` is what the cart sends, [[${today}]]`]);
});

test("a new claim goes above any part the user made under Now, and none on stdin is said", () => {
  const w = savingWorld(shop(["- Dana owns it", "", "### To ask", "", "- When?"]));
  w.save([], "## shop\n- Carts are kept a week\n- Tills print twice\n");
  const added = ["Carts are kept a week", "Tills print twice"].map((claim) => `- ${claim}, [[${today}]]`);
  assert.deepEqual(w.now(), ["- Dana owns it", ...added, "", "### To ask", "", "- When?"]);
  w.vault(["new", "research", "slow"]);
  assert.match(w.save(["slow"], "\n").stdout, /No facts came on stdin/);
  assert.doesNotMatch(w.save(["slow"]).stdout, /No facts/);
});

test("an event on a hub twice, once in the user's own code, leaves it once", () => {
  const event = "- feat: PR #12 merged, [[old-cart]], 2026-11-02".replace("feat: ", "");
  const w = savingWorld(shop([event, "", "```", event, "```"]));
  const { status, stderr } = w.save([], "## shop\n- Carts are kept a week\n");
  assert.equal(status, 0, stderr);
  assert.deepEqual(w.now().slice(1, 4), ["```", event, "```"]);
});

const TILL = "---\ntype: topic\n---\n\nThe till.\n\n## My notes\n\nMine alone.\n";

test("a property keeps what it held, whatever its name or its list's layout", () => {
  const w = vaultWorld();
  const held =
    'aliases:\n  [\n    "cash desk",\n    register,\n  ]\ndepends on:\n  - checkout\n"a: b": c\nnotes: |\n  One.\n\n  Two.\n';
  w.put("topics/till.md", TILL.replace("type: topic\n", `type: topic\n${held}`));
  w.vault(["push", "till", "aliases", "checkout"]);
  w.vault(["set", "till", "depends on", "web"]);
  w.vault(["set", "till", "notes", "none"]);
  assert.equal(
    w.text("topics/till.md"),
    TILL.replace(
      "type: topic\n",
      'type: topic\naliases:\n  - cash desk\n  - register\n  - checkout\ndepends on:\n  - web\n"a: b": c\nnotes: none\n',
    ),
  );
  // Neither is one of its aliases.
  for (const name of ["web", "c"])
    assert.equal(w.vault(["find", "--type", "topic", name]).includes("till"), name === "c");
});

test("a value that's there already leaves its list as it's written", () => {
  const w = vaultWorld();
  w.put("topics/till.md", TILL.replace("type: topic\n", "type: topic\ntags: [a, b]\n"));
  const before = w.text("topics/till.md");
  w.vault(["push", "till", "tags", "b"]);
  assert.equal(w.text("topics/till.md"), before);
});

test("a note with Windows line ends keeps them, its properties and its user's part", () => {
  const w = savingWorld(shop([]).replaceAll("\n", "\r\n"));
  w.put("topics/till.md", TILL.replaceAll("\n", "\r\n"));
  w.vault(["set", "till", "status", "live"]);
  w.vault(["add", "till", "Links", "- a line"]);
  const own =
    "---\ntype: topic\nstatus: live\n---\n\nThe till.\n\n## Links\n\n- a line\n\n## My notes\n\nMine alone.\n";
  assert.equal(w.text("topics/till.md"), own.replaceAll("\n", "\r\n"));
  assert.equal(w.save([], "## shop\n- Carts are kept a week\n").status, 0);
  const hub = w.text("repos/shop.md");
  assert.equal(hub.replaceAll("\r\n", "").includes("\n"), false);
  assert.match(hub, /## Now\r\n\r\n- Carts are kept a week, /);
});

test("a rename changes only links to that note, however they're written", () => {
  const w = vaultWorld();
  w.note("topics/pricing.md", "topic");
  w.put("ideas/farm/pricing.md", "My own numbers.\n");
  const own = "[[ideas/farm/pricing]] [mine](pricing.md) [web](https://x.y/pricing.md) `[[pricing]]`\n";
  const text = (name: string, path = `${name}.md`) =>
    `${own}[[${name}#Now]] [a](../../topics/${path}#now) [b](topics/${path} "Prices")\n\n| [[${name}\\|the prices]] |\n\n\`\`\`\n[[pricing]]\n\`\`\`\n`;
  w.put("ideas/farm/farm.md", idea(text("pricing")));
  assert.equal(w.vault(["rename", "pricing", "what it costs"]), "topics/what it costs.md");
  assert.equal(w.text("ideas/farm/farm.md"), idea(text("what it costs", "what%20it%20costs.md")));
  assert.equal(w.vault(["check", "farm"]), "");
});

test("renaming a record fixes the links to its files too", () => {
  const w = vaultWorld();
  w.note("plans/cart/cart.md", "plan", "", "[[shop]] [status](status.md)\n");
  w.put("plans/cart/status.md", "x\n");
  w.note("topics/till.md", "topic", "", "[[plans/cart/status]] [s](../plans/cart/status.md) [[cart]]\n");
  assert.equal(w.vault(["rename", "cart", "basket"]), "plans/basket/basket.md");
  assert.match(
    w.text("topics/till.md"),
    /\n\[\[plans\/basket\/status\]\] \[s\]\(\.\.\/plans\/basket\/status\.md\) \[\[basket\]\]\n/,
  );
  assert.match(w.text("plans/basket/basket.md"), /\[status\]\(status\.md\)/);
});

test("a rename can change only a name's case", () => {
  const w = vaultWorld();
  w.vault(["new", "idea", "Farm"]);
  assert.equal(w.vault(["rename", "Farm", "farm"]), "ideas/farm/farm.md");
  assert.equal(w.vault(["rename", "shop", "Shop"]), "repos/Shop.md");
  assert.equal(w.vault(["path", "shop"]), "repos/Shop.md");
});

test("a note is found by the name the user gave it, whatever it holds", () => {
  const w = savingWorld(shop([]));
  const accented = "Café".normalize("NFD");
  w.note("todos/Why do floats drift?.md", "todo", "status: open\n");
  w.note(`topics/${accented}.md`, "topic");
  w.note("todos/2026-12-31-release.md", "todo", "status: open\n");
  w.note("todos/release.md", "todo", "status: open\n");
  mkdirSync(join(w.repo, "release"));
  for (const name of ["Why do floats drift?", "2026-12-31-release"]) {
    const { status, stderr } = w.save([name, "--status", "done", "--about", "Café"]);
    assert.equal(status, 0, stderr);
    assert.match(w.text(`todos/${name}.md`), /^status: done$/m);
  }
  assert.match(w.text("todos/release.md"), /^status: open$/m);
  assert.equal(w.save(["release", "--status", "done"]).status, 0);
  assert.match(w.text("todos/release.md"), /^status: done$/m);
  w.put("topics/till.md", "---\ntype: topic\n---\n\n[[Café]]\n");
  assert.equal(w.vault(["check", "till"]), "");
});

test("a record can't be named with a date first, and no note with a name too long for a file", () => {
  const w = savingWorld(shop([]));
  for (const kind of ["plan", "research", "idea"])
    assert.match(w.vault(["new", kind, "2026-11-02-outage"]), /can't open with a date.*: `outage`$/);
  assert.equal(w.vault(["new", "todo", "2026-11-02-outage"]), "todos/2026-11-02-outage.md");
  w.vault(["new", "idea", "farm"]);
  assert.match(w.vault(["rename", "farm", "2026-11-02-farm"]), /an idea can't open with a date.*`farm`$/);
  const before = w.all();
  const long = "Look into why totals drift ".repeat(10);
  for (const said of [w.save(["--todo", long], "x\n"), w.save([], `## ${long} (topic): Drift.\n- It does\n`)]) {
    assert.equal(said.status, 1);
    assert.match(said.stderr, /too long for a note's name/);
  }
  assert.deepEqual(w.all(), before);
});

test("archived research and a dropped idea are notes still, their files theirs", () => {
  const w = vaultWorld();
  for (const [kind, name, top] of [
    ["research", "slow", "research"],
    ["idea", "farm", "ideas"],
  ] as const) {
    w.vault(["new", kind, name]);
    w.put(`${top}/${name}/numbers.md`, "Told in numbers.\n");
    const done = `${top}/completed/${today}-${name}`;
    assert.equal(w.vault(["archive", `${w.root}/${top}/${name}`]), done);
    assert.match(w.vault(["find", name]), new RegExp(`^${done}/${name}\\.md\\t`));
    assert.equal(w.vault(["path", name]), `${done}/${name}.md`);
  }
  assert.doesNotMatch(w.vault(["find"]), /numbers/);
});

test("filing day notes leaves the user's own folders in daily/ alone", () => {
  const w = vaultWorld();
  w.put("daily/meetings/2026-11-03 Planning.md", "Mine.\n");
  w.put("daily/2020/05/trip/2020-05-06.md", "Mine.\n");
  w.put("daily/2020-05-07.md", "A day.\n");
  assert.equal(w.vault(["days"]), "daily/past-years/2020/05/2020-05-07.md");
  assert.equal(w.has("daily/meetings/2026-11-03 Planning.md") && w.has("daily/2020/05/trip/2020-05-06.md"), true);
});

/** Two repos of one name, neither with a hub. */
const twoWebs = () => {
  const w = savingWorld(shop([]));
  const [acme = "", other = "", clone = ""] = ["acme", "other", "acme"].map((owner, i) => {
    const at = join(w.top, `${i}`, "web");
    mkdirSync(at, { recursive: true });
    w.git(["init", "-q"], at);
    w.git(["remote", "add", "origin", `https://github.com/${owner}/web.git`], at);
    return at;
  });
  return { ...w, acme, other, clone };
};

test("two new repos of one name are never saved as one, and a save refused leaves nothing behind", () => {
  const w = twoWebs();
  w.vault(["new", "research", "slow"]);
  const before = w.all();
  const both = ["--repo", w.acme, "--repo", w.other];
  for (const { status, stderr } of [
    w.save(["slow", ...both]),
    w.save(["--todo", "Share the header", ...both], "x\n"),
  ]) {
    assert.equal(status, 1);
    assert.match(stderr, /acme\/web and .*other\/web would both get the hub web: .*--name <it>/);
  }
  assert.deepEqual(w.all(), before);
  const { status, stderr } = w.save(["slow", "--repo", w.acme, "--repo", w.clone]);
  assert.equal(status, 0, stderr);
});

test("a second repo of a name keeps its reviews apart from the first's", () => {
  const w = twoWebs();
  w.vault(["repo", w.acme]);
  assert.equal(w.vault(["new", "review", "12", w.acme]), "reviews/web/active/web-12.md");
  assert.equal(w.vault(["new", "review", "12", w.other]), "reviews/other-web/active/other-web-12.md");
  assert.equal(w.vault(["records", "reviews", w.other]), "reviews/other-web");
});

test("reviews a repo has already stay where they are once another of its name gets a hub", () => {
  const w = twoWebs();
  const first = w.vault(["new", "review", "12", w.other]);
  assert.equal(first, "reviews/web/active/web-12.md");
  w.put(first, `${w.text(first)}\n# [PR #12](https://github.com/other/web/pull/12): Carts\n`);
  w.vault(["repo", w.acme]);
  assert.equal(w.vault(["records", "reviews", w.other]), "reviews/web");
});

test("a template's dates are filled in the forms Obsidian takes, and one it doesn't know stays", () => {
  const w = vaultWorld();
  const [year = "", month = "", day = ""] = today.split("-");
  w.put("templates/topic.md", "{{date:YYYY-MM-DD}} {{date:YYYYMMDD}} {{time:[on] D/M/YY}} {{date:[W]WW}} {{title}}\n");
  const said = `${today} ${year}${month}${day} on ${Number(day)}/${Number(month)}/${year.slice(2)} {{date:[W]WW}} Carts\n`;
  assert.equal(w.text(w.vault(["new", "topic", "Carts"])), said);
});

test("a vault whose folder's name ends in brackets is that folder", () => {
  const w = vaultWorld();
  const conf = (line: string) => writeFileSync(join(w.home, ".claude/CLAUDE.md"), `## Vault\n- Knowledge: ${line}\n`);
  mkdirSync(join(w.home, "Notes (work)"));
  conf("~/Notes (work)");
  assert.match(w.vault(["root"]), /\/Notes \(work\)$/);
  conf("~/Notes (work) (Obsidian)");
  assert.match(w.vault(["root"]), /\/Notes \(work\)$/);
});

test("whatever a note holds, a save twice is a save once, every line of the user's is there, and theirs below is untouched", () => {
  // The same notes each run: a number that's never random can be looked into.
  let seed = 7;
  const next = (most: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % most;
  };
  const LINES = [
    ...["- Carts are kept a week, [[old]], 2026-11-02", "- Dana owns it", "- PR #12 merged, [[old]], 2026-11-02"],
    ...["", "", "### Mine", "```", "~~~", "Text of my own.", "  - under it", "> quoted", "| a | b |", "- [x](old.md)"],
    ...["## Now", "## Later", "# Top", "---", "- `a => b` is it, [[old]], 2026-11-03", "1. One", "\t- set in"],
  ];
  const w = savingWorld(shop([]));
  const some = () => Array.from({ length: next(9) }, () => LINES[next(LINES.length)] ?? "");
  const facts = "## shop\n- Tills print twice\n- Carts are kept for good\n";
  for (let i = 0; i < 12; i++) {
    const mine = [...some(), "- [ ] mine"].join("\n");
    const brk = next(4) ? "\n" : "\r\n";
    const [top, now, later] = [some(), some(), some()].map((lines) => lines.join("\n"));
    const text = `---\ntype: repo\norigin: ${w.git(["remote", "get-url", "origin"])}\n---\n\n${top}\n\n## Now\n\n${now}\n\n## Records\n\n${later}\n\n## My notes\n\n${mine}\n`;
    w.put("repos/shop.md", text.replaceAll("\n", brk));
    const before = `note ${i}:\n${text}`;
    const { status, stderr } = w.save([], facts);
    assert.equal(status, 0, `${before}\n${stderr}`);
    const once = w.text("repos/shop.md");
    assert.ok(once.replaceAll("\r\n", "\n").endsWith(`## My notes\n\n${mine}\n`), before);
    const kept = [once, w.has("history/shop history.md") ? w.text("history/shop history.md") : ""].join("\n");
    const lines = kept.split(/\r?\n/);
    for (const line of text.split("\n")) assert.ok(lines.includes(line), `${before}\nlost: ${line}`);
    w.save([], facts);
    assert.equal(w.text("repos/shop.md"), once, before);
  }
});

test("a to-do is saved by the same command again once the day's name is free", () => {
  const w = savingWorld(shop([]));
  w.note(`topics/${today}.md`, "topic");
  const save = () => w.save(["--todo", "Call the bank"], "x\n");
  assert.match(save().stderr, /day note needs/);
  assert.equal(w.has("todos"), false);
  w.vault(["rename", `topics/${today}.md`, "v1.3.0"]);
  const { status, stderr } = save();
  assert.equal(status, 0, stderr);
});
