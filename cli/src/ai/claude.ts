import { readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { run } from "../shell.ts";
import { clip, isTemp, isText, stepsIn } from "./log.ts";
import type { Cli, Places, Session, Settings, Turn } from "./types.ts";

/** Claude Code's own folder. */
const folder = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const sessions = () => join(folder(), "projects");

/**
 * An installed plugin's version is a `*`, so an update needs no new rule, and links in its path are kept. Never the ":*"
 * form, which reads a * in the path as it is.
 */
function letsRun(wbc: string, run: string): string {
  const root = dirname(dirname(wbc));
  const isInstalled = /\/plugins\/cache\/[^/]+\/[^/]+\/[^/]+$/.test(root);
  return `Bash(${isInstalled ? join(dirname(root), "*") : root}/bin/${run})`;
}

/** The vault as a folder of its own, and fork mode off, so a skill can wait for the helpers it starts. */
function more(settings: Settings, vault: string | undefined): void {
  if (vault !== undefined) {
    const folders = settings.permissions?.additionalDirectories ?? [];
    const additionalDirectories = folders.includes(vault) ? folders : [...folders, vault];
    settings.permissions = { ...settings.permissions, additionalDirectories };
  }
  settings.env ??= {};
  settings.env.CLAUDE_CODE_FORK_SUBAGENT ??= "0";
}

/** The folders its sessions ran in, those written to these past days. */
function workedIn(days: number): string[] {
  // grep, since a week of them is a great deal to read for one field.
  const cwd = '"cwd":[[:space:]]*"[^"]*"';
  const find = [sessions(), "-name", "*.jsonl", "-mtime", `-${days}`, "-exec", "grep", "-ho", cwd, "{}", "+"];
  const said = new Set(run("find", find, "/").out.split("\n").filter(Boolean));
  return [...said].flatMap((field) => {
    try {
      return [JSON.parse(`{${field}}`).cwd as string];
    } catch {
      return [];
    }
  });
}

type Part = { type?: string; text?: string; name?: string; input?: Record<string, unknown> };
type Content = string | Part[] | undefined;
/** A line of its log. */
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

/** What it writes in the user's name. */
const BY_MACHINE =
  /^\s*<(?:local-command|system-reminder|task-notification|user-prompt-submit-hook|bash-stdout|bash-stderr)/;

/** What the user typed, a slash command as its name and arguments; nothing for a line that isn't theirs. */
function promptOf(entry: Entry): string {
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
  return `${command} ${/<command-args>([\s\S]*)<\/command-args>/.exec(said)?.[1] ?? ""}`;
}

const textIn = (value: unknown) => (isText(value) ? value : "");
function toolRun({ name = "", input = {} }: Part): string {
  if (name === "Skill") return `Skill(${textIn(input.skill)})`;
  if (name === "Agent" || name === "Task")
    return `${name}(${textIn(input.subagent_type) || "default"}: ${textIn(input.description)})`;
  return name === "Bash" ? `Bash(${clip(textIn(input.command), 160)})` : name;
}

function read(log: string, _: Places, isIn?: (moment: string) => boolean): Session | undefined {
  const all = stepsIn<Entry>(log);
  const entries = all.filter(
    ({ isSidechain, timestamp }) => !isSidechain && (!isIn || (isText(timestamp) && isIn(timestamp))),
  );
  const placed = entries.filter((entry) => entry.cwd);
  const isWork = ({ cwd = "" }: Entry) => cwd !== "" && !isTemp(cwd);
  // One that had moved to a temp folder by the day before is told by where it was till then.
  const last = placed.findLast(isWork) ?? all.findLast((entry) => !entry.isSidechain && isWork(entry));
  if (placed.length && !last) return undefined;
  const { cwd = "", gitBranch = "no branch" } = last ?? {};
  const turns = entries.flatMap((entry): Turn[] => {
    const content = entry.message?.content;
    if (entry.type === "assistant") {
      const calls = partsOf(content).filter(({ type }) => type === "tool_use");
      return [{ who: "CLAUDE", text: textOf(content), tools: calls.map(toolRun) }];
    }
    const text = promptOf(entry);
    return text ? [{ who: "USER", text, tools: [] }] : [];
  });
  const prompts = turns.filter(({ who }) => who === "USER").map(({ text }) => clip(text, 300));
  if (!prompts.length) return undefined;
  const calls = entries.flatMap(({ type, message }) => (type === "assistant" ? partsOf(message?.content) : []));
  return {
    start: entries.find(({ timestamp }) => timestamp)?.timestamp ?? "",
    folders: cwd ? [cwd] : [],
    label: `${cwd || "?"} (${gitBranch})`,
    title: all.findLast(({ type }) => type === "ai-title")?.aiTitle,
    prs: entries.flatMap(({ type, prUrl }) => (type === "pr-link" && prUrl) || []),
    skills: calls
      .flatMap(({ type, name, input }) => (type === "tool_use" && name === "Skill" ? (input?.skill ?? []) : []))
      .filter(isText),
    typed: prompts.flatMap((prompt) => /^\/([^ /]+:[^ ]+|daily)(?: |$)/.exec(prompt)?.[1] ?? []),
    turns,
  };
}

export const claude: Cli = {
  command: "claude",
  title: "Claude Code",
  variable: "CLAUDECODE",
  folder,
  plugins: () => join(folder(), "plugins/cache"),
  instructions: () => join(folder(), "CLAUDE.md"),
  settings: () => join(folder(), "settings.json"),
  letsRun,
  letsWrite: (folder) => `Edit(/${folder}/**)`,
  more,
  own: () => [folder()],
  sessions,
  logs: () =>
    readdirSync(sessions(), { recursive: true, encoding: "utf8" })
      .filter((path) => path.endsWith(".jsonl"))
      .map((path) => join(sessions(), path)),
  workedIn,
  read,
};
