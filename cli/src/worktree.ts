import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { branchStart, isPlanFolder, PLAN_FOLDER, worktrees } from "./branch.ts";
import { copyAsIs } from "./copy.ts";
import { activePlans, isWritten, type Plan, readPlan, type Work } from "./plan.ts";
import { hasBranch, mainCheckout } from "./repo.ts";
import { stateFolder } from "./request.ts";
import { ask, git, quote, Refused, run, runCheck, same } from "./shell.ts";

// Each plan is built in a checkout of its own, so two sessions can build two plans at the same moment. They sit in the
// repo's main checkout, since an agent has to ask before each edit outside the folder it runs in.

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

/** The checkout that has a PR's branch out, the main one included: git lets only one have it. */
export const checkoutWith = (work: Work): string | undefined =>
  worktrees(repoOf(work)).find(({ branch }) => branch === work.branch)?.path;

/** Whether a branch is one an active plan builds on in this repo. */
export const isPlansBranch = (main: string, branch: string): boolean => plansBranches(main).includes(branch);

/** The branches of the vault's active plans in a repo, but for one plan's. */
function plansBranches(main: string, but?: Plan): string[] {
  const others = activePlans().filter((folder) => isWritten(folder) && !(but && same(folder, but.folder)));
  return others.flatMap((folder) =>
    readPlan(folder).prs.flatMap(({ work }) => (work && same(work.repo, main) ? work.branch : [])),
  );
}

/** Where to start a PR whose branch is out nowhere: the plan's own checkout, a session's own free worktree, or none. */
function freeCheckout(cwd: string, plan: Plan, work: Work): string | undefined {
  const main = repoOf(work);
  const mine = plan.prs.flatMap((pr) => (pr.work && same(pr.work.repo, work.repo) ? pr.work.branch : []));
  const trees = worktrees(main);
  const own = trees.find(({ branch }) => branch !== undefined && mine.includes(branch));
  if (own) return own.path;
  const top = topOf(cwd);
  const here = trees.slice(1).find(({ path }) => top !== undefined && same(path, top));
  if (!here || isPlanFolder(main, here.path)) return undefined;
  const isTaken = here.branch !== undefined && plansBranches(main, plan).includes(here.branch);
  return isTaken || ask(["status", "--porcelain"], here.path) ? undefined : here.path;
}

/** Where a PR's `start` is run from, so it finds the checkout it would take. */
export const startsFrom = (cwd: string, plan: Plan, work: Work): string =>
  freeCheckout(cwd, plan, work) ?? repoOf(work);

/** The command that gives a branch that's out nowhere its checkout. */
export function toCheckOut(cwd: string, plan: Plan, work: Work): string {
  const main = repoOf(work);
  const free = freeCheckout(cwd, plan, work);
  const go = free
    ? ["-C", free, "switch", work.branch]
    : ["-C", main, "worktree", "add", join(main, PLAN_FOLDER, plan.name), work.branch];
  return `git ${go.map(quote).join(" ")}`;
}

export type Checkout = {
  top: string;
  /** Takes back a checkout, or a branch, made just now. */
  undo: () => void;
};

/** The checkout a PR is built in, its branch out there: the one it has, else one made for it. */
export function takeCheckout(cwd: string, plan: Plan, work: Work, base: string, isStarted: boolean): Checkout {
  const main = repoOf(work);
  const { branch } = work;
  const already = checkoutWith(work);
  if (already) return { top: already, undo: () => {} };
  const free = freeCheckout(cwd, plan, work);
  const top = free ?? join(main, PLAN_FOLDER, plan.name);
  const isThere = hasBranch(branch, main);
  if (isThere && !isStarted) {
    throw new Refused(
      `branch ${branch} already exists here. Meant for this work → \`${toCheckOut(cwd, plan, work)}\`, same command again.`,
    );
  }
  const from = isThere ? undefined : branchStart(main, branch, base);
  const made = free ? switchTo(free, branch, from) : addWorktree(main, top, branch, from);
  if (made) return { top, undo: made };
  // Another session made it a moment ago.
  const theirs = checkoutWith(work);
  if (theirs) return { top: theirs, undo: () => {} };
  throw new Refused(`couldn't make a checkout for ${branch} at ${top}`);
}

function switchTo(top: string, branch: string, from: string | undefined): () => void {
  const was = ask(["branch", "--show-current"], top);
  const back = was ? ["switch", "-q", was] : ["switch", "-q", "--detach", ask(["rev-parse", "HEAD"], top)];
  const { code, err } = git(["switch", "-q", ...(from ? ["--no-track", "-c", branch, from] : [branch])], top);
  if (code) throw new Refused(err.trim());
  return () => {
    if (git(back, top).code === 0 && from) git(["branch", "-q", "-D", branch], top);
  };
}

/** Makes a checkout, or nothing when another session was first. */
function addWorktree(main: string, top: string, branch: string, from: string | undefined): (() => void) | undefined {
  const folder = dirname(top);
  mkdirSync(folder, { recursive: true });
  // Hides the folder and itself from git, changing nothing of the repo's own.
  if (!existsSync(join(folder, ".gitignore"))) writeFileSync(join(folder, ".gitignore"), "*\n");
  git(["worktree", "prune"], main);
  const { code, err } = git(
    ["worktree", "add", "-q", ...(from ? ["--no-track", "-b", branch, top, from] : [top, branch])],
    main,
  );
  if (code) {
    if (/already (exists|used|checked out)/.test(err) && worktrees(main).some((tree) => tree.branch === branch))
      return undefined;
    throw new Refused(`couldn't make a checkout for ${branch} at ${top}: ${err.trim()}`);
  }
  forgetSetup(main, top);
  return () => {
    if (git(["worktree", "remove", top], main).code === 0 && from) git(["branch", "-q", "-D", branch], main);
  };
}

/** Brings what the repo's .worktreeinclude names of its ignored files into a checkout, as copies, never over one there. */
export function copyIncluded(main: string, top: string): void {
  if (same(main, top) || !existsSync(join(main, ".worktreeinclude"))) return;
  const wanted = ask(["ls-files", "-z", "-o", "-i", "-X", ".worktreeinclude"], main);
  // Only what git ignores: a new file not added yet is the other checkout's own work.
  const ignored = run("git", ["check-ignore", "-z", "--stdin"], main, wanted).out.split("\0");
  for (const file of ignored) {
    if (!file || file.startsWith(`${PLAN_FOLDER}/`) || lstatSync(join(top, file), { throwIfNoEntry: false })) continue;
    copyAsIs(join(main, file), join(top, file));
  }
}

/** The commands that have set a checkout up already, kept outside the repo. */
const setupFile = (main: string, top: string): string =>
  join(stateFolder(main), `setup-${createHash("sha256").update(realpathSync(top)).digest("hex").slice(0, 8)}`);

const forgetSetup = (main: string, top: string): void => rmSync(setupFile(main, top), { force: true });

/** Runs each command that sets a checkout up, once in each, and says why one failed. */
export function setUp(main: string, top: string, commands: string[]): void {
  const file = setupFile(main, top);
  const ran = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
  for (const command of commands) {
    if (ran.includes(command)) continue;
    const { code, out } = runCheck(command, top);
    if (code)
      throw new Refused(
        `Not started: setting up ${top} failed. A wrong command → the right one, same command again: the checkout is kept, and what worked isn't run twice. Else stop, and tell the user.\n\n${command}\nexit ${code}\n${out}`,
      );
    ran.push(command);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${ran.join("\n")}\n`);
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
