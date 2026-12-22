import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { attemptAt, folderAt, PLUGIN, writeInPlace } from "../shell.ts";

// A knowledge vault's folder, held to the plugin's layout and its presets.

const PRESETS = join(PLUGIN, "presets/knowledge");
const GUIDE = "Vault guide.md";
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

type Row = { kind: string; line: string };
/** The rows of a guide's tables of kinds, those whose first heading is Kind, and the line after the first such table. */
function kindsIn(lines: string[]): { rows: Row[]; end: number | undefined } {
  const rows: Row[] = [];
  let inTable = false;
  let end: number | undefined;
  lines.forEach((line, i) => {
    if (!line.startsWith("|")) {
      if (inTable) end ??= i;
      inTable = false;
      return;
    }
    const kind = (line.split("|")[1] ?? "").replaceAll("`", "").trim();
    if (kind === "Kind") inTable = true;
    else if (inTable && !/^:?-+:?$/.test(kind)) rows.push({ kind, line });
  });
  return { rows, end: inTable ? (end ?? lines.length) : end };
}

const linesIn = (file: string) => readFileSync(file, "utf8").split("\n");
const isFolder = (path: string) => Boolean(statSync(path, { throwIfNoEntry: false })?.isDirectory());

/**
 * What a vault lacks, a line each: `add` a folder, or a preset it has no file for; `row` a kind the plugin gained since
 * the vault was built, told from one the user took out of their guide by its template, which they'd still have;
 * `daily-format`, Obsidian making its day notes beside the skills', which the user changes; and, `obsidian` asked for,
 * `keep` for settings of Obsidian's that are there already. `write`: makes them too, never over a file that's there and
 * no other line of the guide changed. A file or folder the layout doesn't know is never named.
 */
export function layOut(cwd: string, given: string, { write, obsidian }: { write: boolean; obsidian: boolean }): string {
  const vault = folderAt(cwd, given);
  const has = (path: string) => existsSync(join(vault, path));
  const preset = kindsIn(linesIn(join(PRESETS, GUIDE))).rows;
  const guide = has(GUIDE) ? linesIn(join(vault, GUIDE)) : undefined;
  const { rows: mine, end } = guide ? kindsIn(guide) : { rows: preset, end: undefined };
  const lacks = ({ kind }: Row) => !has(`templates/${kind}.md`);
  // A guide with no table of kinds has nowhere for a row.
  const gained = end === undefined ? [] : preset.filter((row) => lacks(row) && !mine.some((r) => r.kind === row.kind));
  const isOffered = ({ kind }: Row) => existsSync(join(PRESETS, `templates/${kind}.md`));

  const adds = [
    ...FOLDERS.filter((folder) => !isFolder(join(vault, folder))).map((folder) => `${folder}/`),
    ...(guide ? [] : [GUIDE]),
    ...readdirSync(join(PRESETS, "bases"))
      .map((name) => `bases/${name}`)
      .filter((path) => !has(path)),
    ...[...mine.filter(lacks), ...gained].filter(isOffered).map(({ kind }) => `templates/${kind}.md`),
    ...(obsidian && !isFolder(join(vault, ".obsidian")) ? Object.keys(OBSIDIAN) : []),
  ];
  if (write) {
    for (const path of adds) make(vault, path);
    if (guide && end !== undefined && gained.length)
      writeInPlace(join(vault, GUIDE), guide.toSpliced(end, 0, ...gained.map(({ line }) => line)).join("\n"));
  }

  const daily = has(DAILY_NOTES) ? readFileSync(join(vault, DAILY_NOTES), "utf8") : undefined;
  const said = [
    ...adds.map((path) => `add\t${path}`),
    ...gained.map(({ kind }) => `row\t${kind}`),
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
