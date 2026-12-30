import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PAST_GUIDE } from "../../src/setup/past-guide.ts";
import { PLUGIN } from "../../src/shell.ts";
import { snapshot, world } from "../world.ts";

const PRESETS = join(PLUGIN, "presets/knowledge");
const guide = readFileSync(join(PRESETS, "Vault guide.md"), "utf8");
const FOLDERS =
  "daily templates bases repos features topics people todos plans plans/completed research ideas reviews history";

/** A folder to lay out, holding the files given, and `wbc setup layout` on it. */
function laid(files: Record<string, string> = {}) {
  const w = world({ vault: false });
  const vault = join(w.home, "my vault");
  for (const [path, text] of Object.entries(files)) w.write(path, text, vault);
  const layout = (...args: string[]) => {
    const { status, stdout, stderr } = w.wbc(["setup", "layout", ...args, vault]);
    return status ? [`${status}: ${stderr.trimEnd()}`] : stdout.trimEnd().split("\n");
  };
  return { ...w, vault, layout, text: (path: string) => w.read(join(vault, path)) };
}
/** Every file of a vault laid out whole, with more or other ones. */
const whole = (more: Record<string, string> = {}): Record<string, string> => ({
  "Vault guide.md": guide,
  ...Object.fromEntries(
    ["bases", "templates"].flatMap((folder) =>
      readdirSync(join(PRESETS, folder)).map((name) => [
        `${folder}/${name}`,
        readFileSync(join(PRESETS, folder, name), "utf8"),
      ]),
    ),
  ),
  ...more,
});
const notFolders = (lines: string[]) => lines.filter((line) => !line.endsWith("/"));
const adds = (lines: string[]) => lines.filter((line) => line.startsWith("add\t")).map((line) => line.slice(4));

test("a new vault gets every folder, the guide, the bases and a template a kind, once asked to write", () => {
  const { layout, vault, text } = laid();
  const shown = layout();
  assert.deepEqual(adds(shown).slice(0, 15), [...FOLDERS.split(" ").map((name) => `${name}/`), "Vault guide.md"]);
  assert.ok(adds(shown).includes("bases/Day.base") && adds(shown).includes("templates/history.md"));
  assert.deepEqual(snapshot(vault), []);
  assert.deepEqual(layout("--write"), shown);
  assert.ok(existsSync(join(vault, "plans/completed")));
  assert.equal(text("Vault guide.md"), guide);
  assert.deepEqual(layout(), ["nothing to add"]);
});

test("a file that's there is never written over, and a folder it doesn't know is never named", () => {
  const { layout, text } = laid({ "templates/day.md": "Mine.\n", "recipes/soup.md": "Soup.\n", "bases/Day.base": "x" });
  assert.doesNotMatch(layout("--write").join("\n"), /recipes|templates\/day\.md|bases\/Day\.base/);
  assert.equal(text("templates/day.md"), "Mine.\n");
  assert.equal(text("bases/Day.base"), "x");
});

test("a kind the plugin gained gets its template", () => {
  const { "templates/history.md": _, ...files } = whole();
  const { layout } = laid(files);
  assert.deepEqual(
    layout("--write").filter((line) => !line.endsWith("/")),
    ["add\ttemplates/history.md"],
  );
  assert.deepEqual(layout(), ["nothing to add"]);
});

/** The guide as someone might have it: a version the plugin shipped long ago, with lines of their own in it. */
const older = (...mine: [after: string, theirs: string][]) =>
  mine.reduce(
    (text, [after, theirs]) => text.replace(after, `${after}${theirs}`),
    guide.replace("\n## Your rules\n", "").replace("## Style\n", `## Style\n\n${PAST_GUIDE[0]}\n`),
  );

test("an older guide is brought up to date, a line the plugin once shipped going without a word", () => {
  const { layout, text } = laid(whole({ "Vault guide.md": older() }));
  assert.deepEqual(notFolders(layout()), ["guide\tVault guide.md"]);
  assert.equal(text("Vault guide.md"), older());
  layout("--write");
  assert.equal(text("Vault guide.md"), guide);
  assert.deepEqual(layout(), ["nothing to add"]);
});

test("a line you wrote anywhere else in the guide moves under Your rules, word for word, shown first", () => {
  const mine = older(
    ["## Tags\n", "\nTeam tags start with `team-`.\n- One each,  *never* two.\n"],
    ["never its value.\n", "\n## Shop\n\nThe till is `pos`.\n\n```sh\n# not a heading\n\nmake pos\n```\n"],
  );
  const { layout, text } = laid(whole({ "Vault guide.md": mine }));
  const moved = [
    ["Team tags start with `team-`.", "- One each,  *never* two."],
    ["### Shop"],
    ["The till is `pos`."],
    ["```sh", "# not a heading", "", "make pos", "```"],
  ];
  const shown = notFolders(layout());
  assert.deepEqual(shown, [
    "guide\tVault guide.md",
    ...moved
      .flat()
      .filter(Boolean)
      .map((line) => `rule\t${line}`),
  ]);
  assert.equal(text("Vault guide.md"), mine);
  assert.deepEqual(notFolders(layout("--write")), shown);
  assert.equal(text("Vault guide.md"), `${guide}\n${moved.map((part) => `${part.join("\n")}\n`).join("\n")}`);
  assert.deepEqual(layout(), ["nothing to add"]);
});

