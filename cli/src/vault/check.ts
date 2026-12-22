import { dirname, normalize, relative } from "node:path";
import { Refused } from "../shell.ts";
import { type Kind, kindOf, readNote, vaultFiles } from "./files.ts";
import { HUBS, nameOf } from "./find.ts";
import { longBy } from "./long.ts";
import { obsidian } from "./obsidian.ts";
import { usesObsidian } from "./root.ts";
import type { Properties } from "./text.ts";

/** A link as written, and the file it leads to, from the vault's root, or nothing. */
type Link = { to: string; file: string | undefined };
type Read = { path: string; properties: Properties; links: Link[]; tags: string[] };
type All = { notes: Map<string, Read>; isHub: (path: string) => boolean };

const STALE_AFTER_DAYS = 90;

/**
 * What a note's links are short of: `unresolved <link>` for each, in its text or properties, that leads nowhere, and
 * `no-hub` when a record or to-do links to no hub. A link to an idea counts as one, and an idea needs none itself, in a
 * vault with ideas. What isn't a note is never read, so nothing is said of its links: it's refused, saying what it is.
 */
export const checkNote = (vault: string, path: string): string[] =>
  checkNotes(vault, [path]).flatMap(({ said }) => said);

/** The same for several, the vault read once. */
export function checkNotes(vault: string, paths: string[]): { path: string; said: string[] }[] {
  for (const path of paths) refuseOther(vault, path);
  const all = readAll(vault);
  const byApp = unresolvedByApp(vault) ?? [];
  return paths.map((path) => ({ path, said: linksShort(relative(vault, path), all, byApp) }));
}

function refuseOther(vault: string, path: string): void {
  const name = relative(vault, path);
  const what: Record<Exclude<Kind, "note">, string> = {
    work: "a record's working file",
    doc: "one of an idea's docs",
    template: "a template",
    file: "a file of another kind",
  };
  const kind = kindOf(vault, path)?.kind ?? "file";
  if (kind !== "note") throw new Refused(`${name} is ${what[kind]}, not a note: nothing to check`);
}

function linksShort(name: string, { notes, isHub }: All, byApp: { from: string; to: string }[]): string[] {
  const note = notes.get(name);
  const links = note?.links ?? [];
  const lost = [
    ...links.flatMap(({ to, file }) => (file ? [] : to)),
    ...byApp.flatMap(({ from, to }) => (from === name ? to : [])),
  ];
  const said = lost.map((to) => `unresolved ${to}`);
  const needsNone = isHub(name) || note?.properties.type?.[0] === "day";
  if (!needsNone && !links.some(({ file }) => file && file !== name && isHub(file))) said.push("no-hub");
  return tidied(said);
}

/**
 * What a tidy of the whole vault looks for, a line each:
 * - unresolved <note> <link>
 * - orphan <note>: it links to nothing and nothing links to it, so it sits alone; day notes and the guide aside
 * - duplicate <hub> <hub>: a name or alias of theirs matches, case, punctuation and a plural s aside
 * - tag <a> <b>: equal but for case, - and _
 * - stale <hub> <verified|never>: verified over 90 days ago, or never
 * - long <hub> <lines> <words>: too long to read at the start of work, and not condensed since it grew
 * A hub a tidy marked `status: replaced` is settled: never a duplicate, stale or long.
 */
export function checkVault(vault: string): string[] {
  const { notes } = readAll(vault);
  const all = [...notes.values()];
  const typeOf = (note: Read) => note.properties.type?.[0] ?? "";
  const lost = [
    ...all.flatMap(({ path, links }) => links.flatMap(({ to, file }) => (file ? [] : { from: path, to }))),
    ...(unresolvedByApp(vault) ?? []),
    // A history keeps its lines word for word, so a link in one that leads nowhere stays.
  ].filter(({ from }) => notes.has(from) && notes.get(from)?.properties.type?.[0] !== "history");
  const aloneByApp = usesObsidian() ? orphansByApp(vault) : undefined;
  const linked = new Set<string>();
  for (const { path, links } of all)
    for (const { file } of links) if (file && file !== path) linked.add(path).add(file);
  const alone = all.filter(
    (note) =>
      (aloneByApp ? aloneByApp.has(note.path) : !linked.has(note.path)) &&
      typeOf(note) !== "day" &&
      !note.path.startsWith("daily/") &&
      note.path !== "Vault guide.md",
  );

  const hubs = all.filter((note) => HUBS.includes(typeOf(note)) && note.properties.status?.[0] !== "replaced");
  const owners = new Map<string, string>();
  const twins = hubs.flatMap(({ path, properties }) =>
    [nameOf(path), ...(properties.aliases ?? [])].flatMap((name) => {
      const key = name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .replace(/s$/, "");
      const owner = key ? (owners.get(key) ?? path) : path;
      if (key) owners.set(key, owner);
      return owner === path ? [] : `duplicate ${owner} ${path}`;
    }),
  );
  const tags = new Map<string, Set<string>>();
  for (const tag of all.flatMap((note) => [...(note.properties.tags ?? []), ...note.tags])) {
    const key = tag.toLowerCase().replace(/[-_]/g, "");
    tags.set(key, (tags.get(key) ?? new Set()).add(tag));
  }
  const oldest = localDay(-STALE_AFTER_DAYS);
  return tidied([
    ...lost.map(({ from, to }) => `unresolved ${from} ${to}`),
    ...alone.map(({ path }) => `orphan ${path}`),
    ...twins,
    ...[...tags.values()].flatMap(([first, ...others]) => others.map((other) => `tag ${first} ${other}`)),
    ...hubs.flatMap(({ path, properties }) => {
      const verified = properties.verified?.[0];
      return verified && verified >= oldest ? [] : `stale ${path} ${verified ?? "never"}`;
    }),
    ...hubs.flatMap(({ path }) => {
      const by = longBy(`${vault}/${path}`);
      return by ? `long ${path} ${by.lines} ${by.words}` : [];
    }),
  ]);
}

