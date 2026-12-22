import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { mainCheckout, originOf } from "../repo/repo.ts";
import { Asks, type Caller, changes, git, same } from "../shell.ts";
import { choices, findPlan } from "./place.ts";
import { baseOf, isOld, type Plan, type Pr, readPlan, specsOf, workOf } from "./plan.ts";
import * as steps from "./steps.ts";
import { checkoutWith, repoOf, startsFrom, topOf } from "./worktree.ts";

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

export function stepOf(caller: Caller, plan: Plan): string {
  if (!plan.approved) return steps.unapproved(plan, caller);
  const at = currentPr(plan);
  if (!at)
    return steps.finish(
      plan,
      caller,
      plan.prs.flatMap((pr) => (pr.state === "merged" ? [] : whereIs(caller, plan, pr))),
    );
  if (at.state === "building") return buildingStep(caller, plan, at);
  if (at.state === "todo") return steps.start(whereIs(caller, plan, at), "not started");
  const place = whereIs(caller, plan, at);
  const todo = plan.prs.find((pr) => pr.state === "todo");
  const next = todo && whereIs(caller, plan, todo);
  if (originOf(place.top)) return steps.stop(place, { next, mergeInto: undefined });
  // From the main checkout: the merge that comes first takes the plan's own away.
  return steps.stop(place, {
    next: next && { ...next, top: repoOf(next.work) },
    // The plan's own base: with no remote, nothing else says which branch is the default one.
    mergeInto: place.base,
  });
}

/** The PR a plan is at: the one being built, else the last reviewed and waiting for a go, else the first not started. */
const currentPr = (plan: Plan): Pr | undefined =>
  plan.prs.find((pr) => pr.state === "building") ??
  plan.prs.findLast((pr) => pr.state === "committed") ??
  plan.prs.find((pr) => pr.state === "todo");

function buildingStep(caller: Caller, plan: Plan, pr: Pr): string {
  const at = whereIs(caller, plan, pr);
  if (!at.out) return plan.request ? steps.switchTo(at) : steps.start(at, "its branch checked out nowhere");
  if (!at.work.kept) return steps.start(at, "its checks not kept yet");
  const task = at.work.tasks.find(({ left }) => left.length);
  if (!task) return steps.review(at, plan.prs.slice(plan.prs.indexOf(pr) + 1));
  return steps.task(at, task, leftover(at));
}

const leftover = ({ plan, work, top }: steps.Where): string[] => {
  // An older plan's own, waiting for its first commit, are no leftover work.
  const specs = isOld(plan) ? specsOf(plan, work) : [];
  return changes(top).flatMap(({ path }) => (specs.includes(path) ? [] : path));
};

function whereIs(caller: Caller, plan: Plan, pr: Pr): steps.Where {
  const work = workOf(plan, pr);
  const checkout = checkoutWith(work);
  const from = topOf(caller.cwd);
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
  const pr = currentPr(plan);
  const left = plan.prs.filter(({ state }) => state !== "merged");
  const main = mainCheckout(caller.cwd);
  const repo = (pr ?? left[0])?.work?.repo;
  const tasks = pr?.work?.tasks ?? [];
  const top = pr?.work && existsSync(pr.work.repo) ? checkoutWith(pr.work) : undefined;
  const files = top ? changes(top).map(({ path }) => join(top, path)) : [];
  const tip = pr?.work && top ? Number(git(["log", "-1", "--format=%ct", pr.work.branch], top).out) * 1000 : 0;
  const ours = readdirSync(plan.folder, { recursive: true, encoding: "utf8" }).map((path) => join(plan.folder, path));
  const times = [...ours, ...files].map((path) => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0);
  return {
    plan,
    pr,
    open: left.length,
    done: tasks.filter((task) => !task.left.length).length,
    tasks: tasks.length,
    uncommitted: files.length > 0,
    elsewhere: repo && !(main && same(repo, main)) ? basename(repo) : undefined,
    minutes: Math.max(0, Math.round((Date.now() - Math.max(...times, tip)) / 60_000)),
  };
}
