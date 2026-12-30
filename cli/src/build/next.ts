import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { runningIn } from "../ai/pick.ts";
import { changes, checkoutTop, git, headOf, uncommitted } from "../git.ts";
import { mainCheckout, originOf } from "../repo/repo.ts";
import { Asks, type Caller, same } from "../shell.ts";
import { canStart, proveNeeds, rootOf, stackedOn, under, waiting } from "./needs.ts";
import { choices, findPlan } from "./place.ts";
import { baseOf, below, isOld, type Plan, type Pr, readPlan, specsOf, workOf } from "./plan.ts";
import { lacked } from "./spec-commits.ts";
import * as steps from "./steps.ts";
import { elsewhere, othersOf, oursIn } from "./tools.ts";
import { checkoutWith, isRebasing, repoOf, startsFrom } from "./worktree.ts";

/** The one step that comes next, worked out from the plan's files, the branch and its uncommitted work. */
export function next(caller: Caller, named?: string): string {
  if (named !== undefined) return stepOf(caller, findPlan(caller, named));
  const { ready, drafts } = choices(caller);
  const [only, another] = ready;
  const names = drafts.map((folder) => basename(folder));
  if (another)
    throw new Asks(
      steps.pick(
        ready.map((plan) => progress(caller, plan)),
        names,
      ),
    );
  if (only) return stepOf(caller, only);
  const [draft, twin] = drafts;
  if (draft && !twin) return stepOf(caller, readPlan(draft));
  throw new Asks(steps.onlyDrafts(drafts));
}

/** `follows`: a task's step is given to the session that just finished the one before, so without what they share. */
export function stepOf(caller: Caller, plan: Plan, follows = false): string {
  if (!plan.approved) return steps.unapproved(plan, caller);
  proveNeeds(plan);
  const at = currentPr(caller, plan);
  const theirs = elsewhere(caller, plan);
  if (!at && theirs.length) return steps.elsewhere(plan, caller, theirs, ourWaits(caller, plan));
  if (!at)
    return steps.finish(
      plan,
      caller,
      plan.prs.flatMap((pr) => (/^(merged|todo)$/.test(pr.state) ? [] : whereIs(caller, plan, pr))),
      waiting(plan),
    );
  if (at.state === "building") return buildingStep(caller, plan, at, follows);
  if (at.state === "todo") return steps.start(whereIs(caller, plan, at), "not started");
  const place = whereIs(caller, plan, at);
  const isLocal = !originOf(place.top);
  // With no remote a go merges this one, before anything after it starts.
  const then = isLocal
    ? { ...plan, prs: plan.prs.map((pr) => (pr === at ? { ...pr, state: "merged" as const } : pr)) }
    : plan;
  const todo = oursIn(caller, then).find((pr) => canStart(then, pr));
  const next = todo && whereIs(caller, plan, todo);
  const others = next ? [] : elsewhere(caller, then);
  const left = others.length ? ourWaits(caller, then) : waiting(then);
  if (!isLocal) return steps.stop(place, { next, others, left, mergeInto: undefined });
  return steps.stop(place, {
    // From the main checkout: the merge that comes first takes this PR's away.
    next: next && { ...next, top: repoOf(next.work) },
    others,
    left,
    mergeInto: mergesInto(plan, at),
  });
}

/** This tool's PRs that wait for another. */
const ourWaits = (caller: Caller, plan: Plan) => waiting(plan).filter(({ pr }) => !othersOf(caller, pr));

/**
 * The branch a PR merges into with no remote: the plan's own base, since nothing else says which branch is the default
 * one. Never that of a PR it needs nothing of, which may be in use.
 */
const mergesInto = (plan: Plan, pr: Pr): string =>
  below(plan, pr) && !stackedOn(plan, pr) ? rootOf(plan, pr) : baseOf(plan, pr);

/**
 * The PR a plan is at in this tool: the one being built, else the last reviewed and waiting for a go, else the first that
 * can start. With none of its own, another tool's that's reviewed, once no tool has one to build. None when each built
 * one is open or merged, or what's left is another tool's.
 */
