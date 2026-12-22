import { CLIS, runningIn } from "../ai/pick.ts";
import type { Caller } from "../shell.ts";
import { canStart } from "./needs.ts";
import type { Plan, Pr } from "./plan.ts";

// Which of a plan's PRs are for the AI tool wbc runs in. No tool is ever started from another: the user opens each.

/** The AI tool a PR is for, by its name, when it's for another than this one. */
export function othersOf(caller: Caller, { work }: Pr): string | undefined {
  if (!work?.cli || work.cli === runningIn(caller)?.command) return undefined;
  return CLIS.find(({ command }) => command === work.cli)?.title ?? work.cli;
}

export const oursIn = (caller: Caller, plan: Plan): Pr[] => plan.prs.filter((pr) => !othersOf(caller, pr));

export type Theirs = { pr: Pr; tool: string };

/**
 * The PRs other tools have still to build, once one of them is being built or can start. None while they all wait for a
 * merge: opening what's built comes first then, in whichever tool the user is.
 */
export function elsewhere(caller: Caller, plan: Plan): Theirs[] {
  const theirs = plan.prs.flatMap((pr): Theirs[] => {
    const tool = /^(todo|building)$/.test(pr.state) ? othersOf(caller, pr) : undefined;
    return tool ? [{ pr, tool }] : [];
  });
  return theirs.some(({ pr }) => pr.state === "building" || canStart(plan, pr)) ? theirs : [];
}
