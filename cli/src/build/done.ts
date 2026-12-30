import { accessSync, constants, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { isPlanFolder } from "../branches/made.ts";
import { ask, askEach, branchHere, type Change, changes, topOf, uncommitted } from "../git.ts";
import { mainCheckout } from "../repo/repo.ts";
import { type Caller, codeOf, filePlace, quote, Refused, runCheck, same, tempFolder, wordsOf } from "../shell.ts";
import { commit } from "./commit.ts";
import { format, type Message } from "./message.ts";
import { stepOf } from "./next.ts";
import { findPlan, placeHere } from "./place.ts";
import { isOld, type Pr, readPlan, specsOf, type Task, workOf } from "./plan.ts";
import { lacked } from "./spec-commits.ts";
import { markGone } from "./specs.ts";
import * as steps from "./steps.ts";
import { recordsOf, setState, tick } from "./tick.ts";
import { othersOf } from "./tools.ts";

/** `plan` and `task`: those the step was printed for. `tests`: a task's own, empty when it said it has none. */
export type Done = { plan: string | undefined; task: number | undefined } & (
  | { changes: false }
  | ({ changes: true; files: string[]; tests: string[] | undefined } & Message)
);

/**
 * Finishes the step under way: proves it, commits it, records it, and gives the next one. A task is proved by its own
 * tests alone; the repo's checks, which take longer, run once every task is done, when the review closes.
 */
export function done(caller: Caller, request: Done): string {
  const { cwd } = caller;
  const branch = branchHere(cwd);
  const plan = request.plan === undefined ? placeHere(caller) : findPlan(caller, request.plan);
  const main = mainCheckout(cwd);
  const pr = plan?.prs.find(
    ({ work, state }) =>
      work?.branch === branch && main && same(work.repo, main) && /^(building|committed)$/.test(state),
  );
  const nothing = "Nothing committed or ticked:";
  if (!plan || !pr) {
    if (!plan || request.plan === undefined)
      throw new Refused(`nothing is being built on ${branch || "this commit, with no branch checked out"}`);
    throw new Refused(
      `${nothing} ${plan.name} isn't being built in ${cwd}, on ${branch || "no branch"}. Where it stands:\n\n${stepOf(caller, plan)}`,
    );
  }
  if (!plan.approved) throw new Refused(steps.unapproved(plan, caller));
  const other = othersOf(caller, pr);
  if (other)
    throw new Refused(
      `${nothing} ${pr.id} is ${other}'s to build. Where ${plan.name} stands:\n\n${stepOf(caller, plan)}`,
    );
  const work = workOf(plan, pr);
  if (!work.kept) throw new Refused(pr.state === "building" ? stepOf(caller, plan) : steps.noChecks(plan, pr));
  const task = underWay(pr);
  const after = () => stepOf(caller, readPlan(plan.folder));
  const isOver = (what: string) =>
    new Refused(
      `${nothing} ${what} isn't the one to finish, here or in another session it's done already. Where ${plan.name} stands:\n\n${after()}`,
    );
  if (request.task !== undefined && request.task !== task?.number) throw isOver(`task ${request.task}`);

  const top = topOf(cwd);
  if (!task && pr.state === "building" && lacked(plan, pr, top).length)
    throw new Refused(`${nothing} it's reviewed once it has every spec agreed since.\n\n${after()}`);
  // The proof takes a while, and another session may have finished the same step meanwhile.
  const isStill = () => {
    const now = readPlan(plan.folder).prs.find(({ id }) => id === pr.id);
    if (now?.state !== pr.state || underWay(now)?.number !== task?.number)
      throw isOver(task ? `task ${task.number}` : "the review");
  };
  if (!request.changes) {
    if (task) throw new Refused(`task ${task.number} (${task.title}) isn't done, so it can't be passed over`);
    if (pr.state === "committed") return after();
    const waiting = uncommitted(top);
    const said = waiting.length ? `Still uncommitted: ${waiting.join(", ")}\n\n` : "";
    // The checks would judge it with the rest, and pass on work that's in no commit.
    if (said && main && isPlanFolder(main, top))
      throw new Refused(
        `${nothing} ${waiting.join(", ")} uncommitted in the plan's own checkout. The review's fixes → \`done\` naming them, not \`--no-changes\`; a leftover of your own runs → delete it; anything else → stop and tell the user.`,
      );
    proveChecks(caller, work.checks, top);
    isStill();
    setState(plan, pr, "committed");
    return `${said}${after()}`;
  }
  const { tests } = request;
  if (task && !tests)
    throw new Refused(
      `${nothing} a task is proved by its own tests: \`--test '<command>'\`, the narrowest that runs them, one each, or \`--no-test\` when it has nothing new to test. The repo's checks run once, after the review.`,
    );
  if (!task && tests)
    throw new Refused(
      `${nothing} past the last task every check runs, so the same command, with no --test or --no-test.`,
    );

  const { subject, text } = format(request, top);
  // An older plan's specs were put in the repo by its start, for its first commit to take in.
  const specs = isOld(plan) ? specsOf(plan, work) : [];
  // In already, by a run of this same command that couldn't record it after. One naming no task could be the last task's.
  const isIn = (!task || request.task !== undefined) && isLast(request.files, subject, cwd, top);
  const files = isIn ? [] : named(request.files, cwd, top, specs);
  for (const file of recordsOf(plan, pr)) writable(file);
  if (tests) proveAll("test", tests, top, "Fix the code, never a test's meaning, then run the same command again.");
  else proveChecks(caller, work.checks, top);
  isStill();
  const refused = isIn ? undefined : commit(files, text, top);
  if (refused)
    throw new Refused(
      `Nothing committed or ticked: git or a commit hook refused, any files it rewrote taken in and tried again already. A fault in this task's code → fix it, same command again. Anything else (a freeze, a key, a setup) → stop and tell the user. Never \`--no-verify\`.\n\n${refused}`,
    );
  try {
    // The step is over once it's ticked or its state is set, so that goes last.
    markGone(plan, work, top);
    if (task) tick(plan, pr, task);
    else setState(plan, pr, "committed");
  } catch (error) {
    if (!(error instanceof Refused) && codeOf(error) === undefined) throw error;
    const naming = task && request.task === undefined ? `, with \`--task ${task.number}\`,` : "";
    throw new Refused(
      `Committed ${ask(["rev-parse", "--short", "HEAD"], top)}: ${subject}, and not recorded in the plan yet: ${wordsOf(error)}. The same command again${naming} records it, and commits nothing twice.`,
    );
  }

  const left = uncommitted(top);
  const said = [`Committed ${ask(["rev-parse", "--short", "HEAD"], top)}: ${subject}`];
  if (left.length) said.push(`Still uncommitted: ${left.join(", ")}`);
  return `${said.join("\n")}\n\n${stepOf(caller, readPlan(plan.folder), true)}`;
}

/** The task a PR is at, or nothing once each is done. */
const underWay = ({ state, work }: Pr): Task | undefined =>
  state === "building" ? work?.tasks.find(({ left }) => left.length) : undefined;

/** Whether the last commit is this one: its subject, and the files named among its own, none of them changed since. */
function isLast(files: string[], subject: string, cwd: string, top: string): boolean {
  const paths = files.map((file) => fromTop(resolve(cwd, file), top));
  if (ask(["log", "-1", "--format=%s"], top) !== subject) return false;
  const own = askEach(
    ["diff-tree", "-r", "-z", "--root", "--no-commit-id", "--name-only", "--no-renames", "HEAD"],
    top,
  );
  const now = changes(top);
  return paths.length > 0 && paths.every((path) => own.includes(path) && !now.some((change) => change.path === path));
}

/** The changes to commit: the files named, and an older plan's specs not committed yet. */
function named(files: string[], cwd: string, top: string, specs: string[]): Change[] {
  const all = changes(top);
  const paths = files.map((file) => fromTop(resolve(cwd, file), top));
  const wrong = paths.flatMap((path, i) => (all.some((change) => change.path === path) ? [] : [files[i]]));
  if (wrong.length) {
    const have = all.map(({ path }) => path).join(", ") || "none";
    throw new Refused(`${wrong.join(", ")}: no change there to commit. Name files, not folders. Changed: ${have}`);
  }
  const wanted = all.filter(({ path }) => paths.includes(path) || specs.includes(path));
  const others = all.filter((change) => change.staged && !wanted.includes(change));
  if (others.length) {
    const list = others.map(({ path }) => path).join(", ");
    throw new Refused(
      `${list}: staged already, and not named. This task's → name it too; else \`git restore --staged\` it.`,
    );
  }
  return wanted;
}

function fromTop(path: string, top: string): string {
  const direct = relative(top, path);
  return direct.startsWith("..") ? relative(top, filePlace(path)) : direct;
}

/** The repo's checks, over the whole PR: the first run of them since it was started. */
function proveChecks({ wbc }: Caller, checks: string[], top: string): void {
  const copy = `${quote(wbc)} copy add`;
  proveAll(
    "check",
    checks,
    top,
    `Fix the code, never the check or a test's meaning, then \`done\` naming the files fixed too, never \`--no-changes\`. Each task has a commit, so when the cause isn't plain → the same check on earlier ones, in a copy: \`${copy}\`, then \`git switch --detach <commit>\` there.`,
  );
}

/** Runs every one, so one try shows all that fail. */
function proveAll(what: string, checks: string[], top: string, then: string): void {
  const failed: string[] = [];
  let logs = "";
  checks.forEach((check, i) => {
    const { code, out, whole } = runCheck(check, top);
    if (!code) return;
    logs ||= tempFolder("wbc-checks-");
    const log = join(logs, `${i + 1}.log`);
    writeFileSync(log, whole);
    failed.push(`${check}\nexit ${code}, all of it in ${log}\n${out}`);
  });
  if (!failed.length) return;
  throw new Refused(
    `Nothing committed or ticked: ${failed.length} of ${checks.length} ${what}s failed. ${then}\n\n${failed.join("\n\n")}`,
  );
}

/** Asked before the commit, since one that can't be recorded would be done twice. */
function writable(file: string): void {
  try {
    accessSync(file, constants.W_OK);
  } catch {
    throw new Refused(`Nothing committed: can't write to ${file}, where this step is recorded`);
  }
}