test("a table of yours moves whole, its rule the same as one of the plugin's or not", () => {
  const table = "| Tag | Team | Owner | Since |\n| --- | --- | --- | --- |\n| pos | Till | Ann | 2024 |\n";
  const { layout, text } = laid(whole({ "Vault guide.md": guide.replace("## Tags\n", `## Tags\n\n${table}`) }));
  const rules = table.trimEnd().split("\n");
  assert.deepEqual(notFolders(layout("--write")), ["guide\tVault guide.md", ...rules.map((line) => `rule\t${line}`)]);
  assert.equal(text("Vault guide.md"), `${guide}\n${table}`);
  assert.deepEqual(layout(), ["nothing to add"]);
});

test("what's under Your rules stays as it is, a line from elsewhere going below it", () => {
  const rules = "\nHubs in French.\n\n### Names\n\nPeople by first name.\n\n\n";
  const { layout, text } = laid(whole({ "Vault guide.md": `${guide}${rules}` }));
  assert.deepEqual(
    layout("--write").filter((line) => /^(guide|rule)/.test(line)),
    [],
  );
  assert.equal(text("Vault guide.md"), `${guide}${rules}`);
  const more = laid(
    whole({ "Vault guide.md": `${guide.replace("## Tags\n", "## Tags\n\nNo tags.\n")}${rules}## Last\n` }),
  );
  more.layout("--write");
  assert.equal(more.text("Vault guide.md"), `${guide}${rules.trimEnd()}\n\nNo tags.\n\n### Last\n`);
  assert.deepEqual(more.layout(), ["nothing to add"]);
});

test("a guide Obsidian spaced out or gave properties, or with Windows line endings, has no more of yours in it", () => {
  const spaced = guide.replaceAll("| --- |", "| ------ |").replace("| `repo` |", "| `repo`      |");
  const { layout, text } = laid(whole({ "Vault guide.md": `---\ncssclasses: wide\n---\n${spaced}` }));
  assert.deepEqual(notFolders(layout("--write")), ["guide\tVault guide.md"]);
  assert.equal(text("Vault guide.md"), `---\ncssclasses: wide\n---\n${guide}`);
  const windows = (given: string) => given.replaceAll("\n", "\r\n");
  const w = laid(whole({ "Vault guide.md": windows(older(["## Tags\n", "\nNo tags.\n"])) }));
  assert.deepEqual(notFolders(w.layout("--write")), ["guide\tVault guide.md", "rule\tNo tags."]);
  assert.equal(w.text("Vault guide.md"), windows(`${guide}\nNo tags.\n`));
});

test("every line the guide ever shipped with is in today's or on the list of past ones, so none is taken for yours", () => {
  const path = "presets/knowledge/Vault guide.md";
  const says = (...args: string[]) => execFileSync("git", ["-C", PLUGIN, ...args], { encoding: "utf8" });
  const known = new Set([...guide.split("\n"), ...PAST_GUIDE]);
  const versions = says("log", "--format=%H", "--diff-filter=AM", "--", path).trim().split("\n");
  assert.ok(versions[0], "no version of the guide in this repo's history");
  for (const at of versions)
    for (const line of says("show", `${at}:${path}`).split("\n"))
      assert.ok(known.has(line), `add to cli/src/setup/past-guide.ts, from ${at}: ${line}`);
});

test("Obsidian's settings match the layout in a vault that has none, and are left alone in one that does", () => {
  const { layout, text } = laid();
  assert.deepEqual(adds(layout("--obsidian", "--write")).slice(-3), [
    ".obsidian/app.json",
    ".obsidian/daily-notes.json",
    ".obsidian/templates.json",
  ]);
  assert.deepEqual(JSON.parse(text(".obsidian/app.json")), { alwaysUpdateLinks: true });
  assert.deepEqual(JSON.parse(text(".obsidian/daily-notes.json")), {
    folder: "daily",
    format: "YYYY/MM/YYYY-MM-DD",
    template: "templates/day",
  });
  assert.deepEqual(JSON.parse(text(".obsidian/templates.json")), { folder: "templates" });
  assert.deepEqual(layout("--obsidian"), ["keep\t.obsidian/"]);
  assert.deepEqual(layout(), ["nothing to add"]);
});

test("a daily notes format that would make a second day note is said, and stays the user's", () => {
  const { layout, text } = laid({ ".obsidian/daily-notes.json": '{ "format": "YYYY-MM-DD" }' });
  assert.ok(layout("--write").includes("daily-format\t.obsidian/daily-notes.json"));
  assert.equal(text(".obsidian/daily-notes.json"), '{ "format": "YYYY-MM-DD" }');
  const fine = laid({ ".obsidian/daily-notes.json": '{"format":"YYYY/MM/YYYY-MM-DD"}' });
  assert.doesNotMatch(fine.layout().join("\n"), /daily-format/);
});

test("a folder that can't be made is refused, by name", () => {
  const { layout } = laid({ daily: "a file, not a folder" });
  assert.match(layout("--write")[0] ?? "", /^1: couldn't write \S.*my vault\/daily\/: /);
});
