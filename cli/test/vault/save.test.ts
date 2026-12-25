import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { savingWorld, shop } from "./saving.ts";
import { today } from "./vault.ts";

const DECISION = "- Prices are whole cents, since floats drift, [[old-cents]], 2026-11-02";
const MINE = "- Dana owns the till";
const PLAN =
  "---\ntype: plan\nstatus: active\nrepos: []\ntickets: []\nabout: []\nday: []\nupdated: 2026-11-02\n---\n\n";
const plan = (w: ReturnType<typeof savingWorld>, folder = "plans/gift-cards", name = "gift-cards") => {
  w.put(`${folder}/${name}.md`, `${PLAN}## Files\n\n## Branches\n\n## My notes\n`);
  w.put(`${folder}/status.md`, "ticket: none\n");
};

test("one step saves a record: its links and dates, its hubs' lines, a finished plan moved aside, every link checked", () => {
  const w = savingWorld(shop([DECISION]));
  plan(w);
  w.note("topics/checkout.md", "topic", "", "Paying.\n\n## Now\n\n## My notes\n");
  const { status, stdout, stderr } = w.save(
    ["plans/gift-cards", "--repo", ".", "--ticket", "https://github.com/acme/shop/issues/7", "--finished"],
    "## storefront\n- Gift cards are a second tender, `pay()` taking both [[ghost]]\n\n## checkout\n- It takes `gift_card` codes.\n\n## Dana (person): Owns payments at the shop.\n- Signs off each change to the payments client\n",
  );
  assert.equal(status, 0, stderr);
  const path = `plans/completed/${today}-gift-cards/gift-cards.md`;
  const note = w.text(path);
  for (const part of [
    "status: completed",
    'repos:\n  - "[[shop]]"',
    'tickets:\n  - "https://github.com/acme/shop/issues/7"',
    'about:\n  - "[[checkout]]"\n  - "[[Dana]]"',
    `day:\n  - "[[${today}]]"`,
    `updated: ${today}`,
    "- [status.md](status.md)",
  ])
    assert.ok(note.includes(part), `${part} in\n${note}`);
  assert.deepEqual(w.now(), [
    DECISION,
    `- Gift cards are a second tender, \`pay()\` taking both [[ghost]], [[gift-cards]], ${today}`,
  ]);
  assert.deepEqual(w.now("topics/checkout.md"), [`- It takes \`gift_card\` codes, [[gift-cards]], ${today}`]);
  assert.match(
    w.text("people/Dana.md"),
    /^---\ntype: person\n[\s\S]*\n---\n\nOwns payments at the shop\.\n\n## Now\n\n- Signs off/,
  );
  assert.match(w.text("repos/shop.md"), new RegExp(`updated: ${today}`));
  assert.doesNotMatch(w.text("repos/shop.md"), /^day:/m);
  assert.ok(w.has(`daily/${today.slice(0, 4)}/${today.slice(5, 7)}/${today}.md`));
  assert.ok(stdout.startsWith(`Saved ${path}, completed.\n`), stdout);
  assert.match(stdout, /\[\[shop\]\]: 1 line added/);
  assert.match(stdout, /\[\[ghost\]\].*\[\[shop\]\]/);
  assert.match(stdout, /called from another skill.*same turn/is);

  // Run again, by the path it had, it does nothing twice.
  const before = w.now();
  const again = w.save(
    ["plans/gift-cards", "--repo", ".", "--finished"],
    "## shop\n- Gift cards are a second tender, `pay()` taking both [[ghost]]\n",
  );
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(w.now(), before);
  assert.match(again.stdout, /there already/);
});

test("a save that names a checkout or a hub for a record is told a fact alone takes none", () => {
  const w = savingWorld(shop([]));
  const text = "## shop\n- Totals round half-up\n";
  for (const args of [["."], ["shop"], ["--about", "shop"]]) {
    const { status, stderr } = w.save(args, text);
    assert.notEqual(status, 0);
    assert.match(stderr, /no record.*`wbc vault save --repo <path> -`/s);
  }
  assert.equal(w.save(["--repo", "."], text).status, 0);
});

