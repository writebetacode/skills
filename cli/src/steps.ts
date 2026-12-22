import { join } from "node:path";
import type { Plan, Pr, Task, Work } from "./plan.ts";
import { type Caller, PLUGIN, quote } from "./shell.ts";

// What each step tells the model: text an agent reads (skills/prompt-writer/SKILL.md). One step at a time, naming the
// files to read for it, its last line the command to run next, whole, so it works in any shell under any agent.

export type Where = {
  caller: Caller;
  plan: Plan;
  pr: Pr;
  work: Work;
  /** The checkout the PR is worked on in, and whether wbc was called from it. */
  top: string;
  here: boolean;
  base: string;
  read: string[];
};

const wbc = (caller: Caller, rest: string) => `${quote(caller.wbc)} ${rest}`;
/** A command run in the PR's checkout, wherever the shell is. */
const inside = (at: Where, command: string) => (at.here ? command : `cd ${quote(at.top)} && ${command}`);
const step = (...lines: (string | false | undefined)[]) => lines.filter((line) => typeof line === "string").join("\n");

function heading({ plan, pr, work, top, here }: Where, where: string): string {
  const count = `PR ${plan.prs.indexOf(pr) + 1} of ${plan.prs.length}`;
  const line = `${plan.name}, ${count}, ${where}, on ${work.branch}`;
  return here ? line : `${line}\nIn another repo: work in ${top}, not here.`;
}

export const unapproved = (plan: Plan, caller: Caller) =>
  step(
    `${plan.name}: its spec isn't approved, so there's nothing to build yet.`,
    "",
    `\`plan\` skill on ${plan.folder}, then stop. Once it's approved:`,
    "",
    wbc(caller, `next ${quote(plan.folder)}`),
  );

export const switchTo = (at: Where) =>
  step(
    heading(at, "not checked out"),
    "",
    "Switch to its branch; git refuses → stop, with what it said:",
    "",
    `${at.here ? "" : `cd ${quote(at.top)} && `}git switch ${quote(at.work.branch)} && ${wbc(at.caller, `next ${quote(at.plan.folder)}`)}`,
  );

export const start = (at: Where, why: string) =>
  step(
    heading(at, why),
    "",
    "Find the commands this repo runs its full test suite, its formatter and its linter with (README, CI, package files, hooks): one that changes files in the form that only checks. One it doesn't have → left out, and said in your reply; none of them → `--no-checks` instead. Then, a `--check` each:",
    "",
    inside(at, wbc(at.caller, `start ${quote(at.plan.folder)} --check '<command>'`)),
  );

export const task = (at: Where, { number, text }: Task, leftover: string[]) =>
  step(
    heading(at, `task ${number} of ${at.work.tasks.length}`),
    "",
    text,
    "",
    leftover.length > 0 && `Uncommitted already, so carry it on, don't redo it: ${some(leftover)}\n`,
    at.read.length > 0 && `Read whole, unless this session has: ${at.read.join(", ")}\n`,
    at.work.checks.length === 0 &&
      `No checks kept, since this repo had none. This task gives it one (a test suite, say) → once it passes, before the command below: \`${inside(at, wbc(at.caller, `start ${quote(at.plan.folder)} --check '<command>'`))}\`, a \`--check\` each, in the form that only checks.\n`,
    "This task only, nothing of a later one:",
    "",
    "1. Each unticked criterion: a test failing for the reason it names; run it, see it fail; then the least code that passes. Never weaken a test.",
    `2. Grep the repo for each name and behavior changed; fix each doc, spec, docstring and comment made untrue, but not history (changelogs, migrations)${at.plan.request ? "" : " or this plan's specs, which the code must match"}.`,
    "3. Run the command below, naming only this task's files: it runs the checks, commits, ticks the criteria and gives the next step. Never commit or tick by hand.",
    "",
    MESSAGE,
    "",
    inside(at, wbc(at.caller, DONE)),
  );

