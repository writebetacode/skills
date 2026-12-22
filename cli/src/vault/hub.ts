import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { mainCheckout, originOf, repoName } from "../repo/repo.ts";
import { Refused, same } from "../shell.ts";
import { notesIn, readNote } from "./files.ts";
import { nameOf } from "./find.ts";
import { cleanName, findName, isHub, newNote, setProperty, Taken } from "./note.ts";
import { vaultIfSet, vaultOrRefuse } from "./root.ts";

/** The hub a name leads to, by its own or another it goes by; one a tidy found a repeat leads to the one that stayed. */
export function hubNamed(vault: string, given: string): string | undefined {
  const name = cleanName(given.replace(/\.md$/, "")).toLowerCase();
  const hubs = notesIn(vault).filter(isHub);
  const byName = (wanted: string) =>
    hubs.find((path) => nameOf(path).toLowerCase() === wanted) ??
    hubs.find((path) => readNote(path).properties.aliases?.some((alias) => alias.toLowerCase() === wanted));
  let path = byName(name);
  for (let hops = 0; path && hops < 5; hops++) {
    const { properties, body } = readNote(path);
    if (properties.status?.[0] !== "replaced") return path;
    const [, stayed] = /\[\[([^\]|#]+)/.exec(body.find((line) => line.trim()) ?? "") ?? [];
    path = stayed ? byName(stayed.toLowerCase()) : undefined;
  }
  return path;
}

/** A repo's hub by its origin, or the one that stayed when a tidy joined it to another. */
function whoStayed(path: string): string {
  const vault = vaultIfSet();
  return (vault && readNote(path).properties.status?.[0] === "replaced" && hubNamed(vault, nameOf(path))) || path;
}

/**
 * A repo's hub, made when missing: the one whose origin is the repo's, else one by the repo's name, or the name given,
 * with its origin set. A hub of that name with no origin is claimed. Two repos never share one: a name another repo's
 * hub or another note has is refused.
 */
export function repoHub(cwd: string, path = ".", name?: string, folder?: string): string {
  const hubs = folder === undefined ? join(vaultOrRefuse(), "repos") : resolve(cwd, folder);
  const own = repoName(cwd, path, hubs);
  if (own.hub) return whoStayed(join(hubs, `${own.name}.md`));
  const wanted = name ?? own.name;
  const checkout = mainCheckout(resolve(cwd, path)) ?? resolve(cwd, path);
  const origin = originOf(checkout);
  const hub = claim(cwd, wanted, hubs);
  return origin ? setProperty(cwd, hub, "origin", [origin]) : hub;
}

/** The hub `repoHub` would give, its path only when it's there: nothing is made, and what it would refuse is refused. */
export function hubOfRepo(cwd: string, path: string): { name: string; path?: string } {
  const vault = vaultOrRefuse();
  const hubs = join(vault, "repos");
  const own = repoName(cwd, path, hubs);
  if (own.hub) {
    const path = whoStayed(join(hubs, `${own.name}.md`));
    return { name: nameOf(path), path };
  }
  const there = findName(vault, cleanName(own.name));
  if (!there) return { name: cleanName(own.name) };
  if (!isFree(there, hubs))
    throw new Refused(
      `the name ${own.name} is taken by ${there}: ask the user for another, then \`wbc vault repo --name <it> ${path}\` before the same save`,
    );
  return { name: own.name, path: there };
}

function claim(cwd: string, name: string, hubs: string): string {
  try {
    return newNote(cwd, "repo", name, hubs);
  } catch (error) {
    if (!(error instanceof Taken)) throw error;
    if (isFree(error.path, hubs)) return error.path;
    throw new Refused(
      `the name ${name} is taken by ${error.path}: ask the user for another, then the same command with --name <it>`,
    );
  }
}

/** Whether a note is a repo's hub that no repo has claimed yet. */
const isFree = (note: string, hubs: string): boolean =>
  same(dirname(note), hubs) && !readNote(note).properties.origin?.length;

const RECORDS = { plan: "plans", research: "research", reviews: "reviews" } as const;
export type Records = keyof typeof RECORDS;
export const isRecords = (area: string): area is Records => Object.hasOwn(RECORDS, area);

/** The folder where a skill keeps its records of one area, a repo's own for reviews, made when `make` says so. */
export function recordsFolder(cwd: string, area: Records, make: boolean, path?: string): string {
  const all = join(vaultOrRefuse(), RECORDS[area]);
  const folder = area === "reviews" ? join(all, repoName(cwd, path).name) : all;
  if (make) mkdirSync(folder, { recursive: true });
  return folder;
}
