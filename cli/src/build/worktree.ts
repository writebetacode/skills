import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { baseRef, branchStart, isPlanFolder, PLAN_FOLDER, worktrees } from "../branches/branch.ts";
import { copyAsIs } from "../branches/copy.ts";
import { hasBranch, mainCheckout } from "../repo/repo.ts";
import { ask, type Caller, git, Refused, run, runCheck, same } from "../shell.ts";
import { rootOf, stackedOn } from "./needs.ts";
import { activePlans, below, isWritten, type Plan, type Pr, readPlan, specsOf, type Work, workOf } from "./plan.ts";
import { stateFolder } from "./request.ts";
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
  // One deleted by hand still holds its branch, as git has it.
  git(["worktree", "prune"], main);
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

/**
 * Where the branch of a PR goes off another's that it needs nothing of: the last commit that one opens with that has only
 * the plan's specs, so none of that PR's code comes along. What the two share once the specs have merged, or there are
 * none. Nothing where they aren't what it opens with, as on a session's own branch: its tip then, like any other's.
 */
function cutAt(plan: Plan, pr: Pr, main: string, base: string): string | undefined {
  if (!below(plan, pr) || stackedOn(plan, pr) || !plan.prs.some(({ work }) => work?.branch === base)) return undefined;
  const root = baseRef(main, rootOf(plan, pr), true);
  const has = (ref: string) => git(["rev-parse", "-q", "--verify", ref], main).code === 0;
  const other = [base, `origin/${base}`].find(has);
  const specs = specsOf(plan, workOf(plan, pr));
  const list = (args: string[]) =>
    ask(args, main)
      .split(/[\0\n]/)
      .filter(Boolean);
  if (!specs.length || (other && !list(["rev-list", `${root}..${other}`, "--", ...specs]).length)) return root;
  if (!other) return undefined;
  // One written for the plan and dropped again is on neither by now.
  const isSpec = (path: string) =>
    specs.includes(path) || (path.endsWith(".md") && ![root, other].some((ref) => has(`${ref}:${path}`)));
  let last: string | undefined;
  for (const commit of list(["rev-list", "--reverse", `${root}..${other}`])) {
    if (!list(["diff-tree", "--no-commit-id", "--name-only", "-r", "-z", commit]).every(isSpec)) break;
    last = commit;
  }
  return last;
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
  const { code, err } = git(
    ["worktree", "add", "-q", ...(from ? ["--no-track", "-b", branch, top, from] : [top, branch])],
    main,
  );
  if (code) {
    if (/already (exists|used|checked out)/.test(err) && worktrees(main).some((tree) => tree.branch === branch))
      return undefined;
    throw new Refused(`couldn't make a checkout for ${branch} at ${top}: ${err.trim()}`);
  }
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

/** Runs each command that sets a checkout up, once in each, and says why one failed. */
export function setUp(main: string, top: string, commands: string[]): void {
  // What ran is kept outside the repo, under when git made the checkout: one made again in its place starts afresh.
  const hash = createHash("sha256").update(realpathSync(top)).digest("hex").slice(0, 8);
  const file = join(stateFolder(main), `setup-${hash}`);
  const made = `made ${statSync(join(top, ".git")).mtimeMs}`;
  const [when, ...before] = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
  const ran = when === made ? before : [];
  for (const command of commands) {
    if (ran.includes(command)) continue;
    const { code, out } = runCheck(command, top);
    if (code)
      throw new Refused(
        `Not started: setting up ${top} failed. A wrong command → the right one, same command again: the checkout is kept, and what worked isn't run twice. Else stop, and tell the user.\n\n${command}\nexit ${code}\n${out}`,
      );
    ran.push(command);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${[made, ...ran].join("\n")}\n`);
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
