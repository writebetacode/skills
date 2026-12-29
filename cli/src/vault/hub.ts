import { mkdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { address } from "../repo/address.ts";
import { mainCheckout, originOf, repoName } from "../repo/repo.ts";
import { titleLink } from "../reviews/entries.ts";
import { keysOf, Refused, same } from "../shell.ts";
import { notesIn, readNote } from "./files.ts";
import { nameOf } from "./find.ts";
import { cleanName, findName, isHub, keyOf, linesOf, newNote, setProperty, Taken } from "./note.ts";
import { vaultIfSet, vaultOrRefuse } from "./root.ts";

/** The hub a name leads to, by its own or another it goes by; one a tidy found a repeat leads to the one that stayed. */
export function hubNamed(vault: string, given: string): string | undefined {
  const hubs = notesIn(vault).filter(isHub);
  const byName = (name: string) => {
    const key = keyOf(name);
    return (
      hubs.find((path) => nameOf(path) === name) ??
      hubs.find((path) => keyOf(nameOf(path)) === key) ??
      hubs.find((path) => readNote(path).properties.aliases?.some((alias) => keyOf(alias) === key))
    );
  };
  let path = byName(given.replace(/\.md$/, ""));
  for (let hops = 0; path && hops < 5; hops++) {
    const { properties, body } = readNote(path);
    if (properties.status?.[0] !== "replaced") return path;
    const [, stayed] = /\[\[([^\]|#]+)/.exec(body.find((line) => line.trim()) ?? "") ?? [];
    path = stayed ? byName(stayed) : undefined;
  }
  return path;
}

/** A repo's hub by its origin, or the one that stayed when a tidy joined it to another. */
function whoStayed(path: string): string {
  const vault = vaultIfSet();
  return (vault && readNote(path).properties.status?.[0] === "replaced" && hubNamed(vault, nameOf(path))) || path;
}

/** A repo's main checkout, else the folder itself. */
const rootAt = (cwd: string, path = "."): string => mainCheckout(resolve(cwd, path)) ?? resolve(cwd, path);
/** What tells a repo from any other: its origin's address, else its folder. */
const addressAt = (root: string): string => {
  const origin = originOf(root);
  return origin ? address(origin) : root;
};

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
  const origin = originOf(rootAt(cwd, path));
  const hub = claim(cwd, wanted, hubs);
  return origin ? setProperty(cwd, hub, "origin", [origin]) : hub;
}

/** A repo's hub: its path only when it's there, and whether it's the repo's already. */
type RepoHub = { name: string; path?: string; isOwn?: boolean };

/** The hub `repoHub` would give: nothing is made, and what it would refuse is refused. */
export function hubOfRepo(cwd: string, path: string): RepoHub {
  const vault = vaultOrRefuse();
  const hubs = join(vault, "repos");
  const own = repoName(cwd, path, hubs);
  if (own.hub) {
    const path = whoStayed(join(hubs, `${own.name}.md`));
    return { name: nameOf(path), path, isOwn: true };
  }
  const there = findName(vault, own.name);
  if (!there) return { name: cleanName(own.name) };
  if (!isFree(there, hubs))
    throw new Refused(
      `the name ${own.name} is taken by ${there}: ask the user for another, then \`wbc vault repo --name <it> ${path}\` before the same save`,
    );
  return { name: own.name, path: there };
}

/** Refuses two repos that would each get a hub of one name, new or not claimed yet: the second would take the first's. */
export function refuseTwins(cwd: string, hubs: (RepoHub & { repo: string })[]): void {
  const news = new Map<string, string>();
  for (const { name, isOwn, repo } of hubs) {
    if (isOwn) continue;
    const own = addressAt(rootAt(cwd, repo));
    const other = news.get(keyOf(name)) ?? own;
    if (other !== own)
      throw new Refused(
        `${other} and ${own} would both get the hub ${name}: ask the user for a name for one, then \`wbc vault repo --name <it> ${repo}\` before the same save`,
      );
    news.set(keyOf(name), own);
  }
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
/** The area a name is of, its own or its folder's. */
export const recordsNamed = (given: string): Records | undefined =>
  keysOf(RECORDS).find((area) => area === given || RECORDS[area] === given);

/**
 * What a repo's reviews go by: its name, its owner's before it when another repo's hub has that name. Those it had under
 * its name alone, before the other got its hub, keep it there. Cleaned, since a review's folder, its file and its copy of
 * the code are each found by it.
 */
export function reviewsName(cwd: string, path?: string): string {
  const { name: given, hub } = repoName(cwd, path);
  const name = cleanName(given);
  const vault = vaultIfSet();
  const there = hub || !vault ? undefined : findName(vault, name);
  if (!vault || !there || dirname(there) !== join(vault, "repos") || isFree(there, dirname(there))) return name;
  const own = addressAt(rootAt(cwd, path));
  const isOwn = (review: string) => address(titleLink(linesOf(review)) ?? "").startsWith(`${own}/`);
  if (notesIn(vault).some((path) => path.startsWith(`${join(vault, RECORDS.reviews, name)}/`) && isOwn(path)))
    return name;
  return cleanName(`${basename(dirname(own))}-${name}`);
}

/** The folder where a skill keeps its records of one area, a repo's own for reviews, made when `make` says so. */
export function recordsFolder(cwd: string, area: Records, make: boolean, path?: string): string {
  const all = join(vaultOrRefuse(), RECORDS[area]);
  const folder = area === "reviews" ? join(all, reviewsName(cwd, path)) : all;
  if (make) mkdirSync(folder, { recursive: true });
  return folder;
}
