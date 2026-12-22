import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isPlanFolder, newBranch, reach } from "./branch.ts";
import { lintFiles } from "./lint.ts";
import { stepOf } from "./next.ts";
import { findPlan, isPlan } from "./place.ts";
import { baseOf, type Plan, type Pr, readPlan, type State, type Work, workOf } from "./plan.ts";
import { defaultBranch, hasBranch, mainCheckout } from "./repo.ts";
import { checkLines, clearGone, requestOn, writeRequest } from "./request.ts";
import { ask, type Caller, changes, git, quote, Refused, runCheck, same, script, writeWhole } from "./shell.ts";
import * as steps from "./steps.ts";
import { UsageError } from "./usage.ts";
import {
  type Checkout,
  checkoutWith,
  copyIncluded,
  hooksMissing,
  isPlansBranch,
  lacking,
  repoOf,
  setUp,
  takeCheckout,
  topOf,
} from "./worktree.ts";

export type Start = { what: string; checks: string[]; setup: string[]; criteria: string[] };

const BRANCH = /^[a-z]+\/[\w.-]+(?:\/[\w.-]+)*$/;

/** Starts a plan's next PR, or a request with no plan, and gives its first step. */
export function start(caller: Caller, { what, checks, setup, criteria }: Start): string {
  if ([...checks, ...setup].some((command) => /[\r\n]/.test(command) || !command.trim()))
    throw new UsageError("a --check or a --setup is one line");
  if (!isPlan(caller, what) && BRANCH.test(what)) {
    if (!criteria.length)
      throw new UsageError("a request needs a --criterion for each thing that's true once it's done");
    if (setup.length) throw new UsageError("a request is built in the checkout you're in: no --setup");
    return startRequest(caller, what, criteria, checks);
  }
  const plan = findPlan(caller, what);
  if (criteria.length) throw new UsageError("a plan has its criteria already: no --criterion");
  if (!plan.approved) throw new Refused(steps.unapproved(plan, caller));
  const pr = plan.prs.find(({ state }) => state === "building") ?? plan.prs.find(({ state }) => state === "todo");
  if (!pr) throw new Refused(`${plan.name}: no PR left to start`);
  return startPr(caller, plan, pr, checks, setup);
}

/**
 * Starts a PR in a checkout that's the plan's own, leaving the one it's called from as it is. One already begun gets its
 * checkout back when that's gone. What can't be set up, or fails a check, keeps the checkout, so a retry goes on from
 * there.
 */
function startPr(caller: Caller, plan: Plan, pr: Pr, checks: string[], given: string[]): string {
  const work = workOf(plan, pr);
  const isStarted = pr.state === "building";
  const main = repoOf(work);
  const from = topOf(caller.cwd);
  if (!isStarted && hasBranch(work.branch, main) && !checkoutWith(work))
    throw new Refused(
      `branch ${work.branch} already exists here. Meant for this work → \`${steps.checkOut(caller, plan, pr)}\`, same command again.`,
    );
  const setup = given.length ? given : setupOf(plan, work);
  const { top, undo } = readied(caller, plan, pr, setup);
  if (isStarted) proveRuns(top, checks);
  else proveChecks({ main, top, checks, isSetUp: setup.length > 0 || same(main, top) });
  let lint = "";
  try {
    lint = isStarted ? "" : shipSpecs(plan, top);
  } catch (error) {
    undo();
    throw error;
  }
  keepChecks(plan, pr, checks, setup);
  if (!isStarted) setState(plan, pr, "building");

  const step = stepOf(caller, readPlan(plan.folder));
  const skipped = hooksMissing(top);
  const notes = [
    from && !same(from, top) && leftAlone(from),
    skipped &&
      `Commit hooks won't run in ${top}: core.hooksPath names ${skipped}, which isn't there. An install fills it → the \`start\` again with that as a \`--setup\`; else say so in your reply.`,
    // The specs went in as agreed, so what lint can't fix is the model's to, before the first commit takes them.
    lint && `Fix first, in the plan's specs, wording only:\n${lint}`,
  ].filter(Boolean);
  return [...notes, step].join("\n\n");
}

