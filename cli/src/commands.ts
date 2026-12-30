import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AI } from "./ai/commands.ts";
import { BRANCH } from "./branches/commands.ts";
import { done } from "./build/done.ts";
import { next } from "./build/next.ts";
import { planOrder } from "./build/order.ts";
import { approvePlan, openPlan, reopenPlan } from "./build/specs.ts";
import { start } from "./build/start.ts";
import { MARKS, mark } from "./build/tick.ts";
import { COMMENT } from "./comments/commands.ts";
import { COMMIT } from "./commits/commands.ts";
import { DAY } from "./day/commands.ts";
import { PULL } from "./pulls/commands.ts";
import { RELEASE } from "./release/commands.ts";
import { REPO } from "./repo/commands.ts";
import { lintFiles } from "./repo/lint.ts";
import { REVIEW } from "./reviews/commands.ts";
import { SETUP } from "./setup/commands.ts";
import { having, PLUGIN, Refused } from "./shell.ts";
import { TICKET } from "./tickets/commands.ts";
import { type Command, command, flag, many, text, UsageError } from "./usage.ts";
import { VAULT } from "./vault/commands.ts";

/** Every command, by the one or two words that name it. */
export const COMMANDS: Record<string, Command> = {
  next: command({ usage: "next [<plan>]", most: 1, run: (caller, { words: [plan] }) => next(caller, plan) }),
  start: command({
    usage: [
      "start <plan> [--setup '<command>']… (--check '<command>'… | --no-checks)",
      "start <type>/[<ticket>-]<name> --criterion '<what's true once it's done>'… (--check '<command>'… | --no-checks)",
    ],
    options: { check: many, setup: many, criterion: many, "no-checks": flag },
    most: 1,
    run: (caller, { words: [what], flags }) => {
      if (!what) throw new UsageError("`wbc start` needs a plan, or a branch for a request with no plan");
      if (flags["no-checks"] && flags.check.length) throw new UsageError("--no-checks goes with no --check");
      if (!flags["no-checks"] && !flags.check.length)
        throw new UsageError(
          "`wbc start` needs a --check for each of the repo's checks, or --no-checks if it has none",
        );
      return start(caller, { what, checks: flags.check, setup: flags.setup, criteria: flags.criterion });
    },
  }),
  done: command({
    usage: [
      "done [--plan <plan>] [--task <n>] (--test '<command>'… | --no-test) '<type>[!]: <Summary>' [--why '<why>']… --model '<name>' [--effort <level>] -- <file>…",
      "done [--plan <plan>] '<type>[!]: <Summary>' [--why '<why>']… --model '<name>' [--effort <level>] -- <file>…",
      "done [--plan <plan>] --no-changes",
    ],
    options: {
      ...{ plan: text, task: text, why: many, model: text, effort: text },
      ...{ test: many, "no-test": flag, "no-changes": flag },
    },
    most: 1,
    files: true,
    run: (caller, { words: [message], flags, files }) => {
      const { plan, why, model, effort } = flags;
      if (flags.task !== undefined && !/^\d+$/.test(flags.task)) throw new UsageError("--task takes a task's number");
      const task = flags.task === undefined ? undefined : Number(flags.task);
      const isUntested = flags["no-test"];
      if (isUntested && flags.test.length) throw new UsageError("--no-test goes with no --test");
      if (flags.test.some((test) => /[\r\n]/.test(test) || !test.trim())) throw new UsageError("a --test is one line");
      if (flags["no-changes"]) {
        if (message || files.length) throw new UsageError("--no-changes goes with no message and no files");
        if (isUntested || flags.test.length) throw new UsageError("--no-changes goes with no --test or --no-test");
        return done(caller, { plan, task, changes: false });
      }
      if (!message) throw new UsageError("`wbc done` needs the commit's subject");
      if (!model) throw new UsageError("`wbc done` needs --model, the name of the model doing the work");
      if (!files.length) throw new UsageError("`wbc done` needs the files to commit, after --");
      const tests = isUntested || flags.test.length ? flags.test : undefined;
      return done(caller, {
        ...{ plan, task, changes: true, tests, files },
        ...{ message, why, model, ...having({ effort }) },
      });
    },
  }),
  "plan open": command({
    usage: "plan open <plan>",
    least: 1,
    run: (caller, { words: [plan = ""] }) => openPlan(caller, plan),
  }),
  "plan approve": command({
    ends: true,
    usage: ["plan approve <plan> --model '<name>' [--effort <level>] [-- <spec>…]", "plan approve --undo <plan>"],
    options: { model: text, effort: text, undo: flag },
    least: 1,
    files: true,
    run: (caller, { words: [plan = ""], flags: { model, effort, undo }, files }) => {
      if (undo) return reopenPlan(caller, plan);
      if (!model) throw new UsageError("`wbc plan approve` needs --model, the name of the model doing the work");
      return approvePlan(caller, plan, { files, model, ...having({ effort }) });
    },
  }),
  "plan order": command({
    usage: "plan order <plan>",
    least: 1,
    run: (caller, { words: [plan = ""] }) => planOrder(caller, plan),
  }),
  "plan mark": command({
    usage: `plan mark <plan> <PR's id> ${MARKS}`,
    least: 2,
    most: Number.POSITIVE_INFINITY,
    run: (caller, { words: [plan = "", id = "", ...words] }) => mark(caller, plan, id, words),
  }),
  lint: command({
    usage: "lint <file>…",
    least: 1,
    most: Number.POSITIVE_INFINITY,
    run: ({ cwd }, { words }) => {
      const left = lintFiles(cwd, words);
      if (left.length) throw new Refused(left.join("\n"));
      return "";
    },
  }),
  "--version": command({
    usage: "--version",
    run: () => {
      const { version } = JSON.parse(readFileSync(join(PLUGIN, ".claude-plugin/plugin.json"), "utf8"));
      return `wbc ${version} (Node ${process.version})`;
    },
  }),
  ...REPO,
  ...COMMIT,
  ...BRANCH,
  ...PULL,
  ...COMMENT,
  ...TICKET,
  ...DAY,
  ...RELEASE,
  ...VAULT,
  ...REVIEW,
  ...SETUP,
  ...AI,
};

/** The command that a line's first words name, and the rest of it. */
export function find(args: string[]): { command: Command; rest: string[] } | undefined {
  for (const words of [2, 1]) {
    const name = args.slice(0, words).join(" ");
    const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
    if (command && args.length >= words) return { command, rest: args.slice(words) };
  }
  return undefined;
}

/** How a two-word command is used, else those that share the first word, or all of them when it names none. */
export function usage([first = "", second = ""]: string[]): string {
  const names = Object.keys(COMMANDS);
  const own = names.filter((name) => name === `${first} ${second}`);
  const pair = (name: string) => name.includes(" ");
  const group = names.filter((name) => name.split(" ")[0] === first);
  // Those that keep a place go together, sharing no word.
  const shown = own.length
    ? own
    : !group.length
      ? names
      : group.some(pair)
        ? group
        : names.filter((name) => !pair(name));
  const lines = shown.flatMap((name) => COMMANDS[name]?.usage ?? []);
  return lines.map((line, i) => `${i ? "      " : "usage:"} wbc ${line}`).join("\n");
}
