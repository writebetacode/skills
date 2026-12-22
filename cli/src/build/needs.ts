import { Refused } from "../shell.ts";
import { below, type Plan, type Pr, workOf } from "./plan.ts";

// Which of a plan's PRs can start, by what each needs: its `needs:` line, else the PR whose branch it goes on. One
// stacked on another has its code once that's reviewed. Any other it needs has to merge, into the base they share.

/** `isStacked`: its branch goes on that PR's, so it waits for its review and not its merge. */
export type Wait = { on: Pr; isStacked: boolean };
export type Waiting = { pr: Pr; waits: Wait[] };

const find = (plan: Plan, given: string) => plan.prs.find(({ id }) => id === given || id.startsWith(`${given}-`));

/** The PRs a PR needs itself, by its `needs:` line, else its base. */
export function needed(plan: Plan, pr: Pr): Pr[] {
  const on = below(plan, pr);
  const given = pr.work?.needs?.map((name) => find(plan, name)) ?? [on];
  return given.filter((each) => each !== undefined);
}

/** Each PR this one needs, and each that one needs in turn. */
export function under(plan: Plan, pr: Pr, seen = new Set<Pr>()): Set<Pr> {
  for (const each of needed(plan, pr)) {
    if (seen.has(each)) continue;
    seen.add(each);
    under(plan, each, seen);
  }
  return seen;
}

/** The PR a branch goes on and has the code of; one that needs nothing may go on another's only for the specs there. */
export function stackedOn(plan: Plan, pr: Pr): Pr | undefined {
  const on = below(plan, pr);
  return on && needed(plan, pr).includes(on) ? on : undefined;
}

function waitsOf(plan: Plan, pr: Pr): Wait[] {
  const on = stackedOn(plan, pr);
  // What the one below needs in turn was ready before that one was started, so it comes with it.
  const carried = on ? under(plan, on) : new Set();
  return needed(plan, pr).flatMap((each): Wait[] => {
    if (each === on) return /^(todo|building)$/.test(on.state) ? [{ on, isStacked: true }] : [];
    return carried.has(each) || each.state === "merged" ? [] : [{ on: each, isStacked: false }];
  });
}

const toDo = ({ prs }: Plan) => prs.filter(({ state }) => state === "todo");

/** Whether a PR isn't started and has all it needs. */
export const canStart = (plan: Plan, pr: Pr): boolean => pr.state === "todo" && !waitsOf(plan, pr).length;

/** The PRs not started that wait for another, with which. */
export const waiting = (plan: Plan): Waiting[] =>
  toDo(plan).flatMap((pr) => {
    const waits = waitsOf(plan, pr);
    return waits.length ? [{ pr, waits }] : [];
  });

/** Refuses a plan whose `needs:` lines can't be met: one naming no PR of it, or some that wait for each other. */
export function proveNeeds(plan: Plan): void {
  const fix = `\`plan\` skill on ${plan.folder}, to put that right, then stop.`;
  for (const { id, work } of toDo(plan)) {
    const lost = work?.needs?.filter((name) => !find(plan, name)) ?? [];
    if (lost.length)
      throw new Refused(
        `tasks/${id}.md needs ${lost.join(", ")}, and ${plan.name} has no such PR, only: ${plan.prs.map((pr) => pr.id).join(", ")}. ${fix}`,
      );
  }
  const left = waiting(plan);
  if (
    !left.length ||
    plan.prs.some((pr) => canStart(plan, pr)) ||
    plan.prs.some(({ state }) => /^(building|committed|open)$/.test(state))
  )
    return;
  const files = left.map(({ pr }) => `tasks/${pr.id}.md`).join(", ");
  throw new Refused(`${plan.name}: the PRs left wait for each other, by the \`needs:\` lines in ${files}. ${fix}`);
}

/** Refuses to approve a plan whose PRs aren't in the order to do them: one needing, or going on, a later one or none. */
export function proveOrder(plan: Plan): void {
  const ids = plan.prs.map(({ id }) => id).join(", ");
  const faults = toDo(plan).flatMap((pr) => {
    const isEarlier = (other: Pr) => plan.prs.indexOf(other) < plan.prs.indexOf(pr);
    const at = `- tasks/${pr.id}.md`;
    const needs = (pr.work?.needs ?? []).flatMap((name) => {
      const other = find(plan, name);
      if (!other) return `${at}, \`needs:\`: no PR ${name} in the plan, only: ${ids}`;
      return isEarlier(other) ? [] : `${at}, \`needs:\`: ${other === pr ? "itself" : `${other.id} comes after it`}`;
    });
    const on = below(plan, pr);
    if (!on || isEarlier(on)) return needs;
    return [...needs, `${at}, \`base:\`: ${pr.work?.base} is ${on.id}'s, which comes after it`];
  });
  if (faults.length)
    throw new Refused(
      `Nothing committed: ${plan.name} is still a draft. Its PRs are numbered in the order to do them, so each needs, and goes on, only earlier ones. Fix each line, or renumber the PRs (status.md, tasks/, tickets/), then the same command again:\n\n${faults.join("\n")}`,
    );
}

/** The first base below a PR that's none of its plan's branches. */
export function rootOf(plan: Plan, pr: Pr): string {
  let at = pr;
  for (const _ of plan.prs) at = below(plan, at) ?? at;
  return workOf(plan, at).base;
}
