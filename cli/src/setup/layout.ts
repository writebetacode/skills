import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { attemptAt, folderAt, isFolder, PLUGIN, readText, writeInPlace } from "../shell.ts";
import { inCode } from "../vault/edit.ts";
import { GUIDE, partsOf, RULES } from "../vault/root.ts";
import { linesIn, parseNote, textOf } from "../vault/text.ts";
import { PAST_GUIDE } from "./past-guide.ts";

// A knowledge vault's folder, held to the plugin's layout and its presets.

const PRESETS = join(PLUGIN, "presets/knowledge");
const FOLDERS = [
  "daily",
  "templates",
  "bases",
  "repos",
  "features",
  "topics",
  "people",
  "todos",
  "plans",
  "plans/completed",
  "research",
  "ideas",
  "reviews",
  "history",
];

const DAILY_NOTES = ".obsidian/daily-notes.json";
/** The date format that puts a day's note where the skills do. */
const FORMAT = "YYYY/MM/YYYY-MM-DD";
/** Obsidian's settings for the layout, so its own buttons put notes where the skills look. */
const OBSIDIAN: Record<string, object> = {
  ".obsidian/app.json": { alwaysUpdateLinks: true },
  [DAILY_NOTES]: { folder: "daily", format: FORMAT, template: "templates/day" },
  ".obsidian/templates.json": { folder: "templates" },
};

/** A line as it's told from another: Obsidian spaces a table's cells out, and draws its rule longer to match. */
const alike = (line: string): string => line.trim().replace(/\s+/g, " ").replace(/-{3,}/g, "---");

/** The line under a table's header, which looks the same in a table of theirs as in one of the plugin's. */
const TABLE_RULE = /^[\s|:-]*-[\s|:-]*$/;

/**
 * A vault's guide brought up to today's: the plugin's text, any properties the user gave it above, and last, under Your
 * rules, what they have there, then each line of theirs from anywhere else (`moved`), which is one the plugin has never
 * shipped. A heading among those goes in below the section's own.
 */
function upToDate(mine: string[], preset: string[]): { lines: string[]; moved: string[] } {
  const { inside = [], outside } = partsOf(mine, RULES);
  const properties = outside.slice(0, mine.length - parseNote(textOf({ lines: mine, brk: "\n" })).body.length);
  const body = outside.slice(properties.length);
  const shipped = new Set([...preset, ...PAST_GUIDE].map(alike));
  const code = inCode(body, body.length);
  const parts: string[][] = [];
  let isTheirs = false;
  for (const [i, line] of body.entries()) {
    const wasTheirs: boolean = isTheirs;
    isTheirs = code[i] || !shipped.has(alike(line)) || (wasTheirs && TABLE_RULE.test(line));
    if (!isTheirs) continue;
    if (!wasTheirs) parts.push([]);
    parts.at(-1)?.push(code[i] ? line : line.replace(/^##? /, "### "));
  }
  const last = inside.findLastIndex((line) => line.trim());
  const kept = parts.length ? inside.slice(0, last + 1) : inside;
  return {
    lines: [...properties, ...preset, ...kept, ...parts.flatMap((lines) => ["", ...lines])],
    moved: parts.flat().filter((line) => line.trim()),
  };
}

/**
 * What a vault lacks, a line each: `add` a folder, or a preset it has no file for; `guide` when the plugin's text in its
 * guide isn't today's, and `rule` for each line of the user's that moves under Your rules there; `daily-format`,
 * Obsidian making its day notes beside the skills', which the user changes; and, `obsidian` asked for, `keep` for
 * settings of Obsidian's that are there already. `write`: makes them too, never over any other file that's there. A file
 * or folder the layout doesn't know is never named.
 */
export function layOut(cwd: string, given: string, { write, obsidian }: { write: boolean; obsidian: boolean }): string {
  const vault = folderAt(cwd, given);
  const has = (path: string) => existsSync(join(vault, path));
  const guide = has(GUIDE) ? linesIn(readText(join(vault, GUIDE))) : undefined;
  const now = guide && upToDate(guide.lines, linesIn(readText(join(PRESETS, GUIDE))).lines);
  const isOld = guide && now && textOf({ ...guide, lines: now.lines }) !== textOf(guide);

  const adds = [
    ...FOLDERS.filter((folder) => !isFolder(join(vault, folder))).map((folder) => `${folder}/`),
    ...(guide ? [] : [GUIDE]),
    ...["bases", "templates"].flatMap((folder) =>
      readdirSync(join(PRESETS, folder))
        .map((name) => `${folder}/${name}`)
        .filter((path) => !has(path)),
    ),
    ...(obsidian && !isFolder(join(vault, ".obsidian")) ? Object.keys(OBSIDIAN) : []),
  ];
  if (write) {
    for (const path of adds) make(vault, path);
    if (isOld) writeInPlace(join(vault, GUIDE), textOf({ ...guide, lines: now.lines }));
  }

  const daily = has(DAILY_NOTES) ? readText(join(vault, DAILY_NOTES)) : undefined;
  const said = [
    ...adds.map((path) => `add\t${path}`),
    ...(isOld ? [`guide\t${GUIDE}`, ...now.moved.map((line) => `rule\t${line}`)] : []),
    ...(daily === undefined || new RegExp(`"format":\\s*"${FORMAT}"`).test(daily)
      ? []
      : [`daily-format\t${DAILY_NOTES}`]),
    ...(obsidian && !adds.some((path) => path in OBSIDIAN) ? ["keep\t.obsidian/"] : []),
  ];
  return said.length ? said.join("\n") : "nothing to add";
}

function make(vault: string, path: string): void {
  const file = join(vault, path);
  attemptAt(file, () => {
    mkdirSync(path.endsWith("/") ? file : dirname(file), { recursive: true });
    const settings = OBSIDIAN[path];
    if (settings) writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
    else if (!path.endsWith("/")) copyFileSync(join(PRESETS, path), file);
  });
}