/** A PR's checkout with what it needs in it, the main one aside: that's the user's, and set up already. */
function readied(caller: Caller, plan: Plan, pr: Pr, setup: string[]): Checkout {
  const work = workOf(plan, pr);
  const main = repoOf(work);
  const checkout = takeCheckout(caller.cwd, plan, work, baseOf(plan, pr));
  if (!same(main, checkout.top)) {
    copyIncluded(main, checkout.top);
    setUp(main, checkout.top, setup);
  }
  return checkout;
}

/** A PR's checkout, to open or land it from: a plan's PRs share one, and it goes with the first of them merged. */
export function checkOut(caller: Caller, named: string, id: string): string {
  const plan = findPlan(caller, named);
  const pr = plan.prs.find((each) => each.id === id);
  if (!pr) throw new Refused(`no PR ${id} in ${plan.name}, only: ${plan.prs.map((each) => each.id).join(", ")}`);
  const work = workOf(plan, pr);
  const { branch } = work;
  const main = repoOf(work);
  if (!hasBranch(branch, main) && reach(["fetch", "-q", "origin", `${branch}:${branch}`], main).code)
    throw new Refused(`no branch ${branch} here or on origin`);
  return readied(caller, plan, pr, setupOf(plan, work)).top;
}

function leftAlone(top: string): string {
  const branch = ask(["branch", "--show-current"], top);
  const waiting = changes(top).map(({ path }) => path);
  const work = waiting.length ? `, its uncommitted work too: ${waiting.join(", ")}` : "";
  return `${top} stays as it was, on ${branch || "no branch"}${work}.`;
}

/** What sets a checkout up, as another PR of the plan in the same repo was given it. */
const setupOf = (plan: Plan, work: Work): string[] =>
  work.setup.length
    ? work.setup
    : (plan.prs.findLast((pr) => pr.work?.setup.length && same(pr.work.repo, work.repo))?.work?.setup ?? []);

