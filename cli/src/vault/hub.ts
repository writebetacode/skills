import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { mainCheckout, originOf, repoName } from "../repo.ts";
import { Refused, same } from "../shell.ts";
import { readNote } from "./files.ts";
import { newNote, setProperty, Taken } from "./note.ts";
import { vaultOrRefuse } from "./root.ts";

/**
 * A repo's hub, made when missing: the one whose origin is the repo's, else one by the repo's name, or the name given,
 * with its origin set. A hub of that name with no origin is claimed. Two repos never share one: a name another repo's
 * hub or another note has is refused.
 */
export function repoHub(cwd: string, path = ".", name?: string, folder?: string): string {
  const hubs = folder === undefined ? join(vaultOrRefuse(), "repos") : resolve(cwd, folder);
  const own = repoName(cwd, path, hubs);
  if (own.hub) return join(hubs, `${own.name}.md`);
  const wanted = name ?? own.name;
  const checkout = mainCheckout(resolve(cwd, path)) ?? resolve(cwd, path);
  const origin = originOf(checkout);
  const hub = claim(cwd, wanted, hubs);
  return origin ? setProperty(cwd, hub, "origin", [origin]) : hub;
}

function claim(cwd: string, name: string, hubs: string): string {
  try {
    return newNote(cwd, "repo", name, hubs);
  } catch (error) {
    if (!(error instanceof Taken)) throw error;
    const isFree = same(dirname(error.path), hubs) && !readNote(error.path).properties.origin?.length;
    if (isFree) return error.path;
    throw new Refused(
      `the name ${name} is taken by ${error.path}: ask the user for another, then the same command with --name <it>`,
    );
  }
}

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
