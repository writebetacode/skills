import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { mainCheckout } from "../repo/repo.ts";
import { vaultFolder } from "../vault/root.ts";
import { isTemp, isUnder, sessionFolders, unwrapped } from "./repos.ts";

// What a coding session leaves behind, Claude Code's and Antigravity CLI's alike: its log, and who said what in it.

export const isText = (value: unknown): value is string => typeof value === "string";
/** On one line, cut to so many characters. */
export const clip = (text: string, most: number): string => {
  const letters = [...text.replaceAll(/\s+/g, " ")];
  return letters.length > most ? `${letters.slice(0, most).join("")}…` : letters.join("");
};

export type Part = { type?: string; text?: string; name?: string; input?: Record<string, unknown> };
export type Content = string | Part[] | undefined;
/** A line of Claude Code's log. */
export type Entry = {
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
export const partsOf = (content: Content): Part[] => (Array.isArray(content) ? content : []);
export const textOf = (content: Content): string =>
  isText(content)
    ? content
    : partsOf(content)
        .flatMap(({ type, text }) => (type === "text" && isText(text) ? text : []))
        .join(" ");

/** What Claude Code writes in the user's name. */
const BY_MACHINE =
  /^\s*<(?:local-command|system-reminder|task-notification|user-prompt-submit-hook|bash-stdout|bash-stderr)/;

/** What the user typed, a slash command as its name and arguments; nothing for a line that isn't theirs. */
export function promptOf(entry: Entry): string {
  const { type, message, attachment, isMeta, isCompactSummary } = entry;
  if (type === "attachment") {
    // Typed while Claude worked.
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

export type Call = { name?: string; args?: Record<string, unknown> };
/** A line of Antigravity's log. */
export type Step = {
  type?: string;
  source?: string;
  created_at?: string;
  content?: unknown;
  model?: unknown;
  tool_calls?: Call[];
};
/** What the user asked for in a step; nothing for one that isn't theirs. */
export function requestOf({ type, source = "USER_EXPLICIT", content }: Step): string {
  if (type !== "USER_INPUT" || source !== "USER_EXPLICIT" || !isText(content)) return "";
  if (!content.includes("<USER_REQUEST>")) return content;
  return content.replace(/[\s\S]*<USER_REQUEST>\s*/, "").replace(/\s*<\/USER_REQUEST>[\s\S]*/, "");
}

/**
 * Where an Antigravity session worked, which it doesn't say, by the paths its calls named: the repos, else the folder,
 * and what to call it. Its own folders and the vault are never where one works. Nothing for one only in temp folders.
 */
export function workedIn(calls: Call[], own: string[]): { folders: string[]; label: string } | undefined {
  const touched = calls.flatMap(({ args = {} }) => [args.Path, args.Cwd].flatMap(unwrapped));
  const vault = vaultFolder();
  const isVaults = (path: string) => vault !== undefined && isUnder(path, vault);
  const worked = touched.filter((path) => !isVaults(path) && !own.some((folder) => isUnder(path, folder)));
  const paths = [...new Set(worked)].filter((path) => !isTemp(path)).sort();
  if (!touched.some(isVaults) && worked.length && !paths.length) return undefined;
  const folders = paths.flatMap(
    (path) => [path, dirname(path)].find((each) => statSync(each, { throwIfNoEntry: false })?.isDirectory()) ?? [],
  );
  const repos = [...new Set(folders.flatMap((folder) => mainCheckout(folder) ?? []))];
  const label = repos[0] ?? folders[0] ?? (touched.some(isVaults) ? vault : undefined) ?? "?";
  return { folders: repos.length ? repos : folders.slice(0, 1), label };
}

export type Log = { file: string; tool: "claude" | "agy" };
/** Each session's log written to since a moment: one left alone since holds nothing newer. */
export function logsSince(since: Date): Log[] {
  const { claude, agy } = sessionFolders();
  const logs = existsSync(claude) ? readdirSync(claude, { recursive: true, encoding: "utf8" }) : [];
  const all: Log[] = [
    ...logs
      .filter((path) => path.endsWith(".jsonl"))
      .map((path) => ({ file: join(claude, path), tool: "claude" as const })),
    ...(existsSync(agy) ? readdirSync(agy) : []).map((id) => ({
      file: join(agy, id, ".system_generated/logs/transcript.jsonl"),
      tool: "agy" as const,
    })),
  ];
  return all.filter(({ file }) => (statSync(file, { throwIfNoEntry: false })?.mtime ?? 0) > since);
}

/** Reads each log, telling the ones that couldn't be: gone, or off limits. */
export function readLogs<T>(logs: Log[], read: (log: Log) => T | undefined): { found: T[]; unread: string[] } {
  const unread: string[] = [];
  const found = logs.flatMap((log) => {
    try {
      return read(log) ?? [];
    } catch (error) {
      if (!(error instanceof Error && "code" in error)) throw error;
      unread.push(`(couldn't read ${log.file})`);
      return [];
    }
  });
  return { found: found as T[], unread };
}
