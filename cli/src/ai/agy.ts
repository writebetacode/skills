import { readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { run } from "../shell.ts";
import { clip, isFolder, isTemp, isText, isUnder, stepsIn } from "./log.ts";
import type { Cli, Places, Session, Turn } from "./types.ts";

/** The Antigravity CLI's own folder. Its instructions and plugins sit beside it, shared with Antigravity's app. */
const folder = () => process.env.ANTIGRAVITY_CONFIG_DIR || join(homedir(), ".gemini/antigravity-cli");
const shared = () => join(homedir(), ".gemini/config");
const sessions = () => join(folder(), "brain");
const LOG = ".system_generated/logs/transcript.jsonl";

type Call = { name?: string; args?: Record<string, unknown> };
/** A line of its log. */
type Step = {
  type?: string;
  source?: string;
  created_at?: string;
  content?: unknown;
  model?: unknown;
  tool_calls?: Call[];
};
const isUsers = ({ type, source = "USER_EXPLICIT" }: Step) => type === "USER_INPUT" && source === "USER_EXPLICIT";
const isModels = ({ type }: Step) => type === "PLANNER_RESPONSE";
const callsIn = (steps: Step[]) => steps.filter(isModels).flatMap(({ tool_calls = [] }) => tool_calls);

/** A tool's argument, which it writes as JSON in a string. */
function unwrapped(argument: unknown): string[] {
  if (typeof argument !== "string") return [];
  try {
    const inside = JSON.parse(argument);
    return typeof inside === "string" ? [inside] : [];
  } catch {
    return [argument];
  }
}
/** The paths its calls named, which is all it says of where it worked. */
const touchedBy = (calls: Call[]) => calls.flatMap(({ args = {} }) => [args.Path, args.Cwd].flatMap(unwrapped));
/** A path's folder: itself, or the one it's in. */
const folderOf = (path: string) => [path, dirname(path)].find(isFolder) ?? [];

/** The folders its sessions touched, a session no one typed in left out. */
function workedIn(days: number, { own, vault }: Places): string[] {
  const logs = ["-path", `*/${LOG}`, "-mtime", `-${days}`];
  const files = run("find", [sessions(), "-maxdepth", "4", ...logs], "/")
    .out.split("\n")
    .filter(Boolean);
  const paths = files.flatMap((file) => {
    const steps = stepsIn<Step>(file);
    return steps.some(isUsers) ? touchedBy(callsIn(steps)) : [];
  });
  return [...new Set(paths)]
    .filter((path) => ![...own, ...(vault ? [vault] : [])].some((folder) => isUnder(path, folder)))
    .flatMap(folderOf);
}

/** What the user asked for in a step; nothing for one that isn't theirs. */
function requestOf(step: Step): string {
  const { content } = step;
  if (!isUsers(step) || !isText(content)) return "";
  if (!content.includes("<USER_REQUEST>")) return content;
  return content.replace(/[\s\S]*<USER_REQUEST>\s*/, "").replace(/\s*<\/USER_REQUEST>[\s\S]*/, "");
}

/**
 * Where a session worked, by the paths its calls named: the repos, else the folder, and what to call it. The tools' own
 * folders and the vault are never where one works. Nothing for one only in temp folders.
 */
function placed(calls: Call[], { own, vault, repoOf }: Places): { folders: string[]; label: string } | undefined {
  const touched = touchedBy(calls);
  const isVaults = (path: string) => vault !== undefined && isUnder(path, vault);
  const worked = touched.filter((path) => !isVaults(path) && !own.some((folder) => isUnder(path, folder)));
  const paths = [...new Set(worked)].filter((path) => !isTemp(path)).sort();
  if (!touched.some(isVaults) && worked.length && !paths.length) return undefined;
  const folders = paths.flatMap(folderOf);
  const repos = [...new Set(folders.flatMap((folder) => repoOf(folder) ?? []))];
  const label = repos[0] ?? folders[0] ?? (touched.some(isVaults) ? vault : undefined) ?? "?";
  return { folders: repos.length ? repos : folders.slice(0, 1), label };
}

function toolRun({ name = "", args = {} }: Call): string {
  const [command = ""] = unwrapped(args.CommandLine);
  const [path = ""] = unwrapped(args.Path);
  if (name === "run_command") return `${name}(${clip(command, 160)})`;
  if (["read_file", "write_file", "edit_file"].includes(name)) return `${name}(${clip(path, 160)})`;
  if (name !== "invoke_subagent") return name;
  return `${name}(${unwrapped(args.TypeName)[0] ?? "default"}: ${unwrapped(args.Role)[0] ?? ""})`;
}

function read(log: string, places: Places, isIn?: (moment: string) => boolean): Session | undefined {
  const steps = stepsIn<Step>(log).filter(({ created_at }) => !isIn || (isText(created_at) && isIn(created_at)));
  const turns = steps.flatMap((step): Turn[] => {
    if (isModels(step)) {
      const text = isText(step.content) ? step.content : "";
      return [{ who: "MODEL", text, tools: (step.tool_calls ?? []).map(toolRun) }];
    }
    const text = requestOf(step);
    return text ? [{ who: "USER", text, tools: [] }] : [];
  });
  if (!turns.some(({ who }) => who === "USER")) return undefined;
  const calls = callsIn(steps);
  const at = placed(calls, places);
  if (!at) return undefined;

  const isSkills = (path: string) =>
    places.own.some((folder) => isUnder(path, folder)) || path.includes("/.claude/skills/");
  const model = steps.filter(isModels).map((step) => step.model);
  return {
    start: steps.find(({ created_at }) => created_at)?.created_at ?? "",
    folders: at.folders,
    label: `${at.label} (${model.findLast(isText) ?? "antigravity"})`,
    prs: [],
    // It opens a skill's file to run it.
    skills: calls
      .filter(({ name }) => name === "read_file")
      .flatMap(({ args = {} }) => unwrapped(args.Path))
      .flatMap((path) => (isSkills(path) && /\/skills\/([^/]+)\/SKILL\.md$/.exec(path)?.[1]) || []),
    typed: [],
    turns,
  };
}

export const agy: Cli = {
  command: "agy",
  title: "Antigravity CLI",
  variable: "ANTIGRAVITY_CONVERSATION_ID",
  folder,
  plugins: () => join(shared(), "plugins/wbc"),
  instructions: () => join(shared(), "AGENTS.md"),
  settings: () => join(folder(), "settings.json"),
  // A rule matches by whole words from the start, whatever follows, and its plugins' path holds no version.
  letsRun: (wbc, run) => `command(${dirname(wbc)}/${run.replace(/ \*$/, "")})`,
  letsWrite: (folder) => `write_file(${folder})`,
  own: () => [folder(), shared()],
  sessions,
  logs: () => readdirSync(sessions()).map((id) => join(sessions(), id, LOG)),
  workedIn,
  read,
};
