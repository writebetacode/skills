import { basename, dirname, normalize, relative } from "node:path";
import { inCode } from "./edit.ts";
import type { Kind } from "./files.ts";
import { nameOf } from "./find.ts";
import { addressed } from "./text.ts";

// The links in a note's text, and where each leads, as Obsidian reads them.

/** A link as written, and the file it leads to, from the vault's root, or nothing. */
export type Link = { to: string; file: string | undefined };
type Leads = {
  /** The file at a path from the vault's root. */
  at: (path: string) => string | undefined;
  /** The file a name leads to, a note before any other. */
  named: (name: string) => string | undefined;
  /** A file whose path is this one or ends in it, .md or not. */
  ending: (path: string) => string | undefined;
};

/** Where a link leads, case aside, but for a path given in full. */
export function leads(files: { kind: Kind; path: string }[]): Leads {
  const paths = new Set(files.map(({ path }) => path));
  const byName = new Map<string, string>();
  // An accent may be a character of its own in a file's name, and not in a link.
  const plain = (name: string) => name.normalize().toLowerCase();
  for (const { path } of files) {
    const file = plain(path).split("/").at(-1) ?? "";
    byName.set(file, path);
    if (file.endsWith(".md")) byName.set(file.slice(0, -3), path);
  }
  for (const { kind, path } of files) if (kind === "note") byName.set(plain(nameOf(path)), path);
  return {
    at: (path) => (paths.has(path) ? path : undefined),
    named: (name) => byName.get(plain(name)),
    ending: (path) => {
      const ends = [path, `${path}.md`].map((end) => `/${plain(end)}`);
      return files.find((file) => ends.some((end) => `/${plain(file.path)}`.endsWith(end)))?.path;
    },
  };
}

/** A path with its . and .. parts worked out, never above the vault's root. */
const inVault = (path: string): string => normalize(`/${path}`).replace(/^\/|\/$/g, "");

const named = (to: string, lead: Leads) => (to.includes("/") ? lead.ending(inVault(to)) : lead.named(to));
/** From the note's folder, else the root, else by name. */
const placed = (to: string, folder: string, lead: Leads) =>
  lead.at(inVault(`${folder}/${to}`)) ?? lead.at(inVault(to)) ?? named(to, lead);

/** [[links]]: the target alone, with no heading, block or alias, nor the \ a table puts before a |. */
export const wikiLinks = (text: string, lead: Leads): Link[] =>
  [...text.matchAll(/\[\[([^\]\n]+)\]\]/g)].flatMap(([, inside = ""]) => {
    const to = inside.replace(/[#|].*/, "").replace(/\\$/, "");
    return to ? { to, file: named(to, lead) } : [];
  });

/** What's in the brackets of a [text](path) link: a path, in <> when it holds any brackets but a pair, then a title. */
const ADDRESS = /\]\(([ \t]*<[^>\n]+>[^)\n]*|(?:[^()\n]|\([^()\n]*\))+)\)/;
/** The path in one, as written and as the file has it; none in a web link, or one to a heading of the same note. */
function pathIn(inside: string): { raw: string; to: string } | undefined {
  const raw = inside
    .replace(/[ \t]+".*"[ \t]*$/, "")
    .replace(/^[ \t]*<?|>?[ \t]*$/g, "")
    .replace(/#.*/, "");
  if (!raw || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(raw)) return undefined;
  try {
    return { raw, to: decodeURIComponent(raw) };
  } catch {
    return { raw, to: raw.replaceAll("%20", " ") };
  }
}

/** [text](path) links to the vault's files. */
export const pathLinks = (text: string, folder: string, lead: Leads): Link[] =>
  [...text.matchAll(new RegExp(ADDRESS, "g"))].flatMap(([, inside = ""]) => {
    const { to } = pathIn(inside) ?? {};
    return to ? { to, file: placed(to, folder, lead) } : [];
  });

/**
 * A file's text with each link to what a rename moved leading to its new place, and no other touched. `lead` and `was`,
 * the file's own path, are as before the rename; `moved` gives a file's new path, or nothing for one that stays.
 */
export function relinked(text: string, was: string, lead: Leads, moved: (file: string) => string | undefined): string {
  const lines = text.split("\n");
  const code = inCode(lines, lines.length);
  const folder = dirname(was);
  // Code ends at as many backticks as it opened with.
  const link = new RegExp(
    `(?<!\`)(\`+)(?!\`).*?(?<!\`)\\1(?!\`)|\\[\\[([^\\]|#\n]+?)(?=\\\\?[\\]|#])|${ADDRESS.source}`,
    "g",
  );
  const anew = (whole: string, _code?: string, name?: string, inside?: string) => {
    if (name !== undefined) {
      const file = named(name, lead);
      const goal = file && moved(file);
      if (!goal || (!name.includes("/") && basename(goal) === basename(file))) return whole;
      return `[[${basename(goal) === basename(file) && !/\.md$/.test(name) ? goal.replace(/\.md$/, "") : nameOf(goal)}`;
    }
    const { raw, to } = (inside !== undefined && pathIn(inside)) || {};
    const file = to && placed(to, folder, lead);
    const goal = file && moved(file);
    if (!raw || !goal) return whole;
    const isNear = lead.at(inVault(`${folder}/${to}`)) === file;
    const path = isNear ? relative(dirname(moved(was) ?? was), goal) : to.includes("/") ? goal : basename(goal);
    return path === inVault(to) ? whole : whole.replace(raw, () => (/\(\s*</.test(whole) ? path : addressed(path)));
  };
  return lines.map((line, i) => (code[i] ? line : line.replaceAll(link, anew))).join("\n");
}
