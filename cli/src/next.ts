import { existsSync } from "node:fs";
import { join } from "node:path";
import { findPlan } from "./place.ts";
import { baseOf, checkoutOf, type Plan, type Pr, specsOf, workOf } from "./plan.ts";
import { ask, type Caller, changes, git, script } from "./shell.ts";
import * as steps from "./steps.ts";

/** The one step that comes next, worked out from the plan's files, the branch and its uncommitted work. */
export function next(caller: Caller, named?: string): string {
  return stepOf(caller, findPlan(caller, named));
}

export function stepOf(caller: Caller, plan: Plan): string {
  if (!plan.approved) return steps.unapproved(plan, caller);
  const building = plan.prs.find((pr) => pr.state === "building");
  if (building) return buildingStep(caller, plan, building);
  const todo = plan.prs.find((pr) => pr.state === "todo");
  const waiting = plan.prs.findLast((pr) => pr.state === "committed");
  if (waiting) {
    const at = whereIs(caller, plan, waiting);
    const hasOrigin = git(["remote", "get-url", "origin"], at.top).code === 0;
    return steps.stop(at, {
      next: todo && whereIs(caller, plan, todo),
      mergeInto: hasOrigin ? undefined : script("default-branch.sh", [], at.top).out.trim(),
    });
  }
  if (todo) return steps.start(whereIs(caller, plan, todo), "not started");
  return steps.finish(plan, caller);
}

function buildingStep(caller: Caller, plan: Plan, pr: Pr): string {
  const at = whereIs(caller, plan, pr);
  if (ask(["branch", "--show-current"], at.top) !== at.work.branch) return steps.switchTo(at);
  if (!at.work.checks.length) return steps.start(at, "its checks not kept yet");
  const task = at.work.tasks.find(({ left }) => left.length);
  if (!task) return steps.review(at, plan.prs.slice(plan.prs.indexOf(pr) + 1));
  const specs = specsOf(plan, at.work);
  const leftover = changes(at.top).flatMap(({ path }) => (specs.includes(path) ? [] : path));
  return steps.task(at, task, leftover);
}

function whereIs(caller: Caller, plan: Plan, pr: Pr): steps.Where {
  const work = workOf(plan, pr);
  const { top, here } = checkoutOf(work, caller.cwd);
  const ticket = join(plan.folder, "tickets", `${pr.id}.md`);
  // A spec not shipped into the repo yet is read from the plan.
  const specs = specsOf(plan, work).map((path) => join(top, path));
  const read = [ticket, ...specs].filter((path) => existsSync(path));
  return { caller, plan, pr, work, top, here, base: baseOf(plan, pr), read };
}
