import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Caller } from "../shell.ts";
import { withSection } from "../vault/edit.ts";
import { change } from "../vault/note.ts";
import { needed, proveNeeds, under } from "./needs.ts";
import { findPlan } from "./place.ts";
import { baseOf, type Plan, type Pr, workOf } from "./plan.ts";

// A plan's PRs in the order to do them, which is how they're numbered: the branch each comes from, what it needs, and
// which it can be built beside. Worked out from the tasks files each time, so nothing else has to be kept true.

/** How a PR and a branch are written. */
type Written = { pr: (id: string) => string; branch: (name: string) => string };

function orderOf(plan: Plan, written: Written): string[] {
  const all = (prs: Pr[]) => prs.map(({ id }) => written.pr(id)).join(" and ");
  return plan.prs.map((pr, i) => {
    const needs = needed(plan, pr);
    const beside = plan.prs.filter(
      (other) => other !== pr && !under(plan, pr).has(other) && !under(plan, other).has(pr),
    );
    const said = [
      `${written.branch(workOf(plan, pr).branch)} from ${written.branch(baseOf(plan, pr))}`,
      needs.length ? `needs ${all(needs)}` : "needs nothing",
      ...(beside.length ? [`beside ${all(beside)}`] : []),
    ];
    return `${i + 1}. ${written.pr(pr.id)}: ${said.join(", ")}`;
  });
}

/** A plan's order as it stands now, each PR with the AI tool it's for and where it's got to. */
export function planOrder(caller: Caller, given: string): string {
  const plan = findPlan(caller, given);
  proveNeeds(plan);
  const lines = orderOf(plan, { pr: (id) => id, branch: (name) => name });
  return plan.prs
    .map(({ state, url, work }, i) => {
      const tool = work?.cli ? `, for ${work.cli}` : "";
      return `${lines[i]}${tool}: ${state}${url ? ` ${url}` : ""}`;
    })
    .join("\n");
}

/**
 * Puts a plan's order in its own note, in place of the one there. No tool or state: both change with nothing to write
 * the note again. `review` finds a plan by a branch's name in it.
 */
export function noteOrder(plan: Plan): void {
  const note = join(plan.folder, `${plan.name}.md`);
  if (!existsSync(note) || plan.prs.some(({ work }) => !work)) return;
  const lines = orderOf(plan, { pr: (id) => `[${id}](tickets/${id}.md)`, branch: (name) => `\`${name}\`` });
  change(note, (was) => withSection(was, "Branches", lines));
}
