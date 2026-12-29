import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parseNote } from "../../src/vault/text.ts";
import { onceRead, whileHeld } from "../held.ts";
import { errors } from "../world.ts";
import { today, vaultWorld } from "./vault.ts";

const MINE = "\n## My notes\n\nMine, [[shop]].\n";
/** The text of a hub, its properties and what an agent wrote given, the user's own part below it always the same. */
const hub = (properties: string, body: string) => `---\n${properties}---\n\n${body}${MINE}`;

function changing(properties = "type: topic\n", body = "One.\n") {
  const w = vaultWorld();
  w.put("topics/till.md", hub(properties, body));
  return { ...w, till: () => w.text("topics/till.md") };
}

test("one value replaces a property, several make a list, and a list stays one", () => {
  const w = changing("type: topic\nseen: [a, b]\nstatus: old\n");
  w.vault(["set", "till", "status", "a: b"]);
  w.vault(["set", "till", "seen", "c"]);
  w.vault(["set", "till", "repos", "[[shop]]", "[[web]]"]);
  w.vault(["set", "till", "aliases", "Cash"]);
  assert.equal(
    w.till(),
    hub(
      'type: topic\nseen:\n  - c\nstatus: "a: b"\nrepos:\n  - "[[shop]]"\n  - "[[web]]"\naliases:\n  - Cash\n',
      "One.\n",
    ),
  );
});

test("pushing adds a value to a list once", () => {
  const w = changing("type: topic\ntags: [a]\n");
  for (const tag of ["b", "a", "b"]) w.vault(["push", "till", "tags", tag]);
  assert.equal(w.till(), hub("type: topic\ntags:\n  - a\n  - b\n", "One.\n"));
});

