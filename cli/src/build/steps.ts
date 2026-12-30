import { join } from "node:path";
import { runningIn } from "../ai/pick.ts";
import { type Caller, counted, PLUGIN, quote, same } from "../shell.ts";
import { REPORT } from "../usage.ts";
import type { Waiting } from "./needs.ts";
import type { Plan, Pr, Task, Work } from "./plan.ts";
import type { Theirs } from "./tools.ts";

// What each step tells the model: text an agent reads (skills/prompt-writer/SKILL.md). One step at a time, naming the
// files to read for it, its last line the command to run next, whole, so it works in any shell under any agent.

export type Where = {
  caller: Caller;
  plan: Plan;
  pr: Pr;
  work: Work;
  /** The checkout the PR is worked on in, or its start is run from, and whether wbc was called from it. */
  top: string;
  here: boolean;
  /** Whether the PR's branch is checked out there. */
  out: boolean;
  base: string;
  read: string[];
};

const wbc = (caller: Caller, rest: string) => `${quote(caller.wbc)} ${rest}`;
/**
 * A command run in the PR's checkout, wherever the shell is: always, since a subagent's shell starts afresh, and the
 * plan it names would otherwise be built in whichever checkout that is.
 */
const inside = ({ top }: { top: string }, command: string) => `cd ${quote(top)} && ${command}`;
/** The options that name a PR's checks, and what sets its checkout up. */
const options = ({ checks, setup }: Work) =>
  [
    ...setup.map((command) => `--setup ${quote(command)}`),
    ...(checks.length ? checks.map((check) => `--check ${quote(check)}`) : ["--no-checks"]),
  ].join(" ");
const step = (...lines: (string | false | undefined)[]) => lines.filter((line) => typeof line === "string").join("\n");

function heading({ plan, pr, work, top, here, out }: Where, where: string): string {
  const count = `PR ${plan.prs.indexOf(pr) + 1} of ${plan.prs.length}`;
  const line = `${plan.name}, ${count}, ${where}, on ${work.branch}`;
  return here || !out ? line : `${line}\nWork in ${top}, not here.`;
}

export const unapproved = (plan: Plan, caller: Caller) =>
  step(
    `${plan.name}: its spec isn't approved, so there's nothing to build yet.`,
    "",
    `\`plan\` skill on ${plan.folder}, then stop. Once it's approved:`,
    "",
    inside({ top: caller.cwd }, wbc(caller, `next ${quote(plan.folder)}`)),
  );

export const switchTo = (at: Where) =>
  step(
    heading(at, "not checked out"),
    "",
    "Switch to its branch; git refuses → stop, with what it said:",
    "",
    inside(at, `git switch ${quote(at.work.branch)} && ${wbc(at.caller, `next ${quote(at.plan.folder)}`)}`),
  );

export const rebasing = (at: Where) =>
  step(
    heading(at, "halfway through a rebase"),
    "",
    "Nothing can be finished there until it's over: `git status` there says where it stands. Settle each conflict with both sides' intent kept, then `git rebase --continue`; a side you can't be sure of → stop, and tell the user. Once it's over:",
    "",
    inside(at, wbc(at.caller, `next ${quote(at.plan.folder)}`)),
  );

const FIND =
  "Find the commands this repo runs its full test suite, its formatter and its linter with (README, CI, package files, hooks): one that changes files in the form that only checks. One it doesn't have → left out, and said in your reply; none of them → `--no-checks` instead.";
const SETUP =
  "The PR gets a checkout of its own, so also the command that installs what they need in a fresh one (`npm ci`, `uv sync`; CI shows it) → `--setup`; nothing to install → none.";

/** What gives a PR its checkout back, or one in the first place. */
export const checkOut = (caller: Caller, plan: Plan, pr: Pr) =>
  wbc(caller, `branch checkout ${quote(plan.folder)} ${quote(pr.id)}`);