const DONE = `done '<type>: <Summary>' --why '<why>' --model '<your model>' --effort '<level>' -- '<file>'`;
const MESSAGE =
  "Type: feat, fix, docs…; a skill, agent or prompt `.md` is code, never docs. `!` only when it removes or renames something the last release tag has, a why saying what breaks. Subject ≤80 characters, its summary opening with a capital, no ticket (it's put in). Up to 5 `--why`, each ≤80: why, never what. No effort known → drop `--effort`.";

export const review = (at: Where, later: Pr[]) =>
  step(
    heading(at, "every task done, not reviewed"),
    "",
    `1. \`review\` skill, in this session, local, from ${at.base}, held to ${at.plan.request ? `the request, word for word, and its criteria in ${join(at.plan.folder, "tasks", `${at.pr.id}.md`)}` : [...at.read, join(at.plan.folder, "tasks", `${at.pr.id}.md`)].join(", ")}.${later.length ? ` Later work, not missing: ${later.map(({ id, work }) => work?.title ?? id).join("; ")}.` : ""}`,
    "2. Fix every finding, test first, but those marked `possibly withdraw:`, those you think wrong, and those only the user can settle (an approved spec or a criterion to change, a fact only they have): keep them for the stop's reply. No second review.",
    "3. Findings kept or not, run a command below, since it closes the review and gives the stop, where the user hears of them: fixes made → the first, naming only their files; none → the second.",
    "",
    MESSAGE,
    "",
    inside(at, wbc(at.caller, DONE)),
    inside(at, wbc(at.caller, "done --no-changes")),
  );

export function stop(
  at: Where,
  { next, mergeInto }: { next: Where | undefined; mergeInto: string | undefined },
): string {
  const { caller, plan } = at;
  const say = mergeInto ? `merge it into \`${mergeInto}\`` : plan.request ? "open the PR" : "carry on";
  const again = wbc(caller, `next ${quote(plan.folder)}`);
  const told = [
    heading(at, "reviewed"),
    "",
    "Stop here, for the user to look it over: push, open and merge nothing. Reply: each task, each criterion's test as `path:line`; files changed; the review's fixes; each finding left (`possibly withdraw:`, one you think wrong, or one for the user to settle), with why; a check this repo doesn't have.",
    `End with: "Look it over; say go to ${say}."`,
    "",
  ];
  if (next) {
    // The same repo has the same checks, found once already.
    const known = next.top === at.top ? at.work.checks : [];
    const checks = known.length ? known.map((check) => `--check ${quote(check)}`).join(" ") : "--check '<command>'";
    const which = known.length ? "" : ", its repo's test, format and lint commands found first, a `--check` each";
    return step(
      ...told,
      `On their go, the build skill's Go (${at.work.branch}, onto ${at.base}), then the next PR, ${next.pr.id}${which}:`,
      "",
      inside(next, wbc(caller, `start ${quote(plan.folder)} ${checks}`)),
    );
  }
  const leads = plan.request ? "" : `, then finishing the plan: ${join(PLUGIN, "skills/build/finish.md")}`;
  return step(
    ...told,
    `On their go, the build skill's Go (${at.work.branch}, onto ${at.base})${leads}. This step again:`,
    "",
    again,
  );
}

/** A PR reviewed before wbc kept its checks: nowhere else is it told what they are. */
export const noChecks = (plan: Plan, pr: Pr) =>
  `Nothing committed: this PR's checks were never kept. Find the commands this repo runs its full test suite, its formatter and its linter with, each in the form that only checks, and add each as a line of its own, \`check: <command>\`, right under \`with:\` in ${join(plan.folder, "tasks", `${pr.id}.md`)} (it has none → \`check: none\`). Then the same command again.`;

export const finish = (plan: Plan, caller: Caller) =>
  step(
    `${plan.name}: no PR left to build.`,
    "",
    `Read and follow ${join(PLUGIN, "skills/build/finish.md")}, for ${plan.folder}. Where it stands, any time:`,
    "",
    wbc(caller, `next ${quote(plan.folder)}`),
  );

const some = (paths: string[]) =>
  paths.length > 20 ? `${paths.slice(0, 20).join(", ")} and ${paths.length - 20} more` : paths.join(", ");
