import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { activeRepos, isTemp, isUnder, sessionFolders, stepsIn, unwrapped } from "./day-repos.ts";
import { once, onDay } from "./hosts/feeds.ts";
import { mainCheckout } from "./repo.ts";
import { git, triedTo } from "./shell.ts";
import { localDay } from "./vault/check.ts";
import { sectionAt } from "./vault/edit.ts";
import { findNotes, nameOf } from "./vault/find.ts";
import { linesOf } from "./vault/note.ts";
import { vaultFolder, vaultOrRefuse } from "./vault/root.ts";

// What the user did on a day, from what their coding sessions and commits say of it.

/** A session on one day: when it began, the folders it was in, and what's shown of it. */
type Session = { start: string; folders: string[]; shown: string[] };

const PROMPTS = 40;
const isText = (value: unknown): value is string => typeof value === "string";
const clip = (text: string, most: number) => {
  const letters = [...text.replaceAll(/\s+/g, " ")];
  return letters.length > most ? `${letters.slice(0, most).join("")}…` : letters.join("");
};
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

type Part = { type?: string; text?: string; name?: string; input?: { skill?: unknown } };
type Content = string | Part[] | undefined;
type Entry = {
  type?: string;
  timestamp?: string;
  cwd?: string;
  gitBranch?: string;
  aiTitle?: string;
  prUrl?: string;
  isSidechain?: boolean;
  isMeta?: boolean;
  isCompactSummary?: boolean;
  message?: { content?: Content };
  attachment?: { type?: string; prompt?: Content; origin?: { kind?: string } };
};
const partsOf = (content: Content): Part[] => (Array.isArray(content) ? content : []);
const textOf = (content: Content): string =>
  isText(content)
    ? content
    : partsOf(content)
        .flatMap(({ type, text }) => (type === "text" && isText(text) ? text : []))
        .join(" ");
/** What Claude Code writes in the user's name. */
const BY_MACHINE =
  /^\s*<(?:local-command|system-reminder|task-notification|user-prompt-submit-hook|bash-stdout|bash-stderr)/;

function promptOf(entry: Entry): string {
  const { type, message, attachment, isMeta, isCompactSummary } = entry;
  if (type === "attachment") {
    const isTyped = attachment?.type === "queued_command" && (attachment.origin?.kind ?? "human") === "human";
    return isTyped ? textOf(attachment?.prompt) : "";
  }
  if (type !== "user" || isMeta || isCompactSummary) return "";
  if (partsOf(message?.content).some((part) => part.type === "tool_result")) return "";
  const said = textOf(message?.content);
  if (BY_MACHINE.test(said)) return "";
  const [, command] = /<command-name>([^<]*)<\/command-name>/.exec(said) ?? [];
  if (command === undefined) return said;
  return `${command} ${/<command-args>([^<]*)<\/command-args>/.exec(said)?.[1] ?? ""}`;
}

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

type Step = {
  type?: string;
  source?: string;
  created_at?: string;
  content?: unknown;
  model?: unknown;
  tool_calls?: { name?: string; args?: Record<string, unknown> }[];
};
const requestIn = (content: string) =>
  content.includes("<USER_REQUEST>")
    ? content.replace(/[\s\S]*<USER_REQUEST>\s*/, "").replace(/\s*<\/USER_REQUEST>[\s\S]*/, "")
    : content;

function agySession(file: string, day: string, own: string[]): Session | undefined {
  const on = stepsIn<Step>(file).filter(({ created_at }) => isText(created_at) && onDay(created_at, day));
  const prompts = on
    .filter(({ type, source = "USER_EXPLICIT" }) => type === "USER_INPUT" && source === "USER_EXPLICIT")
    .map(({ content }) => clip(requestIn(isText(content) ? content : ""), 300))
    .filter(Boolean);
  if (!prompts.length) return undefined;
  const plans = on.filter(({ type }) => type === "PLANNER_RESPONSE");
  const calls = plans.flatMap(({ tool_calls = [] }) => tool_calls);
  const touched = calls.flatMap(({ args = {} }) => [args.Path, args.Cwd].flatMap(unwrapped));
  const vault = vaultFolder();
  const isVaults = (path: string) => vault !== undefined && isUnder(path, vault);
  const worked = touched.filter((path) => !isVaults(path) && !own.some((folder) => isUnder(path, folder)));
  const paths = unique(worked.filter((path) => !isTemp(path)));
  if (!touched.some(isVaults) && worked.length && !paths.length) return undefined;

  const isSkills = (path: string) => own.some((folder) => isUnder(path, folder)) || path.includes("/.claude/skills/");
  const skills = calls
    .filter(({ name }) => name === "read_file")
    .flatMap(({ args = {} }) => unwrapped(args.Path))
    .flatMap((path) => (isSkills(path) && /\/skills\/([^/]+)\/SKILL\.md$/.exec(path)?.[1]) || []);
  if (isDailys(skills)) return undefined;
  const folders = paths.flatMap(
    (path) => [path, dirname(path)].find((each) => statSync(each, { throwIfNoEntry: false })?.isDirectory()) ?? [],
  );
  const repos = [...new Set(folders.flatMap((folder) => mainCheckout(folder) ?? []))];
  const label = repos[0] ?? folders[0] ?? (touched.some(isVaults) ? vault : undefined) ?? "?";
  const start = timeOf(on[0]?.created_at);
  return {
    start,
    folders: repos.length ? repos : folders.slice(0, 1),
    shown: [
      `## ${start} ${label} (${plans.map(({ model }) => model).findLast(isText) ?? "antigravity"})`,
      ...about("Skills", unique(skills), ", "),
      ...prompts.slice(0, PROMPTS).map((prompt) => `> ${prompt.trim()}`),
      `Last reply: ${clip((plans.map(({ content }) => content).findLast((said) => isText(said) && said) as string) ?? "", 400)}`,
    ],
  };
}

/** A day's sessions of either tool, in order, those no one typed in, in temp folders or of daily's own left out. */
function sessionsOn(day: string): { sessions: Session[]; unread: string[] } {
  const { claude, agy, own } = sessionFolders();
  const since = new Date(`${day}T00:00:00`);
  // One not written to since the day began holds nothing of it.
  const isLater = (file: string) => (statSync(file, { throwIfNoEntry: false })?.mtime ?? 0) > since;
  const logs = existsSync(claude) ? readdirSync(claude, { recursive: true, encoding: "utf8" }) : [];
  const files = [
    ...logs
      .filter((path) => path.endsWith(".jsonl"))
      .map((path) => ({ file: join(claude, path), read: claudeSession })),
    ...(existsSync(agy) ? readdirSync(agy) : []).map((id) => ({
      file: join(agy, id, ".system_generated/logs/transcript.jsonl"),
      read: (file: string, on: string) => agySession(file, on, own),
    })),
  ];
  const unread: string[] = [];
  const sessions = files
    .filter(({ file }) => isLater(file))
    .flatMap(({ file, read }) => {
      try {
        return read(file, day) ?? [];
      } catch (error) {
        if (!(error instanceof Error && "code" in error)) throw error;
        unread.push(`(couldn't read ${file})`);
        return [];
      }
    });
  const order = ({ start, shown }: Session) => `${start} ${shown[0]}`;
  return { sessions: sessions.sort((a, b) => (order(a) < order(b) ? -1 : 1)), unread };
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