function startRequest(caller: Caller, branch: string, criteria: string[], checks: string[]): string {
  const { cwd } = caller;
  const main = mainCheckout(cwd);
  if (!main) throw new Refused(`not in a repo: ${cwd}`);
  const top = ask(["rev-parse", "--show-toplevel"], cwd);
  clearGone(main);
  const already = requestOn(main, branch);
  // One that's been reviewed is over, so follow-up work on its branch takes its place.
  if (already && readPlan(already).prs.some(({ state }) => state === "building"))
    throw new Refused(`${branch} was started already: ${quote(caller.wbc)} next ${quote(already)}`);
  const on = ask(["branch", "--show-current"], top);
  if (on !== branch && !same(top, main) && (isPlanFolder(main, top) || isPlansBranch(main, on)))
    throw new Refused(
      `${top} is a plan's own checkout, and a request with no plan would take it over. Same command from the main one: \`cd ${quote(main)}\` first.`,
    );
  const folder = onBranch(top, branch, undefined, (from) => {
    proveChecks({ main, top, checks, isSetUp: true });
    return writeRequest(main, { branch, base: from.replace(/^origin\//, ""), criteria, checks });
  });
  return stepOf(caller, readPlan(folder));
}

/**
 * Runs `work` on a new branch; anything it refuses puts the checkout back as it was, uncommitted work untouched. A
 * branch checked out already is meant as it is: follow-up work stays on its session's, and so does a start cut off.
 */
function onBranch<T>(top: string, branch: string, base: string | undefined, work: (from: string) => T): T {
  const was = ask(["branch", "--show-current"], top);
  if (was === branch) return work(base ?? defaultBranch(top));
  if (hasBranch(branch, top)) {
    const go = `git switch ${quote(branch)}`;
    throw new Refused(`branch ${branch} already exists here. Meant for this work → \`${go}\`, same command again.`);
  }
  const back = was ? ["switch", "-q", was] : ["switch", "-q", "--detach", ask(["rev-parse", "HEAD"], top)];
  const from = newBranch(top, branch, base);
  try {
    return work(from);
  } catch (error) {
    const left = git(back, top).code === 0 && git(["branch", "-q", "-D", branch], top).code === 0;
    if (!left && error instanceof Refused) error.message += `\n${branch} is still here: git wouldn't go back.`;
    throw error;
  }
}

/** Runs each check, refusing any that changes a file: it would do so again before every commit. */
function tryChecks(top: string, checks: string[]): { check: string; code: number; out: string }[] {
  const before = ask(["diff", "HEAD"], top);
  const waiting = changes(top).map(({ path }) => path);
  const tried = checks.map((check) => ({ check, ...runCheck(check, top) }));
  if (ask(["diff", "HEAD"], top) !== before) {
    const now = changes(top).flatMap(({ path }) => (waiting.includes(path) ? [] : path));
    throw new Refused(
      `A check changed ${now.join(", ") || "files already changed"}: give the form that only checks, and look over what it changed, which is still there.`,
    );
  }
  return tried;
}

type Proving = { main: string; top: string; checks: string[]; isSetUp: boolean };

/** Each check has to pass before the work starts, or a later failure wouldn't tell whose it is. */
function proveChecks({ main, top, checks, isSetUp }: Proving): void {
  const waiting = changes(top).map(({ path }) => path);
  const failed = tryChecks(top, checks).filter(({ code }) => code);
  if (!failed.length) return;
  const missing = lacking(main, top);
  const why = [
    waiting.length
      ? `Uncommitted changes may be the cause: ${waiting.join(", ")}.`
      : "Nothing has changed yet, so this work isn't the cause.",
    !isSetUp &&
      `${top} is a fresh checkout and no \`--setup\` was given, so what the checks need may not be installed.`,
    missing.length > 0 &&
      `Ignored files ${main} has and it lacks: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? ` and ${missing.length - 10} more` : ""}. One the checks need → tell the user: a line in the repo's \`.worktreeinclude\` brings it over.`,
  ].filter(Boolean);
  const said = failed.map(({ check, code, out }) => `${check}\nexit ${code}\n${out}`).join("\n\n");
  throw new Refused(
    `Not started: a check fails already. ${why.join(" ")}\nA wrong command → the right one. A placeholder, for tests nobody has written yet → leave it out (none left → \`--no-checks\`) and say so in your reply. Else stop, and tell the user; never leave it out quietly.\n\n${said}`,
  );
}

/** A PR begun already may hold leftover work that fails a check, so only that each command exists is judged. */
function proveRuns(top: string, checks: string[]): void {
  for (const { check, code, out } of tryChecks(top, checks)) {
    if (code === 126 || code === 127) throw new Refused(`${check}\ncan't run: ${out}`);
  }
}

/** Puts the plan's specs in the repo, linted, and its own copies level with them. What lint can't fix is returned. */
function shipSpecs(plan: Plan, top: string): string {
  const sync = script("sync-specs.sh", [plan.folder], top);
  if (sync.code === 3) {
    throw new Refused(`Not started: ${sync.err.trim()}\n\`plan\` skill on ${plan.folder}, to revise it, then stop.`);
  }
  if (sync.code) throw new Refused(sync.err.trim());
  const files = sync.out.split("\n").filter(Boolean);
  if (!files.length) return "";
  const left = lintFiles(top, files);
  script("sync-specs.sh", ["--back", plan.folder], top);
  return left.join("\n");
}

function keepChecks(plan: Plan, pr: Pr, checks: string[], setup: string[]): void {
  const file = join(plan.folder, "tasks", `${pr.id}.md`);
  const text = readFileSync(file, "utf8").replaceAll(/^(?:check|setup): .*\n/gm, "");
  writeWhole(
    file,
    text.replace(/^with: .*\n/m, (line) => line + checkLines(checks, setup)),
  );
}

export function setState(plan: Plan, pr: Pr, state: State): void {
  const file = join(plan.folder, "status.md");
  const lines = readFileSync(file, "utf8").split("\n");
  const mine = (line: string) => line.startsWith(`- ${pr.id}: `) || line.startsWith(`- ${pr.id} (`);
  writeWhole(file, lines.map((line) => (mine(line) ? line.replace(/: \w+$/, `: ${state}`) : line)).join("\n"));
}
