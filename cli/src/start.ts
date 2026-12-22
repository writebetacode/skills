import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stepOf } from "./next.ts";
import { findPlan, isPlan } from "./place.ts";
import { baseOf, checkoutOf, type Plan, type Pr, readPlan, type State, workOf } from "./plan.ts";
import { defaultBranch, mainCheckout } from "./repo.ts";
import { checkLines, clearGone, requestOn, writeRequest } from "./request.ts";
import { ask, type Caller, changes, git, quote, Refused, runCheck, script } from "./shell.ts";
import * as steps from "./steps.ts";
import { UsageError } from "./usage.ts";

export type Start = { what: string; checks: string[]; criteria: string[] };

const BRANCH = /^[a-z]+\/[\w.-]+(?:\/[\w.-]+)*$/;

/** Starts a plan's next PR, or a request with no plan, and gives its first step. */
export function start(caller: Caller, { what, checks, criteria }: Start): string {
  if (checks.some((check) => /[\r\n]/.test(check) || !check.trim())) throw new UsageError("a --check is one line");
  if (!isPlan(caller, what) && BRANCH.test(what)) {
    if (!criteria.length)
      throw new UsageError("a request needs a --criterion for each thing that's true once it's done");
    return startRequest(caller, what, criteria, checks);
  }
  const plan = findPlan(caller, what);
  if (criteria.length) throw new UsageError("a plan has its criteria already: no --criterion");
  if (!plan.approved) throw new Refused(steps.unapproved(plan, caller));
  const building = plan.prs.find((pr) => pr.state === "building");
  if (building) return keepChecks(caller, plan, building, checks);
  const todo = plan.prs.find((pr) => pr.state === "todo");
  if (!todo) throw new Refused(`${plan.name}: no PR left to start`);
  return startPr(caller, plan, todo, checks);
}

function startPr(caller: Caller, plan: Plan, pr: Pr, checks: string[]): string {
  const work = workOf(plan, pr);
  const { top } = checkoutOf(work, caller.cwd);
  const lint = onBranch(top, work.branch, baseOf(plan, pr), () => {
    proveChecks(top, checks);
    return shipSpecs(plan, top);
  });
  setChecks(plan, pr, checks);
  setState(plan, pr, "building");
  const step = stepOf(caller, readPlan(plan.folder));
  // The specs went in as agreed, so what lint can't fix is the model's to, before the first commit takes them.
  return lint ? `Fix first, in the plan's specs, wording only:\n${lint}\n\n${step}` : step;
}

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
  const folder = onBranch(top, branch, undefined, (from) => {
    proveChecks(top, checks);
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
  if (git(["show-ref", "--verify", "--quiet", `refs/heads/${branch}`], top).code === 0) {
    const go = `git switch ${quote(branch)}`;
    throw new Refused(`branch ${branch} already exists here. Meant for this work → \`${go}\`, same command again.`);
  }
  const back = was ? ["switch", "-q", was] : ["switch", "-q", "--detach", ask(["rev-parse", "HEAD"], top)];
  const made = script("new-branch.sh", base ? [branch, base] : [branch], top);
  if (made.code) throw new Refused(made.err.trim());
  try {
    return work(made.out.trim().split(" from ").at(-1) ?? "");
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

/** Each check has to pass before the work starts, or a later failure wouldn't tell whose it is. */
function proveChecks(top: string, checks: string[]): void {
  const waiting = changes(top).map(({ path }) => path);
  const failed = tryChecks(top, checks).filter(({ code }) => code);
  if (!failed.length) return;
  const why = waiting.length
    ? `Uncommitted changes may be the cause: ${waiting.join(", ")}.`
    : "Nothing has changed yet, so this work isn't the cause.";
  const said = failed.map(({ check, code, out }) => `${check}\nexit ${code}\n${out}`).join("\n\n");
  throw new Refused(
    `Not started: a check fails already. ${why}\nA wrong command → the right one. A placeholder, for tests nobody has written yet → leave it out (none left → \`--no-checks\`) and say so in your reply. Else stop, and tell the user; never leave it out quietly.\n\n${said}`,
  );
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
  const lint = script("lint-md.sh", files, top);
  script("sync-specs.sh", ["--back", plan.folder], top);
  return lint.code ? lint.err.trim() : "";
}

/** A PR begun already may hold leftover work that fails a check, so only that each command exists is judged. */
function keepChecks(caller: Caller, plan: Plan, pr: Pr, checks: string[]): string {
  const work = workOf(plan, pr);
  const { top } = checkoutOf(work, caller.cwd);
  if (ask(["branch", "--show-current"], top) !== work.branch) throw new Refused(stepOf(caller, plan));
  for (const { check, code, out } of tryChecks(top, checks)) {
    if (code === 126 || code === 127) throw new Refused(`${check}\ncan't run: ${out}`);
  }
  setChecks(plan, pr, checks);
  return stepOf(caller, readPlan(plan.folder));
}

function setChecks(plan: Plan, pr: Pr, checks: string[]): void {
  const file = join(plan.folder, "tasks", `${pr.id}.md`);
  const text = readFileSync(file, "utf8").replaceAll(/^check: .*\n/gm, "");
  writeFileSync(
    file,
    text.replace(/^with: .*\n/m, (line) => line + checkLines(checks)),
  );
}

export function setState(plan: Plan, pr: Pr, state: State): void {
  const file = join(plan.folder, "status.md");
  const lines = readFileSync(file, "utf8").split("\n");
  const mine = (line: string) => line.startsWith(`- ${pr.id}: `) || line.startsWith(`- ${pr.id} (`);
  writeFileSync(file, lines.map((line) => (mine(line) ? line.replace(/: \w+$/, `: ${state}`) : line)).join("\n"));
}