test("a fact with no record links the day, and research that's replaced says so and links what replaced it", () => {
  const w = savingWorld(shop([]));
  assert.equal(w.save([], "## shop\n- Totals round half-up in `cart.py` => never down\n").status, 0);
  assert.deepEqual(w.now(), [`- Totals round half-up in \`cart.py\` => never down, [[${today}]]`]);
  for (const name of ["old-cents", "new-cents"])
    w.note(
      `research/${name}/${name}.md`,
      "research",
      "status: current\nabout: []\n",
      "What I found.\n\n## Files\n\n## My notes\n",
    );
  const saved = w.save(["new-cents", "--about", "shop", "--replaces", "old-cents"]);
  assert.equal(saved.status, 0, saved.stderr);
  assert.match(
    w.text("research/old-cents/old-cents.md"),
    /status: replaced\n[\s\S]*---\n\nReplaced by \[\[new-cents\]\]\.\n\nWhat I found\./,
  );
  assert.match(saved.stdout, /^Saved research\/new-cents\/new-cents\.md, current\./);
  assert.match(w.text("research/new-cents/new-cents.md"), /repos:\n {2}- "\[\[shop\]\]"/);
});

test("a repo's hub is made from its checkout when there's none, and a replaced hub leads to the one that stayed", () => {
  const w = savingWorld(shop([]));
  w.sh(`rm "${w.root}/repos/shop.md"`);
  const { status, stderr } = w.save(["--repo", "."], "## origin\n- Totals round half-up\n");
  assert.equal(status, 0, stderr);
  assert.match(w.text("repos/origin.md"), /origin: .*origin\.git/);
  w.note("topics/till.md", "topic", "status: replaced\n", "Replaced by [[tills]].\n\n## Now\n\n## My notes\n");
  w.note("topics/tills.md", "topic", "", "Where cash goes.\n\n## Now\n\n## My notes\n");
  assert.equal(w.save([], "## till\n- A till holds two drawers\n").status, 0);
  assert.deepEqual(w.now("topics/tills.md"), [`- A till holds two drawers, [[${today}]]`]);
});

