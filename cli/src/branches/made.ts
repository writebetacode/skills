import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { isWritten, readPlan } from "../build/plan.ts";
import { stateFolder } from "../build/request.ts";
import { same } from "../shell.ts";
import { findNotes } from "../vault/find.ts";
import { vaultIfSet } from "../vault/root.ts";

// Which worktrees wbc made itself, so that it clears away no other. A file for each, outside the repo: when git made it,
// so one made again in its place starts afresh, then each command that has set it up.

/** Where each PR of a plan has a checkout of its own, inside the repo's main one. */
export const PLAN_FOLDER = ".worktrees";
export const isPlanFolder = (main: string, top: string): boolean => same(dirname(top), join(main, PLAN_FOLDER));

const fileFor = (main: string, top: string): string => {
  const hash = createHash("sha256").update(realpathSync(top)).digest("hex").slice(0, 8);
  return join(stateFolder(main), `setup-${hash}`);
};
const madeAt = (top: string) => `made ${statSync(join(top, ".git")).mtimeMs}`;

/** What has set up a checkout wbc made, or nothing when it has no record of making it. */
export function setUpBy(main: string, top: string): string[] | undefined {
  const file = fileFor(main, top);
  const [made, ...ran] = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
  return made === madeAt(top) ? ran : undefined;
}

/** Records a checkout as wbc's own, with what has set it up. */
export function noteMade(main: string, top: string, ran: string[]): void {
  const file = fileFor(main, top);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${[madeAt(top), ...ran].join("\n")}\n`);
}

/**
 * Whether a worktree is one wbc made for a branch. One older than its records is when a plan names that branch and the
 * worktree is where that plan's goes: anything else in there is the user's.
 */
export function isOurs(main: string, top: string, branch: string): boolean {
  if (!isPlanFolder(main, top)) return false;
  if (setUpBy(main, top)) return true;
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
