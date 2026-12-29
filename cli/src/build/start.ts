import { readFileSync } from "node:fs";
import { join } from "node:path";
import { newBranch, reach, wayBack } from "../branches/branch.ts";
import { isPlanFolder } from "../branches/made.ts";
import {
  ask,
  branchesHere,
  branchHere,
  changes,
  checkoutTop,
  git,
  hasBranch,
  headOf,
  topOf,
  uncommitted,
} from "../git.ts";
import { PLAIN_DIFF } from "../patch.ts";
import { defaultBranch, mainCheckout } from "../repo/repo.ts";
import { type Caller, quote, Refused, runCheck, same, writeWhole } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { canStart, proveNeeds } from "./needs.ts";
import { stepOf } from "./next.ts";
import { findPlan, isPlan } from "./place.ts";
import { baseOf, isOld, type Plan, type Pr, prOf, readPlan, specsOf, type Work, workOf } from "./plan.ts";
import { checkLines, clearGone, requestOn, writeRequest } from "./request.ts";
import { bringUpToDate, freshen, holding, isFirst, needSpecs, refuseOld, takeSpecs } from "./specs.ts";
import * as steps from "./steps.ts";
import { setState } from "./tick.ts";
import { oursIn } from "./tools.ts";
import {
  copyIncluded,
  hooksMissing,
  isPlansBranch,
  lacking,
  refuseTaken,
  repoOf,
  setUp,
  takeCheckout,
} from "./worktree.ts";

type Start = { what: string; checks: string[]; setup: string[]; criteria: string[] };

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
  proveNeeds(plan);
  const ours = oursIn(caller, plan);
  const pr = ours.find(({ state }) => state === "building") ?? ours.find((each) => canStart(plan, each));
  if (!pr) {
    const none = plan.prs.some(({ state }) => /^(todo|building)$/.test(state)) ? "can start here yet" : "left to start";
    throw new Refused(`${plan.name}: no PR ${none}. Where it stands:\n\n${stepOf(caller, plan)}`);
  }
  return startPr(caller, plan, pr, checks, setup);
}

/**
 * Starts a PR in a checkout of its own, leaving the one it's called from as it is. One already begun gets its
 * checkout back when that's gone. What can't be set up, or fails a check, keeps the checkout, so a retry goes on from
 * there.
 */
function startPr(caller: Caller, plan: Plan, pr: Pr, checks: string[], given: string[]): string {
  const work = workOf(plan, pr);
  const isStarted = pr.state === "building";
  const main = repoOf(work);
  const from = checkoutTop(caller.cwd);
  refuseOld(plan, work);
  const base = baseOf(plan, pr);
  // Its branch was cut when it was planned, if it has specs.
  const isCut = holding(plan, work) === pr && specsOf(plan, work).length > 0;
  if (!isStarted && !isCut) refuseTaken(caller, plan, pr);
  if (!isStarted) freshen(caller, plan, pr, work);
  // Cut while the plan was written, or by a try that got no further. An older plan's holds its specs uncommitted then.
  const wasThere = hasBranch(work.branch, main) && !isOld(plan);
  const { top, undo } = takeCheckout(caller.cwd, plan, pr, base);
  if (!isStarted)
    try {
      if (isFirst(plan, work) || wasThere) bringUpToDate(plan, pr, top, base);
      takeSpecs(plan, pr, top);
      needSpecs(plan, work, top, base);
    } catch (error) {
      undo();
      throw error;
    }
  else takeSpecs(plan, pr, top);
  const setup = given.length ? given : setupOf(plan, work);
  fill(main, top, setup);
  if (isStarted) proveRuns(top, checks);
  else proveChecks({ main, top, checks, isSetUp: setup.length > 0 || same(main, top) });
  keepChecks(plan, pr, checks, setup);
  if (!isStarted) setState(plan, pr, "building");

  const step = stepOf(caller, readPlan(plan.folder));
  const skipped = hooksMissing(top);
  const notes = [
    from && !same(from, top) && leftAlone(from),
    skipped &&
      `Commit hooks won't run in ${top}: core.hooksPath names ${skipped}, which isn't there. An install fills it → the \`start\` again with that as a \`--setup\`; else say so in your reply.`,
  ].filter(Boolean);
  return [...notes, step].join("\n\n");
}

/** Puts what a PR's checkout needs in it, the main one aside: that's the user's, and set up already. */
function fill(main: string, top: string, setup: string[]): void {
  if (same(main, top)) return;
  copyIncluded(main, top);
  setUp(main, top, setup);
}

