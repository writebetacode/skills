#!/usr/bin/env node
// Prints every session of the past days in each AI tool set up, oldest first, as a compact transcript for the tune-skills
// audit: a heading (start, folder, branch or model, file), then each of the user's prompts as `USER: …`, each reply as
// `CLAUDE: …` or `MODEL: …`, and under it what that turn ran as `TOOLS: …`, all cut short. Left out: subagents'
// transcripts, what a tool writes in the user's name, and sessions with no prompt of theirs or only in temp folders.
// With no days given: 14, or since the last tune when that's longer (the newest <date>-tune-* of the completed plans).
// Usage: transcripts.mts [<days>]. Exit 1: no sessions to read; 2: wrong usage.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { clip } from "../../../cli/src/ai/log.ts";
import { type Logged, leftOutSaid, sessionsSince } from "../../../cli/src/day/session-log.ts";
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

/** A line of the transcript, or none when there's nothing in it. */
const line = (label: string, text: string, most: number) => {
  const shown = clip(text.trim(), most);
  return shown ? [`${label}: ${shown}`] : [];
};
/** A session, unless the user typed nothing in it. */
function told({ start, label, log, turns }: Logged): string[] {
  const lines = turns.flatMap(({ who, text, tools }) => [
    ...line(who, text, who === "USER" ? 600 : 1200),
    ...(tools.length ? [`  TOOLS: ${tools.join(" | ")}`] : []),
  ]);
  if (!lines.some((each) => each.startsWith("USER: "))) return [];
  const on = new Date(start);
  const time = [on.getHours(), on.getMinutes()].map((part) => `${part}`.padStart(2, "0")).join(":");
  return [[`## ${start ? `${localDay(0, on)} ${time}` : "?"} ${label} ${log}`, ...lines].join("\n")];
}

const [asked, ...more] = process.argv.slice(2);
if (more.length || (asked !== undefined && !/^[1-9]\d*$/.test(asked))) {
  console.error("usage: transcripts.mts [<days>]");
  process.exit(2);
}
try {
  const { days, why } = reach(asked);
  const { found, unread } = sessionsSince(new Date(Date.now() - days * DAY));
  found.sort((a, b) => (a.start < b.start ? -1 : 1));
  console.log([`# Sessions of the past ${days} days (${why})`, found.flatMap(told).join("\n\n")].join("\n"));
  const missing = [...unread, ...leftOutSaid()];
  if (missing.length) console.error(missing.join("\n"));
} catch (error) {
  if (!(error instanceof Refused)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
