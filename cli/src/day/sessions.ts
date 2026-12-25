import { clip } from "../ai/log.ts";
import { once, onDay } from "../hosts/feeds.ts";
import { mainCheckout } from "../repo/repo.ts";
import { git, triedTo } from "../shell.ts";
import { localDay } from "../vault/check.ts";
import { sectionAt } from "../vault/edit.ts";
import { findNotes, nameOf } from "../vault/find.ts";
import { linesOf } from "../vault/note.ts";
import { vaultOrRefuse } from "../vault/root.ts";
import { activeRepos } from "./repos.ts";
import { type Logged, leftOutSaid, sessionsSince } from "./session-log.ts";

// What the user did on a day, from what their coding sessions and commits say of it.

const PROMPTS = 40;
const unique = (list: string[]) => [...new Set(list)].sort();
const timeOf = (at: string) => {
  const moment = new Date(at);
  return [moment.getHours(), moment.getMinutes()].map((part) => `${part}`.padStart(2, "0")).join(":");
};
/** Whether the skills a session ran are daily and the two it calls itself, which is no work of the user's. */
const isDailys = ({ skills, typed }: Logged) => {
  const names = [...skills, ...typed].map((skill) => skill.replace(/^.*:/, ""));
  return names.includes("daily") && names.every((name) => ["daily", "vault", "voice"].includes(name));
};
const about = (label: string, list: string[], between: string) =>
  list.length ? [`${label}: ${list.join(between)}`] : [];

/** What's shown of a session: where it was, what it came to, and what was said. */
function shown({ start, label, title, prs, skills, turns }: Logged): string {
  const said = (isUsers: boolean) => turns.filter(({ who }) => (who === "USER") === isUsers).map(({ text }) => text);
  const prompts = said(true);
  const more = prompts.length - PROMPTS;
  return [
    `## ${timeOf(start)} ${label}${title ? ` · ${title}` : ""}`,
    ...about("PRs", unique(prs), " "),
    ...about("Skills", unique(skills), ", "),
    ...prompts.slice(0, PROMPTS).map((prompt) => `> ${clip(prompt, 300).trim()}`),
    ...(more > 0 ? [`(${more} more prompt${more > 1 ? "s" : ""})`] : []),
    `Last reply: ${clip(said(false).findLast(Boolean) ?? "", 400)}`,
  ].join("\n");
}

/** A day's sessions of any tool, in order, those no one typed in, in temp folders or of daily's own left out. */
function sessionsOn(day: string): { sessions: { folders: string[]; text: string }[]; unread: string[] } {
  const { found, unread } = sessionsSince(new Date(`${day}T00:00:00`), (moment) => onDay(moment, day));
  const sessions = found
    .filter((session) => !isDailys(session))
    .map((session) => ({ folders: session.folders, text: shown(session) }))
    .sort((a, b) => (a.text < b.text ? -1 : 1));
  return { sessions, unread };
}

/** The repos the user is active in, and the one they're in: where a commit counts with no session that day. */
const around = (cwd: string) =>
  once(() => {
    let active: string[] = [];
    triedTo(() => (active = activeRepos()));
    return [...active, cwd];
  });

/** Their commits on a day by the date each was written, since a rebase commits it again; each once by its words. */
function commitsOn(day: string, folders: string[]): { repo: string; commits: string[] }[] {
  const repos = unique([...new Set(folders)].flatMap((folder) => mainCheckout(folder) ?? []));
  return repos.flatMap((repo) => {
    const email = git(["config", "user.email"], repo).out.trim();
    if (!email) return [];
    // The whole address, as it's written: part of it, or a dot in it read as any letter, would take in someone else's.
    const own = ["--exclude=refs/stash", "--all", "--fixed-strings", `--author=<${email}>`];
    const format = ["--date=format-local:%F", "--format=%ad %h %s"];
    const said = git(["log", ...own, `--since=${day} 00:00:00`, ...format], repo).out;
    const commits = new Map<string, string>();
    for (const line of said.split("\n")) {
      const [, on, hash, subject = ""] = /^(\S+) (\S+) (.*)$/.exec(line) ?? [];
      // Newest first, so the one a rebase left is the one kept.
      if (on === day && hash && !commits.has(subject)) commits.set(subject, hash);
    }
    const lines = [...commits].sort(([a], [b]) => (a < b ? -1 : 1)).map(([subject, hash]) => `${hash} ${subject}`);
    return lines.length ? [{ repo, commits: lines }] : [];
  });
}

/** What the user's sessions asked for and came to on a day, then their commits, which count with no session too. */
export function sessions(cwd: string, day: string): string {
  const { sessions: found, unread } = sessionsOn(day);
  const commits = commitsOn(day, [...found.flatMap(({ folders }) => folders), ...around(cwd)()]);
  return [
    ...(found.length ? found.map(({ text }) => text) : [`No sessions on ${day}.`]),
    ...(unread.length ? [unread.join("\n")] : []),
    [`# Commits on ${day}`, ...commits.map(({ repo, commits: own }) => `## ${repo}\n${own.join("\n")}\n`)]
      .join("\n")
      .trimEnd(),
    ...leftOutSaid(),
  ].join("\n\n");
}

/** The last day worked before a day, a week back at most: the EOD written of it, else that it had sessions or commits. */
export function lastDay(cwd: string, before: string): string {
  const notes = findNotes(vaultOrRefuse(), { names: [], type: "day" });
  const repos = around(cwd);
  for (let back = 1; back <= 7; back++) {
    // Noon, so a day that's an hour short or long is still one day.
    const day = localDay(-back, new Date(`${before}T12:00:00`));
    const note = notes.find(({ path }) => nameOf(path) === day)?.path;
    const lines = note ? linesOf(note) : [];
    const eod = sectionAt(lines, "EOD");
    if (note && eod && lines.slice(eod.at + 1, eod.end).some((line) => line.trim())) return `${day} eod ${note}`;
    if (sessionsOn(day).sessions.length || commitsOn(day, repos()).length) return `${day} sessions`;
  }
  return `none: no day worked in the week before ${before}`;
}
