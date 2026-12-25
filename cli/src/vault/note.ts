import {
  chmodSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { locked, PLUGIN, Refused } from "../shell.ts";
import { localDay } from "./check.ts";
import { blocksOf, holdsList, withBlocks, withFiles, withLine, withListed, withProperty } from "./edit.ts";
import { kindOf, notesIn, readNote, undated, vaultFiles } from "./files.ts";
import { HUBS, nameOf } from "./find.ts";
import { leads, relinked } from "./links.ts";
import { fillsTemplates, fixesLinks, knowsFolder, obsidian } from "./obsidian.ts";
import { usesObsidian, vaultIfSet, vaultOrRefuse } from "./root.ts";
import { filled } from "./template.ts";
import { linesIn } from "./text.ts";

// The one way skills make, move and change notes. With Obsidian's command-line tool on, a few steps go through it, each
// checked by what it did; anything else, or a step that didn't work, is done with plain files. With a vault set nothing
// outside it is ever changed, so letting these run unasked reaches no other file. With none set, a vault still being
// built, any folder is taken.

/** Something there already has the name a note or folder would get. */
export class Taken extends Refused {
  readonly path: string;
  constructor(path: string) {
    super(`${path} is there already: the same thing → use it, else another name`);
    this.path = path;
  }
}

const DAY = /^\d{4}-\d{2}-\d{2}/;
export const isFolder = (path: string) => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;

/** A name without the characters a note's name or a link can't hold, each accent part of its letter. */
export const cleanName = (name: string): string =>
  name
    .normalize()
    .replaceAll(/[\][/\\:#^|*"<>?\s]+/g, " ")
    .trim()
    .replace(/^\.+ */, "");
/** What two names for one note share, however each is typed. */
export const keyOf = (name: string): string => cleanName(name).toLowerCase();

/** The most a name takes on disk, where a file's may be 255: a finished record's date and a note's lock add to it. */
const LONGEST = 200;
/** A new note's name as its file has it, refused when no note can have it. `record`: the kind of folder record it's for. */
export function nameFor(given: string, record?: string): string {
  const name = cleanName(given);
  if (!name) throw new Refused("a note needs a name");
  if (Buffer.byteLength(name) > LONGEST)
    throw new Refused(`"${name.slice(0, 40)}…" is too long for a note's name: a shorter one, the rest in its text`);
  if (record && undated(name) !== name)
    throw new Refused(
      `${name}: a name for ${record === "idea" ? "an" : "a"} ${record} can't open with a date, since archiving puts one there: \`${undated(name)}\``,
    );
  return name;
}

/** A path's place on disk, or the one it'll have once made; a note that's a link stays one. */
function placeOf(path: string): string {
  if (isFolder(path)) return realpathSync(path);
  return dirname(path) === path ? path : join(placeOf(dirname(path)), basename(path));
}

/** Refuses a path that climbs: the part of it that isn't there yet could climb out of the vault once it's made. */
function refuseClimb(given: string, vault: string | undefined): void {
  if (vault && given.split("/").includes(".."))
    throw new Refused(`${given}: a path with .. in it isn't taken while a knowledge vault is set`);
}

/** Refuses a note that's a link to a file outside the vault: changing it would change that file. */
function refuseLinkOut(path: string, vault: string | undefined): void {
  if (!vault || !lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) return;
  const file = existsSync(path) ? realpathSync(path) : undefined;
  if (!file?.startsWith(`${vault}/`))
    throw new Refused(
      `${path} is a link to a file outside the knowledge vault: with a vault set, only notes there are changed`,
    );
}

/** The place of a path given, refused when it's outside the vault. */
export function placeInVault(cwd: string, given: string, vault: string | undefined): string {
  refuseClimb(given, vault);
  const path = placeOf(resolve(cwd, given));
  if (vault && path !== vault && !path.startsWith(`${vault}/`))
    throw new Refused(
      `${given} isn't in the knowledge vault at ${vault}: with a vault set, only notes there are changed`,
    );
  refuseLinkOut(path, vault);
  return path;
}

/**
 * The note meant: by its path, as it stands or from the vault's root, or by its name. Only what holds a / or ends in .md
 * is a path, so a file of that name where the session runs is never taken for the note.
 */
export function noteAt(cwd: string, given: string): string {
  const vault = vaultIfSet();
  if (!/\/|\.md$/.test(given)) return noteNamed(given);
  refuseClimb(given, vault);
  if (existsSync(resolve(cwd, given))) return placeInVault(cwd, given, vault);
  const fromRoot = join(vault ?? vaultOrRefuse(), given);
  return existsSync(fromRoot) ? placeInVault(cwd, fromRoot, vault) : noteNamed(given);
}

/** The note with a name, case aside. A record's working files and an idea's docs aren't notes, so none is one of those. */
export function noteNamed(given: string): string {
  const vault = vaultOrRefuse();
  const note = findName(vault, given.replace(/\.md$/, ""));
  if (!note) throw new Refused(`no note named ${given} in ${vault}`);
  return note;
}

/** The note with a name, the one that has it to the letter before any it only reads the same as. */
export function findName(vault: string, name: string): string | undefined {
  const key = keyOf(name);
  const found = notesIn(vault).filter((path) => keyOf(nameOf(path)) === key);
  return found.find((path) => nameOf(path) === name) ?? found[0];
}

/** The folder of the plan, research run or idea whose own note this is. */
export const recordOf = (note: string): string | undefined => {
  const vault = vaultIfSet();
  const file = vault && note.startsWith(`${vault}/`) ? kindOf(vault, note) : undefined;
  return file?.kind === "note" ? file.folder : undefined;
};

/** Where a day note goes: a folder per month, so none holds a year's worth, and past years aside. */
function dayFolder(vault: string, name: string): string {
  if (!DAY.test(name)) return join(vault, "daily");
  const [year = "", month = ""] = name.split("-");
  const isPast = year < localDay().slice(0, 4);
  return join(vault, "daily", ...(isPast ? ["past-years"] : []), year, month);
}

/** Makes a note from the vault's template for its kind, else the plugin's, and returns its path. */
export function newNote(cwd: string, kind: string, given: string, folder?: string): string {
  const vault = vaultIfSet();
  const name = nameFor(given, /^(plan|research|idea)$/.test(kind) ? kind : undefined);
  if (kind === "idea" && vault && !existsSync(join(vault, "templates/idea.md")))
    throw new Refused("this vault has no idea kind yet: a rerun of /wbc:setup adds it");
  const asked = folder === undefined ? ownFolder(kind, name) : placeInVault(cwd, folder, vault);
  // A plan's note sits beside its working files, so it never shares a folder with anything else.
  const isShared = kind === "plan" && basename(asked).toLowerCase() !== name.toLowerCase();
  const to = isShared ? placeInVault(cwd, join(asked, name), vault) : asked;
  if (folder !== undefined && vault && /^(plan|research)$/.test(kind) && existsSync(to)) {
    const [top, idea, own] = relative(vault, to).split("/");
    if (top === "ideas" && idea && own)
      throw new Refused(`${to} is there already, and what's in it is the user's: another name`);
  }
  const there =
    vault && `${to}/`.startsWith(`${vault}/`)
      ? findName(vault, name)
      : (isFolder(to) ? readdirSync(to) : [])
          .filter((file) => file.toLowerCase() === `${name}.md`.toLowerCase())
          .map((file) => join(to, file))[0];
  // A day has one note, made or not, so asking for it again gives it.
  if (there && kind === "day" && vault && there.startsWith(`${vault}/daily/`)) return there;
  if (there) throw new Taken(there);
  if (folder === undefined && /^(plan|research|idea)$/.test(kind) && existsSync(to)) throw new Taken(to);

  const own = vault && join(vault, "templates", `${kind}.md`);
  const isOwn = own !== undefined && existsSync(own);
  const template = isOwn ? own : join(PLUGIN, "presets/knowledge/templates", `${kind}.md`);
  if (!existsSync(template)) throw new Refused(`no template for a ${kind} note`);
  mkdirSync(to, { recursive: true });
  const path = join(to, `${name}.md`);
  // Another session can make it first: the same note, when it's a day's.
  const theirs = () => {
    if (kind === "day" && vault && lstatSync(path).isFile()) return path;
    throw new Taken(path);
  };
  // A link isn't among the vault's notes, and writing to it would write where it points.
  if (lstatSync(path, { throwIfNoEntry: false })) return theirs();
  const byObsidian = vault && isOwn && usesObsidian() && fillsTemplates(vault) && knowsFolder(vault, to);
  if (byObsidian) obsidian(vault, ["create", `path=${relative(vault, path)}`, `template=${kind}`]);
  const size = byObsidian ? statSync(path, { throwIfNoEntry: false })?.size : undefined;
  if (size) return path;
  const text = filled(readFileSync(template, "utf8"), name);
  // Obsidian can make one with nothing in it.
  if (size === 0) write(path, text);
  else if (!writeNew(path, text)) return theirs();
  return path;
}

/** Where a kind of note lives when no folder is given. */
function ownFolder(kind: string, name: string): string {
  const vault = vaultOrRefuse();
  const folders: Record<string, string> = {
    repo: "repos",
    feature: "features",
    topic: "topics",
    person: "people",
    todo: "todos",
    history: "history",
    plan: `plans/${name}`,
    research: `research/${name}`,
    idea: `ideas/${name}`,
  };
  if (kind === "day") {
    fileDays();
    return dayFolder(vault, name);
  }
  const folder = Object.hasOwn(folders, kind) ? folders[kind] : undefined;
  if (!folder) throw new Refused(`a ${kind} note goes in a folder you name: wbc vault new ${kind} <name> <folder>`);
  return join(vault, folder);
}

/** Moves a note, or the whole folder of a record, into a folder. */
export function moveNote(cwd: string, given: string, folder: string): string {
  const vault = vaultIfSet();
  const note = noteAt(cwd, given);
  const from = recordOf(note) ?? note;
  const to = placeInVault(cwd, folder, vault);
  mkdirSync(to, { recursive: true });
  const path = join(to, basename(from));
  if (existsSync(path)) throw new Taken(path);
  byApp(from, path);
  if (!existsSync(path)) renameSync(from, path);
  return path;
}

/** Moves a single note through Obsidian, where it fixes links on its own and knows the folder. */
function byApp(from: string, to: string): void {
  const vault = vaultIfSet();
  if (!vault || !statSync(from).isFile() || ![from, to].every((path) => path.startsWith(`${vault}/`))) return;
  if (usesObsidian() && fixesLinks(vault) && knowsFolder(vault, dirname(to)))
    obsidian(vault, ["move", `path=${relative(vault, from)}`, `to=${relative(vault, to)}`]);
}

/** Puts a finished record away in completed/ beside it, dated. One kept in an idea's folder stays there. */
export function archive(cwd: string, given: string): string {
  const vault = vaultIfSet();
  const folder = placeInVault(cwd, given, vault);
  if (!isFolder(folder)) throw new Refused(`no folder ${given}`);
  const beside = dirname(folder);
  if (basename(beside) === "completed") throw new Refused(`${folder} is archived already`);
  // A wrong path would otherwise move day notes, or the whole vault out of itself.
  const own = join(folder, `${basename(folder)}.md`);
  if (!existsSync(own) || (vault && recordOf(own) !== folder))
    throw new Refused(`${folder} isn't a plan, research or idea folder holding its own note`);
  const path = archivedAt(folder);
  if (path === folder) return folder;
  if (existsSync(path)) throw new Taken(path);
  mkdirSync(dirname(path), { recursive: true });
  renameSync(folder, path);
  return path;
}

/** Where archiving puts a record's folder: its own place when it's there already, or kept in an idea's folder. */
export function archivedAt(folder: string): string {
  const vault = vaultIfSet();
  const beside = dirname(folder);
  if (basename(beside) === "completed" || (vault && /^ideas\/[^/]+\//.test(relative(vault, folder)))) return folder;
  return join(beside, "completed", `${localDay()}-${basename(folder)}`);
}

/** Gives a note another name, its record's folder too, each link to it fixed. */
export function renameNote(cwd: string, given: string, to: string): string {
  const vault = vaultIfSet();
  const note = noteAt(cwd, given);
  const folder = recordOf(note);
  const name = nameFor(to, folder && (readNote(note).properties.type?.[0] ?? "record"));
  const inVault = vault !== undefined && note.startsWith(`${vault}/`);
  const other = inVault ? findName(vault, name) : undefined;
  if (other && other !== note) throw new Taken(other);
  const files = inVault ? vaultFiles(vault) : [];
  let path = join(dirname(note), `${name}.md`);
  // A disk that ignores case finds the note itself under a name that only changes case.
  const isTaken = (to: string, from: string) => existsSync(to) && statSync(to).ino !== statSync(from).ino;
  if (folder) {
    const dated = basename(folder).slice(0, -undated(basename(folder)).length);
    const renamed = join(dirname(folder), `${dated}${name}`);
    if (isTaken(renamed, folder)) throw new Taken(renamed);
    renameSync(folder, renamed);
    path = join(renamed, `${name}.md`);
    renameSync(join(renamed, basename(note)), path);
  } else {
    if (isTaken(path, note)) throw new Taken(path);
    byApp(note, path);
    if (readdirSync(dirname(path)).includes(basename(path))) return path;
    renameSync(note, path);
  }
  if (!vault) return path;
  const lead = leads(files.map(({ kind, path }) => ({ kind, path: relative(vault, path) })));
  const [from, was, now] = [note, folder ?? note, folder ? dirname(path) : path].map((each) => relative(vault, each));
  const moved = (file: string) =>
    file === from ? relative(vault, path) : file.startsWith(`${was}/`) ? now + file.slice(was?.length) : undefined;
  for (const { kind, path: each } of files) {
    if (kind !== "note" && kind !== "doc") continue;
    const file = relative(vault, each);
    const at = join(vault, moved(file) ?? file);
    const anew = (text: string) => relinked(text, file, lead, moved);
    const text = readFileSync(at, "utf8");
    if (anew(text) !== text) changeText(at, anew);
  }
  return path;
}

export function setProperty(cwd: string, given: string, name: string, values: string[]): string {
  const vault = vaultIfSet();
  const note = noteAt(cwd, given);
  const all = values.flatMap((value) => value.split("\n"));
  const [only] = all;
  return locked(note, () => {
    // Obsidian writes one value: a list it would keep as one string.
    const isPlain = all.length === 1 && only !== undefined && !holdsList(linesOf(note), name);
    if (vault && isPlain && note.startsWith(`${vault}/`) && usesObsidian()) {
      obsidian(vault, ["property:set", `path=${relative(vault, note)}`, `name=${name}`, `value=${only}`]);
      if (readNote(note).properties[name]?.join("\n") === only) return note;
    }
    return rewrite(note, (lines) => withProperty(lines, name, all));
  });
}

export const pushProperty = (cwd: string, given: string, name: string, value: string): string =>
  change(noteAt(cwd, given), (lines) => withListed(lines, name, value));

/** A heading as given, refusing the user's own. */
function headingOf(given: string): string {
  const heading = given.replace(/^#* */, "");
  if (heading === "My notes") throw new Refused("## My notes is the user's: agents never write there");
  return heading;
}

/** A hub's lines change only through a save, so none leaves it unrecorded. */
function refuseHubLine(note: string, heading: string): void {
  if (heading === "Now" && isHub(note))
    throw new Refused(
      `${note} is a hub, and its ## Now changes only through \`wbc vault save\`, which keeps what leaves it: \`wbc vault save - <<'EOF'\`, then \`## ${nameOf(note)}\` and a \`- <claim>\` line`,
    );
}

/** Whether a note gathers what's known of one thing. */
export const isHub = (note: string): boolean => HUBS.includes(readNote(note).properties.type?.[0] ?? "");

export function addLine(cwd: string, given: string, heading: string, line: string): string {
  const under = headingOf(heading);
  const note = noteAt(cwd, given);
  refuseHubLine(note, under);
  return change(note, (lines) => withLine(lines, under, line));
}

export function putBlocks(cwd: string, given: string, heading: string, text: string): string {
  const note = noteAt(cwd, given);
  const under = headingOf(heading);
  refuseHubLine(note, under);
  const blocks = blocksOf(text);
  if (!blocks) throw new Refused("put takes ### blocks on stdin, starting with one, and no # or ## heading");
  return change(note, (lines) => withBlocks(lines, under, blocks));
}

/** Lists a folder record's files in its own note. */
export function listFiles(cwd: string, given: string): string {
  const note = noteAt(cwd, given);
  const folder = recordOf(note);
  if (!folder) throw new Refused(`${note} isn't a plan, research or idea folder's own note`);
  return listIn(note, folder);
}

function listIn(note: string, folder: string): string {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .filter((file) => file !== basename(note) && !file.split("/").some((part) => part.startsWith(".")));
  return change(note, (lines) => withFiles(lines, files.sort()));
}

/** What every save does: today's day note made when missing, the note linked to it and dated, a record's files listed. */
export function touch(cwd: string, given: string): string {
  const note = noteAt(cwd, given);
  const today = localDay();
  const day = newNote(cwd, "day", today);
  if (note !== day) change(note, (lines) => withProperty(withListed(lines, "day", `[[${today}]]`), "updated", [today]));
  const folder = recordOf(note);
  if (folder) listIn(note, folder);
  return day;
}

/** Files each day note in daily/ under its year and month, and says where; folders that leaves empty go. */
export function fileDays(): string[] {
  const vault = vaultOrRefuse();
  const daily = join(vault, "daily");
  if (!isFolder(daily)) return [];
  // A folder of any other name there is the user's.
  const isOurs = (folder: string) => /^(?:past-years\/?)?(?:\d{4}(?:\/\d{2})?)?$/.test(relative(daily, folder));
  const files = readdirSync(daily, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && DAY.test(entry.name) && entry.name.endsWith(".md") && isOurs(entry.parentPath))
    .map((entry) => join(entry.parentPath, entry.name));
  return files.flatMap((from) => {
    const to = join(dayFolder(vault, nameOf(from)), basename(from));
    if (from === to) return [];
    if (existsSync(to)) return `left ${from} where it is: ${to} is there`;
    mkdirSync(dirname(to), { recursive: true });
    renameSync(from, to);
    removeEmpty(dirname(from), [daily, join(daily, "past-years")]);
    return to;
  });
}

/** Removes a folder left empty, and those around it, up to the ones to keep. Finder's .DS_Store counts as nothing. */
function removeEmpty(folder: string, keep: string[]): void {
  if (keep.includes(folder)) return;
  const left = readdirSync(folder);
  if (left.some((name) => name !== ".DS_Store")) return;
  if (left.length) rmSync(join(folder, ".DS_Store"));
  rmdirSync(folder);
  removeEmpty(dirname(folder), keep);
}

export const linesOf = (note: string): string[] => linesIn(readFileSync(note, "utf8")).lines;
/** A note's lines as its text, each ended as they are in it now. */
export function asText(note: string, lines: string[]): string {
  const { brk } = linesIn(readFileSync(note, "utf8"));
  return `${lines.join(brk)}${brk}`;
}

export const change = (note: string, edit: (lines: string[]) => string[]): string =>
  locked(note, () => rewrite(note, edit));
const changeText = (note: string, edit: (text: string) => string): string =>
  locked(note, () => {
    write(note, edit(readFileSync(note, "utf8")));
    return note;
  });

function rewrite(note: string, edit: (lines: string[]) => string[]): string {
  write(note, asText(note, edit(linesOf(note))));
  return note;
}

/** Writes a note through a file beside it, so a reader never sees half of one, its mode kept, and a link still a link. */
export function write(note: string, text: string): void {
  const stat = lstatSync(note, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink()) {
    writeFileSync(note, text);
    return;
  }
  besideIt(note, text, (file) => {
    if (stat) chmodSync(file, stat.mode);
    renameSync(file, note);
  });
}

/** Writes a note only where nothing is, whole too; false when another session put something there first. */
function writeNew(note: string, text: string): boolean {
  return besideIt(note, text, (file) => {
    try {
      // A rename would take the place of what's there; a link to the same file can't.
      linkSync(file, note);
    } catch (error) {
      if (existsSync(note)) return false;
      if (!(error instanceof Error && "code" in error && /^(?:EPERM|ENOTSUP|EOPNOTSUPP|ENOSYS)$/.test(`${error.code}`)))
        throw error;
      // A disk that has no such links.
      renameSync(file, note);
      return true;
    }
    rmSync(file);
    return true;
  });
}

function besideIt<T>(note: string, text: string, place: (file: string) => T): T {
  const beside = mkdtempSync(join(dirname(note), ".vault-note."));
  try {
    const file = join(beside, basename(note));
    writeFileSync(file, text);
    return place(file);
  } finally {
    rmSync(beside, { recursive: true });
  }
}