export const start = (at: Where, why: string) =>
  step(
    heading(at, why),
    "",
    at.work.kept
      ? "Its checks are kept, so this gets its checkout ready and goes on:"
      : `${FIND} ${at.plan.request ? "" : `${SETUP} `}Then, a \`--check\` each:`,
    "",
    inside(
      at,
      wbc(
        at.caller,
        `start ${quote(at.plan.folder)} ${at.work.kept ? options(at.work) : `${at.plan.request ? "" : "--setup '<command>' "}--check '<command>'`}`,
      ),
    ),
  );

export type Progress = {
  plan: Plan;
  /** The PR it's at, or nothing once each is open or merged. */
  pr: Pr | undefined;
  /** How many PRs aren't merged yet. */
  open: number;
  /** How many wait for another to merge, once nothing else is left to do. */
  waiting: number;
  /** What other tools have to build, once there's nothing here to do, and the tool this is. */
  theirs: Theirs[];
  tool: string | undefined;
  done: number;
  tasks: number;
  uncommitted: boolean;
  elsewhere: string | undefined;
  /** Since it was last touched. */
  minutes: number;
};

const STATES = {
  todo: "not started",
  building: "being built",
  committed: "reviewed, waiting for a go",
  open: "open",
  merged: "merged",
} as const;

/** What each PR not started waits for, a line each. */
const waitLines = (left: Waiting[]) =>
  left.map(({ pr, waits }) => {
    const each = waits.map(
      ({ on, isStacked }) => `${on.id} to ${isStacked ? "be reviewed" : "merge"} (${STATES[on.state]})`,
    );
    return `- ${pr.id} waits for ${new Intl.ListFormat("en-GB").format(each)}`;
  });

/** The names of the tools some PRs are for, each once. */
const toolsOf = (theirs: Theirs[]) => new Intl.ListFormat("en-GB").format([...new Set(theirs.map(({ tool }) => tool))]);

/** Each PR another tool has to build, whose it is, what here waits for them, and what to tell the user. */
function forOthers(plan: Plan, caller: Caller, theirs: Theirs[], left: Waiting[]): string[] {
  const here = runningIn(caller);
  const change = here ? `changed to \`cli: ${here.command}\`` : "take its `cli:` line out";
  const line = here ? `its \`cli:\` line ${change}` : change;
  return [
    ...theirs.map(({ pr, tool }) => `- ${pr.id}: ${tool}'s, ${STATES[pr.state]}, in ${pr.work?.repo}`),
    ...waitLines(left),
    "",
    `In your reply, ask the user to open ${toolsOf(theirs)} in that repo and have it build ${plan.name}. Never start it yourself, or build its PR. One they'd rather have built here → ${line}, in ${join(plan.folder, "tasks")}/<its id>.md, with Edit; then the command below.`,
  ];
}

export const elsewhere = (plan: Plan, caller: Caller, theirs: Theirs[], left: Waiting[]) => {
  const tool = runningIn(caller)?.title;
  const said = tool
    ? `nothing for ${tool} to build now.`
    : "no AI tool wbc knows was detected here, so nothing to build: each PR left is for one.";
  return step(
    `${plan.name}: ${said}`,
    "",
    ...forOthers(plan, caller, theirs, left),
    "",
    "Then stop. Where it stands, any time:",
    "",
    inside({ top: caller.cwd }, wbc(caller, `next ${quote(plan.folder)}`)),
  );
};

/** Under this many minutes, a plan may be another session's work under way: nothing says so under every agent. */
const RECENT = 30;

function ago(minutes: number): string {
  if (!minutes) return "just now";
  const [count, unit] =
    minutes < 60
      ? [minutes, "minute"]
      : minutes < 48 * 60
        ? [Math.round(minutes / 60), "hour"]
        : [Math.round(minutes / 1440), "day"];
  return `${counted(count, unit)} ago`;
}

