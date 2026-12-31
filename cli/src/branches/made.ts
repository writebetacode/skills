import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { isWritten, readPlan } from "../build/plan.ts";
import { stateFolder } from "../build/request.ts";
import { attemptAt, hashOf, same } from "../shell.ts";
import { findNotes } from "../vault/find.ts";
import { vaultIfSet } from "../vault/root.ts";

// Which worktrees wbc made itself, so that it clears away no other. A file for each, outside the repo: when git made it,
// so one made again in its place starts afresh, then each command that has set it up. One the user made has a file too,
// once a command has set it up, which says so.

/** Where each PR of a plan has a checkout of its own, inside the repo's main one. */
export const PLAN_FOLDER = ".worktrees";
/** The one for a branch, named after it, flat: whatever looks for them looks one folder down. */
export const planCheckout = (main: string, branch: string): string =>
  join(main, PLAN_FOLDER, branch.replaceAll("/", "-"));
export const isPlanFolder = (main: string, top: string): boolean => same(dirname(top), join(main, PLAN_FOLDER));

const fileFor = (main: string, top: string): string => join(stateFolder(main), `setup-${hashOf(top)}`);
const madeAt = (top: string) => statSync(join(top, ".git")).mtimeMs;

/** What wbc keeps of a checkout: whether it made it, or the user did, and what has set it up. */
type Kept = { isMade: boolean; ran: string[] };

export function recordOf(main: string, top: string): Kept {
  const file = fileFor(main, top);
  const [head, ...ran] = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
  const [by, at] = head?.split(" ") ?? [];
  return at === `${madeAt(top)}` ? { isMade: by === "made", ran } : { isMade: false, ran: [] };
}

export function keepRecord(main: string, top: string, { isMade, ran }: Kept): void {
  const file = fileFor(main, top);
  attemptAt(file, () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${[`${isMade ? "made" : "found"} ${madeAt(top)}`, ...ran].join("\n")}\n`);
  });
}

/**
 * Whether a worktree is one wbc made for a branch. One older than its records is when a plan names that branch and the
 * worktree has the name that plan's had then: anything else in there is the user's.
 */
export function isOurs(main: string, top: string, branch: string): boolean {
  if (!isPlanFolder(main, top)) return false;
  if (recordOf(main, top).isMade) return true;
  const vault = vaultIfSet();
  const plans = vault ? findNotes(vault, { names: [], type: "plan" }).map(({ path }) => dirname(path)) : [];
  return plans.filter(isWritten).some((folder) => {
    // An archived plan's folder has its day before its name, and an old one's checkout no PR after it.
    const name = basename(folder).replace(/^\d{4}-\d\d-\d\d-/, "");
    return readPlan(folder).prs.some(
      ({ id, work }) =>
        work?.branch === branch && same(work.repo, main) && [name, `${name}-${id}`].includes(basename(top)),
    );
  });
}
