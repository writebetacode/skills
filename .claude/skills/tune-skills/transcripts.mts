#!/usr/bin/env node
// Prints every Claude Code or Antigravity CLI session of the past days, oldest first, as a compact transcript for the
// tune-skills audit: a heading (start, folder, branch or model, file), then each of the user's prompts as `USER: …`, each
// reply as `CLAUDE: …` or `MODEL: …`, and under it what that turn ran as `TOOLS: …`, all cut short. Left out: subagents'
// transcripts, what Claude Code writes in the user's name, and sessions with no prompt of theirs or only in temp folders.
// With no days given: 14, or since the last tune when that's longer (the newest <date>-tune-* of the completed plans).
// Usage: transcripts.mts [<days>]. Exit 1: no sessions to read; 2: wrong usage.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isTemp, sessionFolders, stepsIn, unwrapped } from "../../../cli/src/day/repos.ts";
import {
  type Call,
  clip,
  type Entry,
  isText,
  logsSince,
  type Part,
  partsOf,
  promptOf,
  readLogs,
  requestOf,
  type Step,
  textOf,
  workedIn,
} from "../../../cli/src/day/session-log.ts";
import { Refused } from "../../../cli/src/shell.ts";
import { localDay } from "../../../cli/src/vault/check.ts";
import { recordsFolder } from "../../../cli/src/vault/hub.ts";
import { vaultFolder } from "../../../cli/src/vault/root.ts";

const DAY = 86_400_000;

/** How far back to go, and why. */
function reach(asked: string | undefined): { days: number; why: string } {
  if (asked !== undefined) return { days: Number(asked), why: "as asked" };
  const completed = vaultFolder() && join(recordsFolder(process.cwd(), "plan", false), "completed");
  const tunes = (completed && existsSync(completed) ? readdirSync(completed) : []).flatMap(
    (name) => /^(\d{4}-\d\d-\d\d)-tune-/.exec(name)?.[1] ?? [],
  );
  const last = tunes.sort().at(-1);
  if (!last) return { days: 14, why: "the default" };
  const since = Math.round((Date.parse(localDay()) - Date.parse(last)) / DAY) + 1;
  if (since > 14) return { days: since, why: `since the last tune, ${last}` };
  return { days: 14, why: `the last tune, ${last}, is closer` };
}

type Told = { start: string; lines: string[] };
/** A session, unless the user typed nothing in it. */
function told(start: string, where: string, lines: string[]): Told | undefined {
  if (!lines.some((line) => line.startsWith("USER: "))) return undefined;
  const on = new Date(start);
  const time = [on.getHours(), on.getMinutes()].map((part) => `${part}`.padStart(2, "0")).join(":");
  return { start, lines: [`## ${start ? `${localDay(0, on)} ${time}` : "?"} ${where}`, ...lines] };
}
/** A line of the transcript, or none when there's nothing in it. */
const line = (label: string, text: string, most: number) => {
  const shown = clip(text.trim(), most);
  return shown ? [`${label}: ${shown}`] : [];
};
const tools = (calls: string[]) => (calls.length ? [`  TOOLS: ${calls.join(" | ")}`] : []);

const textIn = (value: unknown) => (isText(value) ? value : "");
function ran({ name = "", input = {} }: Part): string {
  if (name === "Skill") return `Skill(${textIn(input.skill)})`;
  if (name === "Agent" || name === "Task")
    return `${name}(${textIn(input.subagent_type) || "default"}: ${textIn(input.description)})`;
  return name === "Bash" ? `Bash(${clip(textIn(input.command), 160)})` : name;
}
function claudeTold(file: string): Told | undefined {
  const all = stepsIn<Entry>(file).filter(({ isSidechain }) => !isSidechain);
  const { cwd = "?", gitBranch = "no branch" } = all.findLast((entry) => entry.cwd) ?? {};
  if (isTemp(cwd)) return undefined;
  const lines = all.flatMap((entry) => {
    if (entry.type !== "assistant") return line("USER", promptOf(entry), 600);
    const content = entry.message?.content;
    const calls = partsOf(content).filter(({ type }) => type === "tool_use");
    return [...line("CLAUDE", textOf(content), 1200), ...tools(calls.map(ran))];
  });
  return told(all.find(({ timestamp }) => timestamp)?.timestamp ?? "", `${cwd} (${gitBranch}) ${file}`, lines);
}

function did({ name = "", args = {} }: Call): string {
  const [command = ""] = unwrapped(args.CommandLine);
  const [path = ""] = unwrapped(args.Path);
  if (name === "run_command") return `${name}(${clip(command, 160)})`;
  if (["read_file", "write_file", "edit_file"].includes(name)) return `${name}(${clip(path, 160)})`;
  if (name !== "invoke_subagent") return name;
  return `${name}(${unwrapped(args.TypeName)[0] ?? "default"}: ${unwrapped(args.Role)[0] ?? ""})`;
}
function agyTold(file: string, own: string[]): Told | undefined {
  const all = stepsIn<Step>(file);
  const plans = all.filter(({ type }) => type === "PLANNER_RESPONSE");
  const at = workedIn(
    plans.flatMap(({ tool_calls = [] }) => tool_calls),
    own,
  );
  if (!at) return undefined;
  const lines = all.flatMap((step) => {
    if (step.type !== "PLANNER_RESPONSE") return line("USER", requestOf(step), 600);
    return [...line("MODEL", textIn(step.content), 1200), ...tools((step.tool_calls ?? []).map(did))];
  });
  const model = plans.map((plan) => plan.model).findLast(isText) ?? "antigravity";
  return told(all.find(({ created_at }) => created_at)?.created_at ?? "", `${at.label} (${model}) ${file}`, lines);
}

const [asked, ...more] = process.argv.slice(2);
if (more.length || (asked !== undefined && !/^[1-9]\d*$/.test(asked))) {
  console.error("usage: transcripts.mts [<days>]");
  process.exit(2);
}
try {
  const { own } = sessionFolders();
  const { days, why } = reach(asked);
  const { found, unread } = readLogs(logsSince(new Date(Date.now() - days * DAY)), ({ file, tool }) =>
    tool === "claude" ? claudeTold(file) : agyTold(file, own),
  );
  found.sort((a, b) => (a.start < b.start ? -1 : 1));
  console.log(
    [`# Sessions of the past ${days} days (${why})`, found.map(({ lines }) => lines.join("\n")).join("\n\n")].join(
      "\n",
    ),
  );
  if (unread.length) console.error(unread.join("\n"));
} catch (error) {
  if (!(error instanceof Refused)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