function summary({
  plan,
  pr,
  open,
  waiting,
  theirs,
  tool,
  done,
  tasks,
  uncommitted,
  elsewhere,
  minutes,
}: Progress): string {
  const state = pr && STATES[pr.state];
  const parts = [
    elsewhere && `in ${elsewhere}`,
    pr
      ? `PR ${plan.prs.indexOf(pr) + 1} of ${plan.prs.length}`
      : theirs.length
        ? `nothing for ${tool ?? "this tool"} to build now, ${counted(theirs.length, "PR")} left for ${toolsOf(theirs)}`
        : waiting
          ? `${plan.prs.length - waiting} of ${plan.prs.length} PRs built, the rest waiting for a merge`
          : open
            ? `every PR built, ${open} not merged`
            : "every PR merged, to be closed",
    state,
    pr && `${done} of ${tasks} tasks done`,
    uncommitted && "uncommitted work",
    `touched ${ago(minutes)}${minutes < RECENT ? ", maybe by another session" : ""}`,
  ];
  return `- ${plan.name}${plan.request ? " (a request, no plan)" : ""}: ${parts.filter(Boolean).join(", ")}`;
}

/** Several plans could be built and none was named, so the user says which. */
export const pick = (plans: Progress[], drafts: string[]) =>
  step(
    `Stop: ${plans.length} plans could be built, and the user hasn't said which. A plan or branch named in a skill's arguments was named by you, not by them, and the branch checked out here says nothing. Run nothing more until they answer.`,
    "",
    ...plans.map(summary),
    drafts.length > 0 && `Still being written, so not to pick: ${drafts.join(", ")}.`,
    "",
    "Your reply is the question, one question through the `same-page` skill, since it's one choice: each plan above on a line of its own, then your guess. Their answer → `wbc next` with that plan's name.",
  );

export const onlyDrafts = (folders: string[]) =>
  step(
    "Stop: every plan here is still being written, so there's nothing to build yet:",
    "",
    ...folders.map((folder) => `- ${folder}`),
    "",
    "Your reply asks the user which to finish first, through the `same-page` skill. Their answer → the `plan` skill on it, then, once it's approved, `wbc next` with its name.",
  );

/** What finishes a step, naming its plan and task, so a late or repeated one can't finish another's. */
const done = (at: Where, rest: string, number?: number) =>
  inside(
    at,
    wbc(at.caller, `done --plan ${quote(at.plan.folder)}${number === undefined ? "" : ` --task ${number}`} ${rest}`),
  );

/** How code is asked for, a skill's fixes in the same words (skills/review/fix.md, skills/build/land.md: a test checks). */
export const LEAST =
  "then the least code that passes, the way the repo already does it (its rules, helpers, names and places), and docs in the fewest words that read easily";
export const NO_TEST = "no test can fail for (a convention, smaller code, wording) → the suite passes before and after";
export const READ_BACK =
  "reread the fix's own diff for anything unlike the repo's rules or code, or more than it needs, and change it";

/** `follows`: it's given to the session that just finished the one before, which has every task's rules and files. */
export const task = (at: Where, { number, text }: Task, leftover: string[], follows: boolean) =>
  step(
    heading(at, `task ${number} of ${at.work.tasks.length}`),
    "",
    text,
    "",
    leftover.length > 0 && `Uncommitted already, so carry it on, don't redo it: ${some(leftover)}\n`,
    !follows && at.read.length > 0 && `Read whole, unless this session has: ${at.read.join(", ")}\n`,
    at.work.checks.length === 0 &&
      `No checks kept, since this repo had none. This task gives it one (a test suite, say) → once it passes, before the command below: \`${inside(at, wbc(at.caller, `start ${quote(at.plan.folder)} --check '<command>'`))}\`, a \`--check\` each, in the form that only checks.\n`,
    ...(follows ? [again(at)] : taskRules(at)),
    "",
    done(at, finishing("--test '<command>' "), number),
  );

