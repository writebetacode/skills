import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { readText } from "../shell.ts";
import { type Properties, parseNote } from "./text.ts";

/**
 * What a file in the vault is:
 * - note: a .md file outside templates/ and bases/ that isn't one of the two below
 * - work: a plan or research folder's working file, all but the folder's own <name>.md, wherever the record is kept: the
 *   skills' formats, not notes
 * - doc: any other file in an idea's folder but its own <name>.md: the user's docs about the idea. Only in a vault with
 *   its own templates/idea.md, where setup turned ideas on; else ideas/ is the user's.
 * - template: a .md file in templates/
 * - file: anything else, like a base or a picture
 */
export type Kind = "note" | "work" | "doc" | "template" | "file";
/** `folder`: the folder record it belongs to; `own`: that record's own note. */
type VaultFile = { kind: Kind; path: string; folder?: string; own?: string };

/**
 * Every file in the vault, or those named, sorted into what each is: the one place that says. Hidden folders are left
 * out: Obsidian's own, and what another call is halfway through writing.
 */
export function vaultFiles(vault: string, paths = everyFile(vault)): VaultFile[] {
  const hasIdeas = existsSync(join(vault, "templates/idea.md"));
  return paths.flatMap((path) => (path.startsWith(`${vault}/`) ? sortFile(vault, path, hasIdeas) : []));
}

/** The vault's notes, by path. */
export const notesIn = (vault: string): string[] =>
  vaultFiles(vault).flatMap(({ kind, path }) => (kind === "note" ? path : []));

/** What one file of the vault is, or nothing outside it. */
export const kindOf = (vault: string, path: string): VaultFile | undefined => vaultFiles(vault, [path])[0];

export const readNote = (path: string): { properties: Properties; body: string[] } => parseNote(readText(path));

function everyFile(vault: string): string[] {
  const walk = (folder: string): string[] =>
    readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) return entry.name.startsWith(".") ? [] : walk(path);
      return entry.isFile() ? path : [];
    });
  return walk(vault);
}

/** Whether a note says it's a plan or a research run, as it does from the moment it's made. */
const isRecord = (path: string): boolean =>
  Boolean(statSync(path, { throwIfNoEntry: false })?.isFile()) &&
  /^(plan|research)$/.test(readNote(path).properties.type?.[0] ?? "");

function sortFile(vault: string, path: string, hasIdeas: boolean): VaultFile {
  const inside = path.slice(vault.length + 1);
  if (!inside.endsWith(".md") || inside.startsWith("bases/")) return { kind: "file", path };
  if (inside.startsWith("templates/")) return { kind: "template", path };
  const [, top, name, rest] = /^((?:plans|research|ideas)(?:\/completed)?)\/([^/]+)\/(.+)$/.exec(inside) ?? [];
  if (!top || !name || !rest || (top.startsWith("ideas") && !hasIdeas)) return { kind: "note", path };

  let folder = join(vault, top, name);
  let within = rest;
  let isIdea = top.startsWith("ideas");
  const [, inner, deeper] = /^([^/]+)\/(.+)$/.exec(rest) ?? [];
  if (isIdea && inner && deeper && isRecord(join(folder, inner, `${inner}.md`))) {
    folder = join(folder, inner);
    within = deeper;
    isIdea = false;
  } else if (isIdea && within !== `${name}.md` && isRecord(path)) return { kind: "note", path };
  const own = ownNote(folder);
  return { kind: join(folder, within) === own ? "note" : isIdea ? "doc" : "work", path, folder, own };
}

/** A folder record's name without the date archiving puts in front. */
export const undated = (name: string): string => name.replace(/^\d{4}-\d{2}-\d{2}-/, "");

/** Where a folder record's own note is: under the folder's name, without the date unless it was made with one. */
export function ownNote(folder: string): string {
  const name = basename(folder);
  const whole = join(folder, `${name}.md`);
  return undated(name) === name || existsSync(whole) ? whole : join(folder, `${undated(name)}.md`);
}