test("a to-do and an idea are each saved in one step, and one like an open one is pointed to instead", () => {
  const w = savingWorld(shop([]));
  w.put(
    "templates/idea.md",
    "---\ntype: idea\nstatus: exploring\nrepos: []\nabout: []\nday: []\nupdated:\n---\n\n## Files\n\n## My notes\n",
  );
  const todo = w.save(["--todo", "Retry declined cards", "--repo", "."], "Dana asked for it.\n\n- once only\n");
  assert.equal(todo.status, 0, todo.stderr);
  const note = w.text("todos/Retry declined cards.md");
  assert.match(
    note,
    /status: open\n[\s\S]*repos:\n {2}- "\[\[shop\]\]"\n---\n\nDana asked for it\.\n\n- once only\n\n## My notes\n/,
  );
  assert.match(note, new RegExp(`day:\\n {2}- "\\[\\[${today}\\]\\]"`));
  const before = w.all();
  const like = w.save(["--todo", "Retry a declined card twice"], "Again.\n");
  assert.equal(like.status, 1);
  assert.match(like.stderr, /todos\/Retry declined cards\.md.*--anyway/s);
  assert.deepEqual(w.all(), before);
  assert.equal(w.save(["--todo", "Retry a declined card twice", "--anyway"], "Again.\n").status, 0);
  assert.equal(w.save(["--todo", "Paint the shed"]).status, 0);
  // Done, it's no longer in the way.
  assert.equal(w.save(["Paint the shed", "--status", "done"]).status, 0);
  assert.match(w.text("todos/Paint the shed.md"), /status: done/);
  assert.equal(w.save(["--todo", "Paint the big shed"]).status, 0);

  const idea = w.save(["--idea", "loyalty-points", "--repo", "."], "Points for every order.\n");
  assert.equal(idea.status, 0, idea.stderr);
  assert.match(w.text("ideas/loyalty-points/loyalty-points.md"), /---\n\nPoints for every order\.\n\n## Files\n/);
  assert.match(w.save(["--idea", "points-for-loyalty"], "Same.\n").stderr, /ideas\/loyalty-points\/loyalty-points\.md/);
});

test("a decision leaves a hub only when the save names the newer line on that hub that replaces it", () => {
  const w = savingWorld(
    shop([DECISION, "- Totals round half-up, [[2026-11-04]]", "- Shipping is flat, [[2026-10-01]]"]),
  );
  const before = w.all();
  for (const [reason, why] of [
    ["event", /doesn't open like an event/],
    ["done", /isn't a plan's line/],
    ["Nothing like it", /opens with/],
    ["Prices are whole", /itself/],
    ["Shipping is", /older/],
  ] as const) {
    const { status, stderr } = w.save([], `## shop\n> Prices are whole => ${reason}\n`);
    assert.equal(status, 1);
    assert.match(stderr, why);
  }
  assert.deepEqual(w.all(), before);
  const { status, stderr } = w.save(
    [],
    "## shop\n> Prices are whole => Prices are whole cents and\n- Prices are whole cents and hold a currency\n",
  );
  assert.equal(status, 0, stderr);
  assert.ok(!w.text("repos/shop.md").includes(DECISION));
  assert.ok(w.text("history/shop history.md").includes(`\n${DECISION}\n`));
});

test("a claim that differs only in the date or link it ends in is a new one", () => {
  const w = savingWorld(
    shop(["- Support for v1 ends 2026-12-31, [[x]], 2026-11-02", "- The owner is [[Lee]], [[x]], 2026-11-02"]),
  );
  assert.equal(
    w.save([], "## shop\n~ Support for v1 => Support for v1 ends 2027-06-30\n~ The owner is => The owner is [[Dana]]\n")
      .status,
    0,
  );
  assert.deepEqual(w.now(), [
    `- Support for v1 ends 2027-06-30, [[${today}]]`,
    `- The owner is [[Dana]], [[${today}]]`,
  ]);
  w.save([], "## shop\n- The till opens at [[nine]]\n- The till opens at [[ten]]\n");
  assert.equal(w.now().length, 4);
  // Said again from another day or record, it's still the same one.
  w.save([], "## shop\n- The till opens at [[ten]], [[y]], 2026-11-09\n");
  assert.equal(w.now().length, 4);
});

/** Saves a line of the shop's hub with the gift cards plan as its record. */
const saved = (w: ReturnType<typeof savingWorld>, line: string) => {
  const { status, stderr } = w.save(["plans/gift-cards"], `## shop\n${line}\n`);
  assert.equal(status, 0, stderr);
  return w.now();
};

test("a line whose words end in its record's link already has it once, and links it quotes stay as they are", () => {
  const w = savingWorld(shop([]));
  plan(w);
  const lines = [
    `- Refunds go to the card, [[gift-cards]], ${today}`,
    "- Codes expire, [[gift-cards]], 2026-11-02",
    `- A line ending in \`[[x]], [[x]]\` is wrong, [[gift-cards]], ${today}`,
  ];
  saved(w, "- Refunds go to the card, [[gift-cards]].");
  saved(w, "- Codes expire, [[gift-cards]], [[gift-cards]], 2026-11-02");
  assert.deepEqual(saved(w, "- A line ending in `[[x]], [[x]]` is wrong"), lines);
  // Another note's link and a day are the claim's own words.
  const other = "- Tills stopped using [[old-cents]], 2026-11-02";
  assert.deepEqual(saved(w, other), [...lines, `${other}, [[gift-cards]], ${today}`]);
});

test("a line ending in its record's link is known when it's saved again, that day or later", () => {
  const lines = [
    "- Refunds go to the card, [[gift-cards]], 2026-11-02",
    "- Codes expire, see [[gift-cards]], 2026-11-02",
    "- Cards are sold in the shop, [[gift-cards]], [[gift-cards]], 2026-11-02",
  ];
  const w = savingWorld(shop(lines));
  plan(w);
  assert.deepEqual(saved(w, "- Refunds go to the card, [[gift-cards]]"), lines);
  assert.deepEqual(saved(w, "~ Refunds go => Refunds go to the card, [[gift-cards]]"), lines);
  assert.deepEqual(saved(w, "- Codes expire, see [[gift-cards]]"), lines);
  assert.deepEqual(saved(w, "- Codes expire, see [[gift-cards]], 2026-11-02"), lines);
  assert.deepEqual(saved(w, "- Cards are sold in the shop, [[gift-cards]]"), lines);
  // A line that has it twice from before can still be put right.
  const once = "- Cards are sold in the shop, [[gift-cards]], 2026-11-02";
  assert.deepEqual(saved(w, `~ Cards are sold => ${once.slice(2)}`), [...lines.slice(0, 2), once]);
});

test("an event's claim isn't kept by another line that only shares a word with it", () => {
  const event =
    '- "feat: Tills" merged, https://github.com/acme/shop/pull/3: a till holds two drawers since one jams, [[2026-11-03]]';
  const w = savingWorld(shop([event]));
  assert.match(w.save([], '## shop\n- The till screen is blue\n> "feat: Tills" => event\n').stderr, /also says/);
  const kept = w.save([], '## shop\n- Tills hold two drawers, as one jams\n> "feat: Tills" => event\n');
  assert.equal(kept.status, 0, kept.stderr);
});

test("only planned work leaves with a finished plan, once every plan it's about is finished", () => {
  const pricing = "- Plans are billed per seat, since usage billing confused people, [[gift-cards]], 2026-11-02";
  const both = "- Planned [[gift-cards]], then [[refunds]], 2026-11-02";
  const w = savingWorld(shop([pricing, both]));
  plan(w);
  plan(w, "plans/refunds", "refunds");
  w.vault(["set", "gift-cards", "status", "completed"]);
  const { status, stderr } = w.save([], "## shop\n> Plans are => done\n> Planned => done\n");
  assert.equal(status, 1);
  assert.match(stderr, /Plans are.*isn't a plan's line/);
  assert.match(stderr, /\[\[refunds\]\].*isn't completed/);
});

test("a save cut off between two hubs is finished by the same call", () => {
  const w = savingWorld(shop([DECISION]));
  const text =
    "## shop\n> Prices are whole => Prices are whole cents and\n- Prices are whole cents and hold a currency\n\n## tills (topic): Where cash goes.\n- A till holds two drawers\n";
  w.sh(`mkdir -p "${w.root}/topics" && chmod 500 "${w.root}/topics"`);
  assert.equal(w.save([], text).status, 1);
  w.sh(`chmod 700 "${w.root}/topics"`);
  for (const _ of [1, 2]) {
    const { status, stderr } = w.save([], text);
    assert.equal(status, 0, stderr);
  }
  assert.equal(w.now().length, 1);
  assert.deepEqual(w.now("topics/tills.md"), [`- A till holds two drawers, [[${today}]]`]);
  assert.equal(w.text("history/shop history.md").split(DECISION).length, 2);
});

test("a new hub named twice in one save is made once, whatever its name can't hold", () => {
  const w = savingWorld(shop([]));
  const { status, stderr } = w.save(
    [],
    "## AB-1: Pay/refund (feature): Paying.\n- One\n\n## AB-1: Pay/refund (feature): Paying.\n- Two\n",
  );
  assert.equal(status, 0, stderr);
  assert.equal(w.now("features/AB-1 Pay refund.md").length, 2);
});

test("a repo whose hub was joined to another leads to the one that stayed, its events left behind", () => {
  const w = savingWorld(shop(["- v2.4.0 released, [[x]], 2026-11-02", "- Totals round, [[x]], 2026-11-02"]));
  w.note("repos/store.md", "repo", "origin:\naliases: []\n", "The store.\n\n## Now\n\n## My notes\n");
  w.vault(["join", "store", "shop"]);
  assert.deepEqual(w.now("repos/store.md"), ["- Totals round, [[x]], 2026-11-02"]);
  assert.match(w.text("history/store history.md"), /v2\.4\.0 released/);
  assert.equal(w.vault(["repo", "."]), "repos/store.md");
  w.save(["--repo", "."], "## store\n- It opens at nine\n");
  assert.equal(w.now("repos/store.md").length, 2);
  w.note("research/r/r.md", "research", "status: current\nrepos: []\n", "Found.\n\n## Files\n\n## My notes\n");
  w.save(["r", "--repo", "."]);
  assert.match(w.text("research/r/r.md"), /repos:\n {2}- "\[\[store\]\]"/);
});

test("one line is changed one way in a save", () => {
  const w = savingWorld(shop([DECISION]));
  const before = w.all();
  const correct = "~ Prices are whole => Prices are cents and a currency\n";
  for (const more of [
    "~ Prices are => Prices are euros\n",
    "- Prices hold a currency\n> Prices are whole => Prices hold a\n",
  ]) {
    const { status, stderr } = w.save([], `## shop\n${correct}${more}`);
    assert.equal(status, 1);
    assert.match(stderr, /twice/);
  }
  assert.deepEqual(w.all(), before);
});

test("an event with a claim in it leaves once the claim has its own line, and a plan's line once the plan is finished", () => {
  const event = '- "feat: Tills" merged, https://github.com/acme/shop/pull/3: a till holds two drawers, [[2026-11-03]]';
  const planned = "- Planned gift cards as a second tender, [[gift-cards]], 2026-11-03";
  const w = savingWorld(shop([event, planned]));
  plan(w);
  const before = w.all();
  assert.match(w.save([], '## shop\n> "feat: Tills" => event\n').stderr, /also says.*a till holds two drawers/s);
  assert.match(w.save([], "## shop\n> Planned gift cards => done\n").stderr, /gift-cards.*isn't completed/s);
  assert.deepEqual(w.all(), before);
  const saved = w.save(
    ["gift-cards", "--finished"],
    '## shop\n- A till holds two drawers\n> "feat: Tills" => event\n> Planned gift cards => done\n',
  );
  assert.equal(saved.status, 0, saved.stderr);
  assert.deepEqual(w.now(), [`- A till holds two drawers, [[gift-cards]], ${today}`]);
  assert.ok(w.text("history/shop history.md").includes(`${event}\n${planned}\n`));
});

test("a bare event is never added, and any on a hub goes to its history with the next save", () => {
  const event = "- v2.4.0 released, https://github.com/acme/shop/releases/tag/v2.4.0, [[2026-11-03]]";
  const w = savingWorld(shop([event, DECISION]));
  const refused = w.save([], '## shop\n- "feat: Retry" merged, https://github.com/acme/shop/pull/12\n');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /only an event/);
  assert.ok(w.now().includes(event));
  const { status, stdout } = w.save([], "## shop\n- Checkout retries a declined card once\n");
  assert.equal(status, 0);
  assert.deepEqual(w.now(), [DECISION, `- Checkout retries a declined card once, [[${today}]]`]);
  assert.match(stdout, /1 event moved to \[\[shop history\]\]/);
  // A line on a hub changes no other way, so none leaves it unrecorded.
  for (const args of [
    ["add", "shop", "Now", "- x"],
    ["add", "shop", "## Now", "- x"],
  ])
    assert.match(w.vault(args), /^1: .*vault save/);
  assert.equal(w.sh(`printf '### A\\n\\nx\\n' | "${w.bin}" vault put shop Now`).status, 1);
});

test("a line the user wrote is never moved or reworded, even one that looks like an event", () => {
  const nested = "- Ask before a refund, [[2026-11-02]]";
  const w = savingWorld(shop([MINE, "v2.4.0 released, [[2026-11-03]]", nested, "  - over 50", DECISION]));
  const before = w.all();
  for (const mark of ["~ Dana owns => Lee owns the till", "> Dana owns => event", "~ Ask before => Never refund"]) {
    const { status, stderr } = w.save([], `## shop\n${mark}\n`);
    assert.equal(status, 1, mark);
    assert.match(stderr, /the user's/);
  }
  assert.deepEqual(w.all(), before);
  w.save([], "## shop\n- Lee owns the till from December\n");
  assert.deepEqual(w.now().slice(0, 4), [MINE, "v2.4.0 released, [[2026-11-03]]", nested, "  - over 50"]);
});

test("a save that's refused has changed nothing, every reason given at once", () => {
  const w = savingWorld(shop([DECISION, "- Prices are shown with tax, [[2026-11-03]]"]));
  plan(w);
  const before = w.all();
  const { status, stderr } = w.save(
    ["gift-cards", "--finished", "--about", "nowhere"],
    "## shop\n- A good fact\n~ Prices are => x\n~ Totals => y\n\n## tills\n- A till holds two drawers\n",
  );
  assert.equal(status, 1);
  assert.match(stderr, /^Nothing saved:/);
  for (const why of [
    /nowhere/,
    /Prices are.*2 lines.*whole cents.*shown with tax/s,
    /Totals/,
    /tills \(feature\|topic\|person\)/,
  ])
    assert.match(stderr, why);
  assert.deepEqual(w.all(), before);
  for (const [args, text] of [
    [[], "- A fact with no hub\n"],
    [[], "## shop\n* A fact\n"],
    [[], "## shop\n~ Prices are whole\n"],
    [["--status", "done"], "## shop\n- A fact\n"],
    [["shop"], "## shop\n- A fact\n"],
    [["plans/gift-cards/status.md"], "## shop\n- A fact\n"],
    [["--todo", "x", "--idea", "y"], ""],
    [["--status", "done", "--finished", "gift-cards"], undefined],
  ] as const)
    assert.notEqual(w.save([...args], text).status, 0, JSON.stringify(args));
  assert.deepEqual(w.all(), before);
});

test("a correction made twice, or cut off halfway, ends as one", () => {
  const w = savingWorld(shop(["- Totals round down, [[2026-11-02]]", DECISION]));
  const text = "## shop\n~ Totals round down => Totals round half-up\n> Prices are whole => Totals round half-up\n";
  // The history written, the hub not yet: what a crash between the two would leave.
  w.save([], text);
  const [hub, history] = [w.text("repos/shop.md"), w.text("history/shop history.md")];
  w.put(
    "repos/shop.md",
    shop(["- Totals round down, [[2026-11-02]]", DECISION]).replace("SHOP", w.git(["remote", "get-url", "origin"])),
  );
  assert.equal(w.save([], text).status, 0);
  assert.equal(w.text("repos/shop.md"), hub);
  assert.equal(w.text("history/shop history.md"), history);
  assert.equal(w.save([], text).status, 0);
  assert.equal(w.text("repos/shop.md"), hub);
  assert.equal(w.text("history/shop history.md"), history);
});

test("lines that share a record or a rare name with a new one are named, since they may be out of date", () => {
  const w = savingWorld(
    shop([DECISION, "- `total()` rounds down, [[2026-11-02]]", "- Tills hold cash, [[2026-11-02]]"]),
  );
  const { stdout } = w.save([], "## shop\n- `total()` rounds half-up now\n");
  assert.match(stdout, /out of date[\s\S]*`total\(\)` rounds down/);
  assert.doesNotMatch(stdout, /Prices are|Tills hold/);
});

test("a hub grown long is said to be, with the lines ready to leave, and the fact is saved", () => {
  const event = '- "feat: Tills" merged, https://github.com/acme/shop/pull/3: a till holds two drawers, [[2026-11-03]]';
  const planned = "- Planned loyalty points for every order over fifty, [[points]], 2026-11-03";
  const facts = Array.from({ length: 30 }, (_, i) => `- Fact ${i} stands, [[2026-11-0${(i % 9) + 1}]]`);
  const w = savingWorld(shop([event, planned, MINE, ...facts]));
  plan(w, "plans/completed/2026-11-05-points", "points");
  w.vault(["set", "points", "status", "completed"]);
  const { status, stdout } = w.save([], "## shop\n- Totals round half-up\n");
  assert.equal(status, 0);
  assert.ok(w.now().includes(`- Totals round half-up, [[${today}]]`));
  assert.match(stdout, /\[\[shop\]\] has grown long: 34 lines/);
  assert.match(stdout, /^> "feat: Tills" merged,.* => event$/m);
  assert.match(stdout, /^> Planned loyalty points for every order.* => done$/m);
  assert.doesNotMatch(stdout, /Dana owns/);
  assert.match(stdout, /Once that's done: [^\n]*\n$/);
  // A tidy is told the same, of every long hub.
  assert.match(w.vault(["check"]), /^long repos\/shop\.md 34 \d+$/m);
  assert.ok(stdout.includes(w.vault(["check", "shop"]).split("grown long")[1] ?? "nothing"));
  // Sent back as printed, they leave, and it isn't said again until ten newer lines are on it.
  const lines = stdout
    .split("\n")
    .filter((line) => line.startsWith("> "))
    .join("\n");
  const sent = w.save([], `## shop\n- A till holds two drawers\n${lines}\n`);
  assert.equal(sent.status, 0, sent.stderr);
  assert.match(w.text("repos/shop.md"), new RegExp(`condensed: ${today}`));
  assert.ok(!w.now().includes(event) && !w.now().includes(planned) && w.now().includes(MINE));
  assert.doesNotMatch(w.save([], "## shop\n- One more\n").stdout, /grown long/);
  w.vault(["set", "shop", "condensed", "2026-11-20"]);
  const more = Array.from({ length: 10 }, (_, i) => `- New ${i}\n`).join("");
  assert.match(w.save([], `## shop\n${more}`).stdout, /grown long/);
});

test("two hubs for one thing are joined, every line of both still on the hub that stays or in its history", () => {
  const w = savingWorld(shop([]));
  const both = "- A till holds two drawers, [[2026-11-02]]";
  const again = "- A till holds two drawers, [[2026-11-04]]";
  const theirs = "- Tills open at nine, [[2026-11-03]]";
  w.note(
    "topics/tills.md",
    "topic",
    "repos: []\naliases: []\n",
    `Where cash goes.\n\n## Now\n\n${both}\n\n## My notes\n`,
  );
  const till = `One till.\n\n## Now\n\n${both}\n${again}\n${theirs}\n${MINE}\n\n## My notes\n\nMine.\n`;
  w.note("topics/till.md", "topic", 'repos: ["[[shop]]"]\naliases: [drawer]\n', till);
  assert.match(w.vault(["join", "tills", "till"]), /1 line moved there, 1 line to \[\[tills history\]\]/);
  const joined = () => {
    assert.deepEqual(w.now("topics/tills.md"), [both, theirs]);
    assert.match(w.text("topics/tills.md"), /repos:\n {2}- "\[\[shop\]\]"[\s\S]*aliases:\n {2}- till\n {2}- drawer/);
    assert.match(
      w.text("topics/till.md"),
      /\n---\n\nReplaced by \[\[tills\]\]\.\n\nOne till\.\n\n## Now\n\n- Dana owns the till\n\n## My notes\n\nMine\.\n$/,
    );
    assert.match(w.text("topics/till.md"), /^status: replaced$/m);
    assert.equal(w.text("history/tills history.md").split(again).length, 2);
  };
  joined();
  // Cut off before the other hub was changed, and run again.
  w.note("topics/till.md", "topic", 'repos: ["[[shop]]"]\naliases: [drawer]\n', till);
  w.vault(["join", "tills", "till"]);
  joined();
  assert.doesNotMatch(w.vault(["check"]), /duplicate/);
  assert.match(w.vault(["join", "tills", "tills"]), /^1: /);
  assert.match(w.vault(["join", "till", "tills"]), /^1: .*replaced itself/);
});

const webs = (w: ReturnType<typeof savingWorld>) =>
  ["acme", "other"].map((owner) => {
    const at = join(w.top, owner, "web");
    mkdirSync(at, { recursive: true });
    w.git(["init", "-q"], at);
    w.git(["remote", "add", "origin", `https://github.com/${owner}/web.git`], at);
    return at;
  }) as [string, string];

test("two repos and a hub none has claimed", () => {
  const w = savingWorld(shop([]));
  const [acme, other] = webs(w);
  w.vault(["new", "research", "slow"]);
  w.note("repos/web.md", "repo");
  assert.equal(w.save(["slow", "--repo", acme, "--repo", other]).status, 1);
});

test("the same for a to-do", () => {
  const w = savingWorld(shop([]));
  const [acme, other] = webs(w);
  w.note("repos/web.md", "repo");
  const before = w.all();
  assert.equal(w.save(["--todo", "Share it", "--repo", acme, "--repo", other], "x\n").status, 1);
  assert.deepEqual(w.all(), before);
});

test("an opening that stops inside code still finds its line", () => {
  const w = savingWorld(
    shop([
      "- The till runs `npm run build --prod` first, [[old]], 2026-11-02",
      "- The till runs `npm run test --all` last, [[old]], 2026-11-02",
    ]),
  );
  const { status, stderr } = w.save(
    [],
    "## shop\n~ The till runs `npm run build => The till runs `make build` first\n",
  );
  assert.equal(status, 0, stderr);
});

test("filing a review of .github removes its copy", () => {
  const w = savingWorld(shop([]));
  const at = join(w.top, "x", ".github");
  mkdirSync(at, { recursive: true });
  w.git(["init", "-q"], at);
  w.git(["remote", "add", "origin", "https://github.com/acme/.github.git"], at);
  w.git(["commit", "-q", "--allow-empty", "-m", "x"], at);
  // Where `wbc pr fetch 12` puts it.
  const copy = join(w.env.TMPDIR ?? "", "review-github-12");
  w.git(["worktree", "add", "-q", "--detach", copy], at);
  const file = w.vault(["new", "review", "12", at]);
  assert.equal(file, "reviews/github/active/github-12.md");
  assert.equal(w.vault(["records", "reviews", at]), "reviews/github");
  w.wbc(["review", "file", join(w.root, file), "merged"], at);
  assert.equal(existsSync(copy), false);
});

test("a line can leave a hub with the longest name", () => {
  const w = savingWorld(shop([]));
  const name = "n".repeat(195);
  w.save([], `## ${name} (topic): Drift.\n- It does\n`);
  w.vault(["new", "research", "slow"]);
  const before = w.all();
  const { status } = w.save(["slow"], `## ${name}\n~ It does => It doesn't\n`);
  if (status) assert.deepEqual(w.all(), before);
});

test("a fact goes on the hub it names", () => {
  const w = savingWorld(shop([]));
  w.note("topics/What.md", "topic");
  w.note("topics/What?.md", "topic");
  w.save([], "## What?\n- It drifts\n");
  assert.match(w.text("topics/What?.md"), /It drifts/);
});