const tidied = (lines: string[]) => [...new Set(lines)].sort();

/** A day as the vault writes it, some days from a moment, by default now, where the user is. */
export function localDay(offset = 0, from = new Date()): string {
  const day = new Date(from);
  day.setDate(day.getDate() + offset);
  const two = (part: number) => `${part}`.padStart(2, "0");
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}

function unresolvedByApp(vault: string): { from: string; to: string }[] | undefined {
  const said = usesObsidian() ? obsidian(vault, ["unresolved", "verbose", "format=tsv"]) : undefined;
  return said?.split("\n").flatMap((line) => {
    const [to, , from] = line.split("\t");
    return to && from ? { from, to } : [];
  });
}

/** The notes Obsidian has on both its lists, linked from nowhere and linking nowhere, or nothing when it fails. */
function orphansByApp(vault: string): Set<string> | undefined {
  const orphans = obsidian(vault, ["orphans"]);
  const ends = orphans === undefined ? undefined : obsidian(vault, ["deadends"]);
  if (orphans === undefined || ends === undefined) return undefined;
  const dead = new Set(ends.split("\n"));
  return new Set(orphans.split("\n").filter((path) => dead.has(path)));
}

/** Every note with its links, read as Obsidian reads them, by path from the vault's root. */
function readAll(vault: string): All {
  const files = vaultFiles(vault).map(({ kind, path }) => ({ kind, path: relative(vault, path) }));
  const lead = leads(files);
  const notes = new Map<string, Read>();
  for (const { kind, path } of files) {
    if (kind !== "note") continue;
    const { properties, body } = readNote(`${vault}/${path}`);
    const text = prose(body);
    const inProperties = Object.values(properties).flat().join("\n");
    const links = [...wikiLinks(`${inProperties}\n${text}`, lead), ...pathLinks(text, dirname(path), lead)];
    const tags = [...text.matchAll(/(?:^|[ \t(])#([A-Za-z][\w/-]*)/gm)].map(([, tag = ""]) => tag);
    notes.set(path, { path, properties, links, tags });
  }
  const kinds = files.some(({ path }) => path === "templates/idea.md") ? [...HUBS, "idea"] : HUBS;
  return { notes, isHub: (path) => kinds.includes(notes.get(path)?.properties.type?.[0] ?? "") };
}

/** A body without its code blocks and code spans, whose links and tags aren't any. */
function prose(body: string[]): string {
  let code = false;
  return body
    .filter((line) => {
      const fence = /^[ \t]*(```|~~~)/.test(line);
      if (fence) code = !code;
      return !fence && !code;
    })
    .map((line) => line.replaceAll(/`[^`]*`/g, ""))
    .join("\n");
}

type Leads = {
  /** The file at a path from the vault's root. */
  at: (path: string) => string | undefined;
  /** The file a name leads to, a note before any other. */
  named: (name: string) => string | undefined;
  /** A file whose path is this one or ends in it, .md or not. */
  ending: (path: string) => string | undefined;
};

/** Where a link leads, case aside, but for a path given in full. */
function leads(files: { kind: Kind; path: string }[]): Leads {
  const paths = new Set(files.map(({ path }) => path));
  const byName = new Map<string, string>();
  for (const { path } of files) {
    const file = path.toLowerCase().split("/").at(-1) ?? "";
    byName.set(file, path);
    if (file.endsWith(".md")) byName.set(file.slice(0, -3), path);
  }
  for (const { kind, path } of files) if (kind === "note") byName.set(nameOf(path).toLowerCase(), path);
  return {
    at: (path) => (paths.has(path) ? path : undefined),
    named: (name) => byName.get(name.toLowerCase()),
    ending: (path) => {
      const ends = [path, `${path}.md`].map((end) => `/${end.toLowerCase()}`);
      return files.find((file) => ends.some((end) => `/${file.path.toLowerCase()}`.endsWith(end)))?.path;
    },
  };
}

/** A path with its . and .. parts worked out, never above the vault's root. */
const inVault = (path: string): string => normalize(`/${path}`).replace(/^\/|\/$/g, "");

/** [[links]]: the target alone, with no heading, block or alias, nor the \ a table puts before a |. */
const wikiLinks = (text: string, lead: Leads): Link[] =>
  [...text.matchAll(/\[\[([^\]\n]+)\]\]/g)].flatMap(([, inside = ""]) => {
    const to = inside.replace(/[#|].*/, "").replace(/\\$/, "");
    return to ? { to, file: to.includes("/") ? lead.ending(inVault(to)) : lead.named(to) } : [];
  });

/** [text](path) links to the vault's files: from the note's folder, else the root, else by name. */
const pathLinks = (text: string, folder: string, lead: Leads): Link[] =>
  [...text.matchAll(/\]\(([^)\n]+)\)/g)].flatMap(([, inside = ""]) => {
    const whole = inside
      .replace(/^[ \t]*</, "")
      .replace(/>[ \t]*$/, "")
      .replace(/[ \t]+".*"$/, "");
    if (/^([A-Za-z][A-Za-z0-9+.-]*:|#)/.test(whole)) return [];
    const to = whole.replace(/#.*/, "").replaceAll("%20", " ");
    if (!to) return [];
    const root = inVault(to);
    const file =
      lead.at(inVault(`${folder}/${to}`)) ?? lead.at(root) ?? (to.includes("/") ? lead.ending(root) : lead.named(to));
    return { to, file };
  });