const taskRules = (at: Where) => [
  "This task only, nothing of a later one:",
  "",
  `1. A test for each unticked criterion, ${LEAST}. One that fixes or changes what's there now: its tests first, all run once in a command of their own and seen to fail for the reason it names, before the code. One that adds something new: test and code together, the command below running them, since a run before the code shows only that it's missing. Never weaken a test.`,
  `2. Grep the repo for each name and behavior changed; fix each doc, spec${at.plan.request ? "" : " (this plan's too)"}, docstring and comment made untrue, but not history (changelogs, migrations).${at.plan.request ? "" : " Code that misses what a spec agreed → fix the code, never the spec."}`,
  "3. Reread this task's diff and cut what its criteria don't need: an option, layer, helper or check neither they nor the repo's rules ask for, a fallback nothing reaches, a second test of one thing. Then run the command below, naming only this task's files: it runs this task's tests, commits, ticks the criteria and gives the next step. Never commit or tick by hand.",
  "",
  "`--test`: the narrowest command that runs the tests this task added or changed, one each; every criterion says `no new test` → `--no-test` instead. The full suite, the formatter, the linter and anything slower wait for the PR's end: never run here.",
  MESSAGE,
];
const again = (at: Where) =>
  `As the last task, and this one only: a test for each criterion, seen to fail before the code only where it fixes or changes what's there now; the least code; its diff cut to what the criteria need; each doc it makes untrue; then the command below. The rules in full: \`${wbc(at.caller, `next ${quote(at.plan.folder)}`)}\`.`;

const finishing = (proof = "") =>
  `'<type>: <Summary>' --why '<why>' ${proof}--model '<your model>' --effort '<level>' -- '<file>'`;
const MESSAGE =
  "Type: feat, fix, docs…; a skill, agent or prompt `.md` is code, never docs. `!` only when it removes or renames something the last release tag has, a why saying what breaks. Subject ≤80 characters, its summary opening with a capital, no ticket (it's put in). Up to 5 `--why`, each ≤80: why, never what. No effort known → drop `--effort`.";

/** `others`: the PRs whose work this one has none of. */
export const review = (at: Where, others: Pr[]) =>
  step(
    heading(at, "every task done, not reviewed"),
    "",
    `1. \`review\` skill, in this session, local, from ${at.base}, held to ${at.plan.request ? `the request, word for word, and its criteria in ${join(at.plan.folder, "tasks", `${at.pr.id}.md`)}` : [...at.read, join(at.plan.folder, "tasks", `${at.pr.id}.md`)].join(", ")}.${others.length ? ` Other PRs' work, not missing: ${others.map(({ id, work }) => work?.title ?? id).join("; ")}.` : ""}`,
    `2. Fix every finding, one in a spec included, but those marked \`possibly withdraw:\`, those you think wrong, and those only the user can settle (something they agreed to change, a fact only they have): keep them for the stop's reply. Each: a test failing for the reason, ${LEAST}; a finding ${NO_TEST}. Before 4, ${READ_BACK}. No second review.`,
    "3. A slower run this repo's own rules ask for once a PR (evals, an end-to-end suite) → now, over the whole branch, fixing what it turns up, test first. They ask for none → on to 4.",
    "4. Findings kept or not, run a command below, which closes the review and gives the stop: fixes made → the first, naming only their files; none → the second.",
    "",
    MESSAGE,
    "",
    done(at, finishing()),
    done(at, "--no-changes"),
  );

/** What comes after a PR's stop: this tool's `next`, else other tools' PRs, else opening what's built. */
export type Then = { next: Where | undefined; others: Theirs[]; left: Waiting[]; mergeInto: string | undefined };

