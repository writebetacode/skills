import { existsSync, lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { branchStart, forgetGone, startOf, switched, wayBack, worktrees } from "../branches/branch.ts";
import { copyAsIs } from "../branches/copy.ts";
import { isPlanFolder, keepRecord, PLAN_FOLDER, recordOf } from "../branches/made.ts";
import { hasBranch, mainCheckout } from "../repo/repo.ts";
import { ask, type Caller, git, Refused, run, runCheck, same } from "../shell.ts";
import { activePlans, isWritten, type Plan, type Pr, readPlan, type Work, workOf } from "./plan.ts";
import { cutAt } from "./spec-commits.ts";
import { checkOut } from "./steps.ts";

// Each PR of a plan is built in a checkout of its own, so two sessions can build two plans, or two PRs of one, at the
// same moment. They sit in the repo's main checkout, since an agent has to ask before each edit outside the folder it
// runs in.

/** The main checkout of a PR's repo. */
export function repoOf(work: Work): string {
  const main = existsSync(work.repo) ? mainCheckout(work.repo) : undefined;
  if (!main) throw new Refused(`the PR's repo isn't at ${work.repo}`);
  return main;
}

/** The checkout a folder is in. */
export const topOf = (cwd: string): string | undefined => {
  const { code, out } = git(["rev-parse", "--show-toplevel"], cwd);
  return code ? undefined : out.trimEnd();
};

/** A repo's worktrees that are there: git goes on listing one deleted by hand. */
const standing = (main: string) => worktrees(main).filter(({ path }) => existsSync(path));

/** The checkout that has a PR's branch out, the main one included: git lets only one have it. */
export const checkoutWith = (work: Work): string | undefined =>
  standing(repoOf(work)).find(({ branch }) => branch === work.branch)?.path;

/** Whether a checkout is halfway through a rebase. */
export const isRebasing = (top: string): boolean =>
  worktrees(top).some((tree) => tree.isRebasing && same(tree.path, top));

/** Whether a branch is one an active plan builds on in this repo. */
export const isPlansBranch = (main: string, branch: string): boolean => plansBranches(main).includes(branch);

/** The branches of the vault's active plans in a repo, but for one plan's. */
function plansBranches(main: string, but?: Plan): string[] {
  const others = activePlans().filter((folder) => isWritten(folder) && !(but && same(folder, but.folder)));
  return others.flatMap((folder) =>
    readPlan(folder).prs.flatMap(({ work }) => (work && same(work.repo, main) ? work.branch : [])),
  );
}

/**
 * A session's own worktree, to build a PR in whose branch is out nowhere. Never the main checkout, which is the user's to
 * switch; nor one made for a PR, or with one being built in it, which another session may be at between two tasks; nor
 * one with uncommitted work, which would come along. `fresh`: nor one with anything committed past that commit.
 */
function freeCheckout(cwd: string, plan: Plan, work: Work, fresh?: string): string | undefined {
  const main = repoOf(work);
  const top = topOf(cwd);
  const [, ...linked] = standing(main);
  const here = linked.find(({ path }) => top !== undefined && same(path, top));
  if (!here || isPlanFolder(main, here.path)) return undefined;
  const building = plan.prs.flatMap((pr) =>
    pr.state === "building" && pr.work && same(pr.work.repo, work.repo) ? pr.work.branch : [],
  );
  const isTaken = here.branch !== undefined && [...building, ...plansBranches(main, plan)].includes(here.branch);
  if (isTaken || ask(["status", "--porcelain"], here.path)) return undefined;
  if (fresh && git(["merge-base", "--is-ancestor", "HEAD", fresh], here.path).code) return undefined;
  return here.path;
}

/** Where a PR's `start` is run from, so it finds the checkout it would take. */
export const startsFrom = (cwd: string, plan: Plan, work: Work): string =>
  freeCheckout(cwd, plan, work) ?? repoOf(work);

export type Checkout = {
  top: string;
  /** Takes back a checkout, or a branch, made just now. */
  undo: () => void;
};

/** Refuses a branch that was here before its PR began, unless it's checked out, which says it's meant. */
export function refuseTaken(caller: Caller, plan: Plan, pr: Pr): void {
  const work = workOf(plan, pr);
  if (!hasBranch(work.branch, repoOf(work)) || checkoutWith(work)) return;
  throw new Refused(
    `branch ${work.branch} already exists here. Meant for this work → \`${checkOut(caller, plan, pr)}\`, same command again.`,
  );
}

/** The checkout a PR is built in, its branch out there: the one it has, else one made for it. `fresh`: as freeCheckout. */
export function takeCheckout(cwd: string, plan: Plan, pr: Pr, base: string, fresh?: string): Checkout {
  const work = workOf(plan, pr);
  const main = repoOf(work);
  const { branch } = work;
  const already = checkoutWith(work);
  if (already) return { top: already, undo: () => {} };
  forgetGone(main, [branch]);
  const free = freeCheckout(cwd, plan, work, fresh);
  const top = free ?? join(main, PLAN_FOLDER, `${plan.name}-${pr.id}`);
  const from = hasBranch(branch, main) ? undefined : branchStart(main, branch, base, cutAt(plan, pr, main, base));
  const made = free ? switchTo(free, branch, from) : addWorktree(main, top, branch, from);
  if (made) return { top, undo: made };
  // Another session made it a moment ago.
  const theirs = checkoutWith(work);
  if (theirs) return { top: theirs, undo: () => {} };
  throw new Refused(`couldn't make a checkout for ${branch} at ${top}`);
}

function switchTo(top: string, branch: string, from: string | undefined): () => void {
  const back = wayBack(top);
  const { code, err } = switched(top, branch, ...(from ? ["--no-track", "-c", branch, startOf(top, from)] : []));
  if (code) throw new Refused(err.trim());
  return () => {
    if (back() && from) git(["branch", "-q", "-D", branch], top);
  };
}

/** Makes a checkout, or nothing when another session was first. */
function addWorktree(main: string, top: string, branch: string, from: string | undefined): (() => void) | undefined {
  const folder = dirname(top);
  mkdirSync(folder, { recursive: true });
  // Hides the folder and itself from git, changing nothing of the repo's own.
  if (!existsSync(join(folder, ".gitignore"))) writeFileSync(join(folder, ".gitignore"), "*\n");
  const { code, err } = git(
    ["worktree", "add", "-q", ...(from ? ["--no-track", "-b", branch, top, startOf(main, from)] : [top, branch])],
    main,
  );
  if (code) {
    const there = worktrees(main).find((tree) => tree.branch === branch);
    if (there && /already (exists|used|checked out)/.test(err)) return undefined;
    // With it there, only a hook of the repo's failed.
    if (!there || !same(there.path, top))
      throw new Refused(`couldn't make a checkout for ${branch} at ${top}: ${err.trim()}`);
  }
  const undo = () => {
    if (git(["worktree", "remove", top], main).code === 0 && from) git(["branch", "-q", "-D", branch], main);
  };
  try {
    keepRecord(main, top, { isMade: true, ran: [] });
  } catch (error) {
    undo();
    throw error;
  }
  return undo;
}

/** Brings what the repo's .worktreeinclude names of its ignored files into a checkout, as copies, never over one there. */
export function copyIncluded(main: string, top: string): void {
  if (same(main, top) || !existsSync(join(main, ".worktreeinclude"))) return;
  const wanted = ask(["ls-files", "-z", "-o", "-i", "-X", ".worktreeinclude"], main);
  // Only what git ignores: a new file not added yet is the other checkout's own work.
  const ignored = run("git", ["check-ignore", "-z", "--stdin"], main, wanted).out.split("\0");
  for (const file of ignored) {
    // A folder is a repo or a checkout of its own, another session's say.
    if (!file || file.endsWith("/") || file.startsWith(`${PLAN_FOLDER}/`)) continue;
    if (lstatSync(join(top, file), { throwIfNoEntry: false })) continue;
    copyAsIs(join(main, file), join(top, file));
  }
}

/** Runs each command that sets a checkout up, once in each, and says why one failed. */
export function setUp(main: string, top: string, commands: string[]): void {
  const { isMade, ran } = recordOf(main, top);
  for (const command of commands) {
    if (ran.includes(command)) continue;
    const { code, out } = runCheck(command, top);
    if (code)
      throw new Refused(
        `Not started: setting up ${top} failed. A wrong command → the right one, same command again: the checkout is kept, and what worked isn't run twice. Else stop, and tell the user.\n\n${command}\nexit ${code}\n${out}`,
      );
    ran.push(command);
    keepRecord(main, top, { isMade, ran });
  }
}

/** The commit hooks a checkout would skip without a word: their folder, set for the whole repo, isn't in it. */
export function hooksMissing(top: string): string | undefined {
  const { out } = git(["config", "--type=path", "core.hooksPath"], top);
  const path = out.trimEnd();
  return path && !isAbsolute(path) && !existsSync(resolve(top, path)) ? path : undefined;
}

/** What the main checkout has that git ignores and another lacks: why a check may fail in a fresh one alone. */
export function lacking(main: string, top: string): string[] {
  if (same(main, top)) return [];
  const { out } = git(["ls-files", "-z", "-o", "-i", "--exclude-standard", "--directory"], main);
  const wanted = out
    .split("\0")
    .filter((path) => path && !path.startsWith(`${PLAN_FOLDER}/`) && basename(path) !== ".DS_Store");
  return wanted.filter((path) => !existsSync(join(top, path)));
}