function currentPr(caller: Caller, plan: Plan): Pr | undefined {
  const ours = oursIn(caller, plan);
  const reviewed = ({ state }: Pr) => state === "committed";
  return (
    ours.find(({ state }) => state === "building") ??
    ours.findLast(reviewed) ??
    ours.find((pr) => canStart(plan, pr)) ??
    (elsewhere(caller, plan).length ? undefined : plan.prs.findLast(reviewed))
  );
}

function buildingStep(caller: Caller, plan: Plan, pr: Pr, follows: boolean): string {
  const at = whereIs(caller, plan, pr);
  if (!at.out) return plan.request ? steps.switchTo(at) : steps.start(at, "its branch checked out nowhere");
  if (isRebasing(at.top)) return steps.rebasing(at);
  if (!at.work.kept) return steps.start(at, "its checks not kept yet");
  if (lacked(plan, pr, at.top).length) return steps.start(at, "specs agreed since to take in");
  const task = at.work.tasks.find(({ left }) => left.length);
  if (!task) {
    const has = under(plan, pr);
    return steps.review(
      at,
      plan.prs.filter((other) => other !== pr && !has.has(other)),
    );
  }
  return steps.task(at, task, leftover(at), follows);
}

const leftover = ({ plan, work, top }: steps.Where): string[] => {
  // An older plan's own, waiting for its first commit, are no leftover work.
  const specs = isOld(plan) ? specsOf(plan, work) : [];
  return changes(top).flatMap(({ path }) => (specs.includes(path) ? [] : path));
};

function whereIs(caller: Caller, plan: Plan, pr: Pr): steps.Where {
  const work = workOf(plan, pr);
  const checkout = checkoutWith(work);
  const from = checkoutTop(caller.cwd);
  // A request is built where its user is, so its branch is only ever switched to.
  const start = () =>
    plan.request && from && same(mainCheckout(from) ?? from, work.repo) ? from : startsFrom(caller.cwd, plan, work);
  const top = checkout ?? start();
  const ticket = join(plan.folder, "tickets", `${pr.id}.md`);
  const kept = join(plan.folder, "specs");
  // Kept out of the repo, when the user asked for that.
  const own = !plan.specs.length && existsSync(kept) ? readdirSync(kept).map((file) => join(kept, file)) : [];
  const specs = [...specsOf(plan, work).map((path) => join(top, path)), ...own];
  const read = [ticket, ...specs].filter((path) => existsSync(path));
  const here = from !== undefined && same(from, top);
  return { caller, plan, pr, work, top, here, out: checkout !== undefined, base: baseOf(plan, pr), read };
}

/** How far a plan has got, for the list the user picks from. */
function progress(caller: Caller, plan: Plan): steps.Progress {
  const pr = currentPr(caller, plan);
  const left = plan.prs.filter(({ state }) => state !== "merged");
  const main = mainCheckout(caller.cwd);
  const repo = (pr ?? left[0])?.work?.repo;
  const tasks = pr?.work?.tasks ?? [];
  const top = pr?.work && existsSync(pr.work.repo) ? checkoutWith(pr.work) : undefined;
  const files = top ? uncommitted(top).map((path) => join(top, path)) : [];
  const tip = pr?.work && top ? Number(git(["log", "-1", "--format=%ct", headOf(pr.work.branch)], top).out) * 1000 : 0;
  const ours = readdirSync(plan.folder, { recursive: true, encoding: "utf8" }).map((path) => join(plan.folder, path));
  const times = [...ours, ...files].map((path) => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0);
  return {
    plan,
    pr,
    open: left.length,
    waiting: pr ? 0 : waiting(plan).length,
    theirs: pr ? [] : elsewhere(caller, plan),
    tool: runningIn(caller)?.title,
    done: tasks.filter((task) => !task.left.length).length,
    tasks: tasks.length,
    uncommitted: files.length > 0,
    elsewhere: repo && !(main && same(repo, main)) ? basename(repo) : undefined,
    minutes: Math.max(0, Math.round((Date.now() - Math.max(...times, tip)) / 60_000)),
  };
}
