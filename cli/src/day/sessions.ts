import { once, onDay } from "../hosts/feeds.ts";
import { mainCheckout } from "../repo/repo.ts";
import { git, triedTo } from "../shell.ts";
import { localDay } from "../vault/check.ts";
import { sectionAt } from "../vault/edit.ts";
import { findNotes, nameOf } from "../vault/find.ts";
import { linesOf } from "../vault/note.ts";
import { vaultOrRefuse } from "../vault/root.ts";
import { activeRepos, isTemp, isUnder, sessionFolders, stepsIn, unwrapped } from "./repos.ts";
import {
  clip,
  type Entry,
  isText,
  logsSince,
  partsOf,
  promptOf,
  readLogs,
  requestOf,
  type Step,
  textOf,
  workedIn,
} from "./session-log.ts";

// What the user did on a day, from what their coding sessions and commits say of it.

/** A session on one day: when it began, the folders it was in, and what's shown of it. */
type Session = { start: string; folders: string[]; shown: string[] };

const PROMPTS = 40;
const unique = (list: string[]) => [...new Set(list)].sort();
const timeOf = (at = "") => {
  const moment = new Date(at);
  return [moment.getHours(), moment.getMinutes()].map((part) => `${part}`.padStart(2, "0")).join(":");
};
/** Whether the skills a session ran are daily and the two it calls itself, which is no work of the user's. */
const isDailys = (skills: string[]) => {
  const names = skills.map((skill) => skill.replace(/^.*:/, ""));
  return names.includes("daily") && names.every((name) => ["daily", "vault", "voice"].includes(name));
};
const about = (label: string, list: string[], between: string) =>
  list.length ? [`${label}: ${list.join(between)}`] : [];

function claudeSession(file: string, day: string): Session | undefined {
  const all = stepsIn<Entry>(file);
  const on = all.filter(({ isSidechain, timestamp }) => !isSidechain && isText(timestamp) && onDay(timestamp, day));
  const prompts = on.map((entry) => clip(promptOf(entry), 300)).filter(Boolean);
  const { cwd = "", gitBranch } = on.findLast((entry) => entry.cwd) ?? {};
  if (!prompts.length || isTemp(cwd)) return undefined;
  const replies = on.filter(({ type }) => type === "assistant").map(({ message }) => message?.content);
  const ran = replies
    .flatMap(partsOf)
    .flatMap(({ type, name, input }) => (type === "tool_use" && name === "Skill" ? (input?.skill ?? []) : []))
    .filter(isText);
  const typed = prompts.flatMap((prompt) => /^\/([^ /]+:[^ ]+|daily)(?: |$)/.exec(prompt)?.[1] ?? []);
  if (isDailys([...ran, ...typed])) return undefined;
  const title = all.findLast(({ type }) => type === "ai-title")?.aiTitle;
  const start = timeOf(on[0]?.timestamp);
  return {
    start,
    folders: cwd ? [cwd] : [],
    shown: [
      `## ${start} ${cwd || "?"} (${gitBranch ?? "no branch"})${title ? ` · ${title}` : ""}`,
      ...about("PRs", unique(on.flatMap(({ type, prUrl }) => (type === "pr-link" && prUrl) || [])), " "),
      ...about("Skills", unique(ran), ", "),
      ...prompts.slice(0, PROMPTS).map((prompt) => `> ${prompt.trim()}`),
      `Last reply: ${clip(replies.map(textOf).findLast(Boolean) ?? "", 400)}`,
    ],
  };
}

function agySession(file: string, day: string, own: string[]): Session | undefined {
  const on = stepsIn<Step>(file).filter(({ created_at }) => isText(created_at) && onDay(created_at, day));
  const prompts = on.map((step) => clip(requestOf(step), 300)).filter(Boolean);
  if (!prompts.length) return undefined;
  const plans = on.filter(({ type }) => type === "PLANNER_RESPONSE");
  const calls = plans.flatMap(({ tool_calls = [] }) => tool_calls);
  const at = workedIn(calls, own);
  if (!at) return undefined;

  const isSkills = (path: string) => own.some((folder) => isUnder(path, folder)) || path.includes("/.claude/skills/");
  const skills = calls
    .filter(({ name }) => name === "read_file")
    .flatMap(({ args = {} }) => unwrapped(args.Path))
    .flatMap((path) => (isSkills(path) && /\/skills\/([^/]+)\/SKILL\.md$/.exec(path)?.[1]) || []);
  if (isDailys(skills)) return undefined;
  const start = timeOf(on[0]?.created_at);
  return {
    start,
    folders: at.folders,
    shown: [
      `## ${start} ${at.label} (${plans.map(({ model }) => model).findLast(isText) ?? "antigravity"})`,
      ...about("Skills", unique(skills), ", "),
      ...prompts.slice(0, PROMPTS).map((prompt) => `> ${prompt.trim()}`),
      `Last reply: ${clip(plans.flatMap(({ content }) => (isText(content) ? content : [])).findLast(Boolean) ?? "", 400)}`,
    ],
  };
}

/** A day's sessions of either tool, in order, those no one typed in, in temp folders or of daily's own left out. */
function sessionsOn(day: string): { sessions: Session[]; unread: string[] } {
  const { own } = sessionFolders();
  const { found, unread } = readLogs(logsSince(new Date(`${day}T00:00:00`)), ({ file, tool }) =>
    tool === "claude" ? claudeSession(file, day) : agySession(file, day, own),
  );
  const order = ({ start, shown }: Session) => `${start} ${shown[0]}`;
  return { sessions: found.sort((a, b) => (order(a) < order(b) ? -1 : 1)), unread };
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
    const format = ["--date=format-local:%F", "--format=%ad %h %s"];
    const said = git(["log", "--all", `--since=${day} 00:00:00`, `--author=${email}`, ...format], repo).out;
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
    ...(found.length ? found.map(({ shown }) => shown.join("\n")) : [`No sessions on ${day}.`]),
    ...(unread.length ? [unread.join("\n")] : []),
    [`# Commits on ${day}`, ...commits.map(({ repo, commits: own }) => `## ${repo}\n${own.join("\n")}\n`)]
      .join("\n")
      .trimEnd(),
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