/** A PR's checkout, to open or land it from: the one it was built in, or one made again when that's gone. */
export function checkOut(caller: Caller, named: string, id: string): string {
  const plan = findPlan(caller, named);
  const pr = prOf(plan, id);
  const work = workOf(plan, pr);
  const { branch } = work;
  const main = repoOf(work);
  if (!hasBranch(branch, main) && reach(["fetch", "-q", "origin", `${headOf(branch)}:${headOf(branch)}`], main).code)
    throw new Refused(`no branch ${branch} here or on origin`);
  const { top } = takeCheckout(caller.cwd, plan, pr, baseOf(plan, pr));
  fill(main, top, setupOf(plan, work));
  return top;
}

function leftAlone(top: string): string {
  const branch = branchHere(top);
  const waiting = uncommitted(top);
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
  const top = topOf(cwd);
  clearGone(main);
  const already = requestOn(main, branch);
  // One that's been reviewed is over, so follow-up work on its branch takes its place.
  if (already && readPlan(already).prs.some(({ state }) => state === "building"))
    throw new Refused(`${branch} was started already: ${quote(caller.wbc)} next ${quote(already)}`);
  const on = branchHere(top);
  if (on !== branch && !same(top, main) && (isPlanFolder(main, top) || isPlansBranch(main, on)))
    throw new Refused(
      `${top} is a plan's own checkout, and a request with no plan would take it over. Same command from the main one: \`cd ${quote(main)}\` first.`,
    );
  const folder = onBranch(top, branch, already, (from) => {
    proveChecks({ main, top, checks, isSetUp: true });
    return writeRequest(main, { branch, base: from.replace(/^origin\//, ""), criteria, checks });
  });
  return stepOf(caller, readPlan(folder));
}

/**
 * Runs `work` on a new branch; anything it refuses puts the checkout back as it was, uncommitted work untouched. A
 * branch checked out already is meant as it is: follow-up work stays on its session's, and so does a start cut off.
 */
function onBranch<T>(top: string, branch: string, before: string | undefined, work: (from: string) => T): T {
  if (branchHere(top) === branch) return work(cutFrom(top, branch, before));
  if (hasBranch(branch, top)) {
    const go = `git switch ${quote(branch)}`;
    throw new Refused(`branch ${branch} already exists here. Meant for this work → \`${go}\`, same command again.`);
  }
  const back = wayBack(top);
  const from = newBranch(top, branch);
  try {
    return work(from);
  } catch (error) {
    const left = back() && git(["branch", "-q", "-D", branch], top).code === 0;
    if (!left && error instanceof Refused) error.message += `\n${branch} is still here: git wouldn't go back.`;
    throw error;
  }
}

/**
 * What a branch checked out already goes back into: the default one. With no origin, and a default branch of a name of its
 * own, that can be the branch itself: then what its request `before` went into, else the one git says it was made from,
 * else the branch it has the least over.
 */
function cutFrom(top: string, branch: string, before: string | undefined): string {
  const main = defaultBranch(top);
  if (main !== branch) return main;
  const [had] = before ? readPlan(before).prs.map(({ work }) => work?.base) : [];
  if (had && had !== branch && hasBranch(had, top)) return had;
  const [, made] =
    /^branch: Created from (?:refs\/heads\/)?(.+)$/m.exec(
      git(["reflog", "show", "--format=%gs", headOf(branch)], top).out,
    ) ?? [];
  if (made && made !== branch && hasBranch(made, top)) return made;
  const all = branchesHere(top);
  const over = (name: string) => Number(ask(["rev-list", "--count", `${headOf(name)}..${headOf(branch)}`], top));
  const [nearest] = all.filter((name) => name !== branch).sort((a, b) => over(a) - over(b));
  return nearest ?? branch;
}

/** Runs each check, refusing any that changes a file: what it changed at the PR's end would be in no commit. */
function tryChecks(top: string, checks: string[]): { check: string; code: number; out: string }[] {
  // git's own diff, as the user's tool can leave out what a formatter does.
  const changesNow = () => ask(["diff", ...PLAIN_DIFF, "--binary", "HEAD"], top);
  const before = changesNow();
  const waiting = uncommitted(top);
  const tried = checks.map((check) => ({ check, ...runCheck(check, top) }));
  if (changesNow() !== before) {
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
  const waiting = uncommitted(top);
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

function keepChecks(plan: Plan, pr: Pr, checks: string[], setup: string[]): void {
  const file = join(plan.folder, "tasks", `${pr.id}.md`);
  const [head = "", ...tasks] = readFileSync(file, "utf8").split(/^(?=## \d+\. )/m);
  const own = head.replaceAll(/^(?:check|setup): .*\n/gm, "");
  // An older plan has no `with:`.
  const last = /^with: /m.test(own) ? /^with: .*\n/m : /^base: .*\n/m;
  writeWhole(file, [own.replace(last, (line) => line + checkLines(checks, setup)), ...tasks].join(""));
}