test("a comment after a property is no part of it, and stays when it's changed", () => {
  const own = `status: open # till Friday
aliases: [Cash, "Desk # 1"]  # two
tags: # mine
  - a # first
  - "b # c" # second
  - d
seen:
  # Dana's
  - e
type: topic
`;
  const w = changing(own);
  assert.deepEqual(parseNote(w.till()).properties, {
    ...{ status: ["open"], aliases: ["Cash", "Desk # 1"], tags: ["a", "b # c", "d"], seen: ["e"], type: ["topic"] },
  });
  w.vault(["set", "till", "status", "done"]);
  for (const name of ["aliases", "tags", "seen"]) w.vault(["push", "till", name, "new"]);
  assert.equal(
    w.till(),
    hub(
      `status: done # till Friday
aliases:  # two
  - Cash
  - "Desk # 1"
  - new
tags: # mine
  - a # first
  - "b # c" # second
  - d
  - new
seen:
  # Dana's
  - e
  - new
type: topic
`,
      "One.\n",
    ),
  );
  w.vault(["set", "till", "tags", "f"]);
  assert.match(w.till(), /^tags: # mine\n {2}# first\n {2}# second\n {2}- f\nseen:$/m);
});

test("each comment in a list in brackets over several lines stays when it's changed", () => {
  const w = changing("type: topic\ntags: [a, # first\n  # Dana's\n  b, # second\n  c] # last\n");
  w.vault(["push", "till", "tags", "new"]);
  const comments = "tags: # first\n  # Dana's\n  # second\n  # last\n";
  assert.equal(w.till(), hub(`type: topic\n${comments}  - a\n  - b\n  - c\n  - new\n`, "One.\n"));
  w.vault(["set", "till", "tags", "d"]);
  assert.equal(w.till(), hub(`type: topic\n${comments}  - d\n`, "One.\n"));
});

test("a mark that starts no comment is part of a property", () => {
  const values = {
    gist: "C# notes",
    about: "[[shop#Now]]",
    title: '"Desk # 1" # one',
    name: "'It''s # 1' # one",
    said: "Dana's # till Friday",
    more: '"never closed # here',
    link: "https://e.co/#top",
    list: "[a#b, 'c # d', # one",
  };
  const note = `---\n${Object.entries(values)
    .map(([name, value]) => `${name}: ${value}\n`)
    .join("")}  e]\n---\n`;
  assert.deepEqual(parseNote(note).properties, {
    gist: ["C# notes"],
    about: ["[[shop#Now]]"],
    title: ["Desk # 1"],
    name: ["It''s # 1"],
    said: ["Dana's"],
    more: ['"never closed # here'],
    link: ["https://e.co/#top"],
    list: ["a#b", "c # d", "e"],
  });
});

test("a line goes at the end of its heading's section, or under a new heading above the user's own", () => {
  const w = changing("type: topic\n", "One.\n\n## Soon\n\n- a\n\n### Sub\n\n- b\n\n## Later\n");
  w.vault(["add", "till", "Soon", "- c"]);
  w.vault(["add", "till", "## Later", "- d"]);
  w.vault(["add", "till", "New", "- `e` $(f)"]);
  assert.equal(
    w.till(),
    hub("type: topic\n", "One.\n\n## Soon\n\n- a\n\n### Sub\n\n- b\n- c\n\n## Later\n\n- d\n\n## New\n\n- `e` $(f)\n"),
  );
});

test("nothing is ever written under the user's own notes", () => {
  const w = changing();
  const before = w.till();
  assert.equal(w.vault(["add", "till", "My notes", "- x"]), "1: ## My notes is the user's: agents never write there");
  const { status } = w.sh(`printf '### A\\n\\nx\\n' | "${w.bin}" vault put till 'My notes'`);
  assert.equal(status, 1);
  assert.equal(w.till(), before);
});

test("each block put replaces its namesake, the rest of the section and note staying as they are", () => {
  const w = changing("type: topic\n", "One.\n\n## EOD\n\nintro\n\n### Done\n\n- old\n\n### Mood\n\n- fine\n");
  const put = (text: string) => w.sh(`"${w.bin}" vault put till EOD <<'EOF'\n${text}EOF`);
  assert.equal(put("### Done\n\n- new\n\n### Blockers\n\n- None\n").status, 0);
  assert.equal(
    w.till(),
    hub(
      "type: topic\n",
      "One.\n\n## EOD\n\nintro\n\n### Done\n\n- new\n\n### Mood\n\n- fine\n\n### Blockers\n\n- None\n",
    ),
  );
  const before = w.till();
  for (const text of ["x\n\n### A\n", "### A\n\n## B\n", ""]) assert.equal(put(text).status, 1, text);
  assert.equal(w.till(), before);
});

test("touching a record dates it, links today's note and lists its files, keeping lines the user put there", () => {
  const w = vaultWorld();
  w.put(
    "plans/cart/cart.md",
    "---\ntype: plan\n---\n\nA plan.\n\n## Files\n\n- [Chat](https://x.y)\n- [gone.md](gone.md)\n",
  );
  w.put("plans/cart/tasks/01 (a) [b].md", "x\n");
  w.put("plans/cart/.hidden", "x\n");
  const [year, month] = today.split("-");
  for (let i = 0; i < 2; i++) assert.equal(w.vault(["touch", "cart"]), `daily/${year}/${month}/${today}.md`);
  assert.equal(
    w.text("plans/cart/cart.md"),
    `---\ntype: plan\nday:\n  - "[[${today}]]"\nupdated: ${today}\n---\n\nA plan.\n\n## Files\n\n- [Chat](https://x.y)\n\n` +
      "- [tasks/01 (a) \\[b\\].md](tasks/01%20%28a%29%20%5Bb%5D.md)\n",
  );
  assert.match(w.vault(["files", "shop"]), /isn't a plan, research or idea folder's own note$/);
});

test("two sessions changing one note at the same moment both land, and leave nothing behind", () => {
  const old = Array.from({ length: 4 }, (_, i) => `- Till old${i} is shut, [[2026-11-02]]\n`).join("");
  const w = changing("type: topic\n", `One.\n\n## Now\n\n${old}`);
  const adds = Array.from({ length: 4 }, (_, i) => `"${w.bin}" vault add till Log "- line ${i}" &`).join("\n");
  const saves = Array.from({ length: 4 }, (_, i) => [
    `printf '## till\\n- Till ${i} is open\\n~ Till old${i} => Till new${i} is shut\\n'`,
    `"${w.bin}" vault save - > /dev/null &`,
  ]).map((parts) => parts.join(" | "));
  const pushes = Array.from({ length: 4 }, (_, i) => `"${w.bin}" vault push till tags t${i} &`).join("\n");
  const { stderr } = w.sh(`${adds}\n${saves.join("\n")}\n${pushes}\nwait`);
  assert.equal(errors(stderr), "");
  const history = w.text("history/till history.md");
  for (let i = 0; i < 4; i++) {
    assert.match(w.till(), new RegExp(`^- line ${i}$`, "m"));
    assert.match(w.till(), new RegExp(`^- Till ${i} is open, `, "m"));
    assert.match(w.till(), new RegExp(`^- Till new${i} is shut, `, "m"));
    assert.match(history, new RegExp(`^- Till old${i} is shut, `, "m"));
  }
  for (let i = 0; i < 4; i++) assert.match(w.till(), new RegExp(`^ {2}- t${i}$`, "m"));
  assert.ok(w.till().endsWith(MINE));
  assert.equal(w.sh(`ls -A "${w.root}/topics"`).stdout, "till.md\n");
});

/** Where today's note goes. */
const DAYS = `daily/${today.slice(0, 4)}/${today.slice(5, 7)}`;

test("a day note another session makes meanwhile is the one given, and keeps what's on it", () => {
  const w = changing();
  const note = `${w.root}/${DAYS}/${today}.md`;
  const template = `${w.root}/templates/day.md`;
  // The call waits on its template, a pipe, until the other session has made the note and written in it.
  const { stdout, stderr } = w.sh(`mkdir -p "${w.root}/templates" "${w.root}/${DAYS}"
rm -f "${template}" && mkfifo "${template}"
"${w.bin}" vault new day ${today} &
exec 3> "${template}"
echo "- theirs" > "${note}"
printf '## Standup\\n' >&3
exec 3>&-
wait`);
  assert.equal(stderr, "");
  assert.equal(stdout, `${note}\n`);
  assert.equal(readFileSync(note, "utf8"), "- theirs\n");
  assert.equal(w.sh(`ls -A "${w.root}/${DAYS}"`).stdout, `${today}.md\n`);
});

test("a day note another session makes just after this one looked for it is the one given", () => {
  const w = vaultWorld();
  const note = `${DAYS}/${today}.md`;
  w.put(`${DAYS}/kept.md`, "Kept.\n");
  const said = onceRead(
    join(w.root, DAYS),
    () => w.put(note, "- theirs\n"),
    () => w.vault(["new", "day", today]),
  );
  assert.equal(said, note);
  assert.equal(w.text(note), "- theirs\n");
});

test("a change half written by one session is never taken for a note by another", () => {
  const w = changing();
  w.put("topics/.vault-note.abc123/other.md", "---\ntype: topic\n---\n\nHalf.\n");
  w.sh(`mkdir "${w.root}/topics/.till.md.lock" && chmod 000 "${w.root}/topics/.till.md.lock"`);
  assert.doesNotMatch(w.vault(["find", "--type", "topic"]), /other/);
  assert.match(w.vault(["add", "other", "Now", "- x"]), /^1: no note named other/);
  w.sh(`rmdir "${w.root}/topics/.till.md.lock"`);
});

test("a call told to stop finishes the change it's on, so no later one is kept waiting", () => {
  const w = vaultWorld("work");
  w.put("topics/till.md", hub("type: topic\nstatus: old\n", "One.\n"));
  writeFileSync(join(w.home, "obsidian"), "wait");
  const lock = `${w.root}/topics/.till.md.lock`;
  w.sh(`"${w.bin}" vault set till status live & call=$!
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30; do [ -d "${lock}" ] && break; sleep 0.1; done
sleep 0.1; kill -TERM $call; wait $call`);
  assert.equal(existsSync(lock), false);
  assert.match(w.text("topics/till.md"), /^status: live$/m);
});

test("a note keeps its mode, and one that's a link is written where it points", () => {
  const w = changing();
  const path = join(w.root, "topics/till.md");
  w.sh(`chmod 600 "${path}" && ln -s "${path}" "${w.root}/topics/linked.md"`);
  w.vault(["add", "topics/linked.md", "Log", "- x"]);
  w.vault(["set", "till", "status", "live"]);
  assert.equal(statSync(path).mode & 0o777, 0o600);
  assert.match(w.till(), /^- x$/m);
  assert.equal(existsSync(join(w.root, "topics/linked.md")), true);
});

test("a note a synced folder holds for a moment is still changed", () => {
  const w = changing();
  whileHeld(
    (path) => path.endsWith("topics/till.md"),
    3,
    () => w.vault(["set", "till", "status", "open"]),
  );
  assert.equal(w.till(), hub("type: topic\nstatus: open\n", "One.\n"));
});
