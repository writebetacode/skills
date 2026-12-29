import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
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

test("a kind the plugin gained gets its template and its row, no other line of the guide changing", () => {
  const row = guide.split("\n").find((line) => line.startsWith("| `history`")) ?? "";
  const mine = guide.replace(`${row}\n`, "").replace("## Style", "## My style");
  const { "templates/history.md": _, ...files } = whole();
  const { layout, text } = laid({ ...files, "Vault guide.md": mine });
  assert.deepEqual(
    layout().filter((line) => !line.endsWith("/")),
    ["add\ttemplates/history.md", "row\thistory"],
  );
  assert.equal(text("Vault guide.md"), mine);
  layout("--write");
  assert.equal(text("Vault guide.md"), guide.replace("## Style", "## My style"));
  assert.deepEqual(layout(), ["nothing to add"]);
});

test("a kind you took out, keeping its template, stays out", () => {
  const row = guide.split("\n").find((line) => line.startsWith("| `history`")) ?? "";
  const { layout } = laid(whole({ "Vault guide.md": guide.replace(`${row}\n`, "") }));
  assert.doesNotMatch(layout().join("\n"), /history\b(?!\/)/);
});

test("a guide with no table of kinds gets no row, and kinds in a second table count", () => {
  const none = laid(whole({ "Vault guide.md": "Just mine.\n" }));
  none.layout("--write");
  assert.equal(none.text("Vault guide.md"), "Just mine.\n");
  assert.deepEqual(none.layout(), ["nothing to add"]);

  const lines = guide.split("\n");
  const at = lines.findIndex((line) => line.startsWith("| `day`"));
  const split = [...lines.slice(0, at), "", "| Kind | Folder |", "| --- | --- |", ...lines.slice(at)].join("\n");
  const two = laid(whole({ "Vault guide.md": split }));
  two.layout("--write");
  assert.equal(two.text("Vault guide.md"), split);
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

test("a guide with Windows line endings gets a row that ends like the rest", () => {
  const row = guide.split("\n").find((line) => line.startsWith("| `history`")) ?? "";
  const windows = (text: string) => text.replaceAll("\n", "\r\n");
  const { "templates/history.md": _, ...files } = whole();
  const { layout, text } = laid({ ...files, "Vault guide.md": windows(guide.replace(`${row}\n`, "")) });
  layout("--write");
  assert.equal(text("Vault guide.md"), windows(guide));
});