export function stop(at: Where, { next, others, left, mergeInto }: Then): string {
  const { caller, plan } = at;
  const say = mergeInto ? `merge it into \`${mergeInto}\`` : plan.request ? "open the PR" : "carry on";
  // The checkout made for a plan's PR goes in the merge, so what comes after it can't start there.
  const again = inside(
    mergeInto && !plan.request ? { top: at.work.repo } : at,
    wbc(caller, `next ${quote(plan.folder)}`),
  );
  const { checks } = at.work;
  const passed = checks.length
    ? ` the full checks, which \`wbc\` already ran, all passing: ${checks.map((check) => `\`${check}\``).join(", ")};`
    : "";
  const told = [
    heading(at, "reviewed"),
    "",
    `Stop here, for the user to look it over: push, open and merge nothing. Reply: each task, each criterion's test as \`path:line\`;${passed} files changed;${plan.request ? "" : " each of the plan's specs changed since it was approved, with why;"} the review's fixes; each finding left (\`possibly withdraw:\`, one you think wrong, or one for the user to settle), with why; its \`## Not checked\` lines; a check this repo doesn't have.`,
    others.length && !mergeInto
      ? `End with: "Look it over, then open ${toolsOf(others)} for the rest."`
      : `End with: "Look it over; say go to ${say}."`,
    REPORT,
    "",
  ];
  const go = `On their go, the build skill's Go (${at.work.branch}, onto ${mergeInto ?? at.base}, in ${at.top})`;
  if (next) {
    // The same repo has the same checks, found once already.
    const isKnown = same(next.work.repo, at.work.repo) && at.work.checks.length > 0;
    const given = isKnown ? options(at.work) : "--setup '<command>' --check '<command>'";
    const which = isKnown
      ? ""
      : ", its repo's test, format and lint commands found first, a `--check` each, and what installs them in a fresh checkout, `--setup`";
    return step(
      ...told,
      `${go}, then the next PR, ${next.pr.id}${which}:`,
      "",
      inside(next, wbc(caller, `start ${quote(plan.folder)} ${given}`)),
    );
  }
  if (others.length) {
    const then = mergeInto ? `${go}, then the rest is for ${toolsOf(others)}. This step again:` : "This step again:";
    return step(...told, ...forOthers(plan, caller, others, left), "", then, "", again);
  }
  const what = left.length
    ? "opening and landing what's built, since the rest waits for a merge"
    : "finishing the plan";
  const leads = plan.request ? "" : `, then ${what}: ${join(PLUGIN, "skills/build/finish.md")}`;
  return step(...told, ...waitLines(left), left.length > 0 && "", `${go}${leads}. This step again:`, "", again);
}

/** A PR reviewed before wbc kept its checks: nowhere else is it told what they are. */
export const noChecks = (plan: Plan, pr: Pr) =>
  `Nothing committed: this PR's checks were never kept. Find the commands this repo runs its full test suite, its formatter and its linter with, each in the form that only checks, and add each as a line of its own, \`check: <command>\`, right under \`with:\` in ${join(plan.folder, "tasks", `${pr.id}.md`)} (it has none → \`check: none\`). Then the same command again.`;

/** `built`: each PR open or waiting to be; `left`: each that one of them has to merge for. */
export const finish = (plan: Plan, caller: Caller, built: Where[], left: Waiting[]) =>
  step(
    `${plan.name}: ${left.length ? "nothing to build until a PR merges." : "no PR left to build."}`,
    "",
    ...built.map(
      ({ caller, pr, work, top, out }) =>
        `- ${pr.id}: ${pr.state}, ${work.branch}, ${out ? `in ${top}` : `checked out nowhere: \`${checkOut(caller, plan, pr)}\` gives it one`}`,
    ),
    ...waitLines(left),
    built.length + left.length > 0 && "",
    `Read and follow ${join(PLUGIN, "skills/build/finish.md")}, for ${plan.folder}, each PR in its own checkout. Where it stands, any time:`,
    "",
    inside({ top: caller.cwd }, wbc(caller, `next ${quote(plan.folder)}`)),
  );

const some = (paths: string[]) =>
  paths.length > 20 ? `${paths.slice(0, 20).join(", ")} and ${paths.length - 20} more` : paths.join(", ");
