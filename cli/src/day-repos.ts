import { readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { mainCheckout, relatedRepos } from "./repo.ts";
import { Refused, run, triedTo } from "./shell.ts";
import { vaultFolder } from "./vault/root.ts";

// Where the user works: read from what their coding sessions leave behind, Claude Code's and Antigravity CLI's alike.

const isFolder = (path: string) => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
export const isUnder = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);
export const isTemp = (path: string) => /^(?:\/private)?\/(?:tmp|var\/folders)\//.test(path);

/** Where each tool keeps its own things, and its sessions among them. */
export function sessionFolders() {
  const claude = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
  const agy = process.env.ANTIGRAVITY_CONFIG_DIR || join(homedir(), ".gemini/antigravity-cli");
  const folders = { claude: join(claude, "projects"), agy: join(agy, "brain") };
  if (!isFolder(folders.claude) && !isFolder(folders.agy))
    throw new Refused(`no sessions folder: ${folders.claude} or ${folders.agy}`);
  return { ...folders, own: [agy, join(homedir(), ".gemini/config"), claude] };
}

/** The folders Claude Code's sessions ran in, those written to these past days. */
function claudeFolders(sessions: string, days: number): string[] {
  if (!isFolder(sessions)) return [];
  // grep, since a week of them is a great deal to read for one field.
  const cwd = '"cwd":[[:space:]]*"[^"]*"';
  const find = [sessions, "-name", "*.jsonl", "-mtime", `-${days}`, "-exec", "grep", "-ho", cwd, "{}", "+"];
  const said = new Set(run("find", find, "/").out.split("\n").filter(Boolean));
  return [...said].flatMap((field) => {
    try {
      return [JSON.parse(`{${field}}`).cwd as string];
    } catch {
      return [];
    }
  });
}

type Step = { type?: string; source?: string; tool_calls?: { args?: Record<string, unknown> }[] };
/** An Antigravity session's steps, a line each, one it broke off left out. */
export function stepsIn<T>(file: string): T[] {
  return readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line) => {
      try {
        const step = JSON.parse(line);
        return typeof step === "object" && step !== null ? [step as T] : [];
      } catch {
        return [];
      }
    });
}

/** The folders Antigravity's sessions touched, a session no one typed in left out. Its own are never where one works. */
function agyFolders(sessions: string, days: number, own: string[]): string[] {
  if (!isFolder(sessions)) return [];
  const logs = ["-path", "*/.system_generated/logs/transcript.jsonl", "-mtime", `-${days}`];
  const files = run("find", [sessions, "-maxdepth", "4", ...logs], "/")
    .out.split("\n")
    .filter(Boolean);
  const vault = vaultFolder();
  const paths = files.flatMap((file) => {
    const steps = stepsIn<Step>(file);
    const isTyped = steps.some(
      ({ type, source = "USER_EXPLICIT" }) => type === "USER_INPUT" && source === "USER_EXPLICIT",
    );
    if (!isTyped) return [];
    return steps
      .filter(({ type }) => type === "PLANNER_RESPONSE")
      .flatMap(({ tool_calls = [] }) =>
        tool_calls.flatMap(({ args = {} }) => [args.Path, args.Cwd].flatMap(unwrapped)),
      );
  });
  return [...new Set(paths)]
    .filter((path) => ![...own, ...(vault ? [vault] : [])].some((folder) => isUnder(path, folder)))
    .flatMap((path) => [path, dirname(path)].find(isFolder) ?? []);
}

/** A tool's argument, which Antigravity writes as JSON in a string. */
export function unwrapped(argument: unknown): string[] {
  if (typeof argument !== "string") return [];
  try {
    const inside = JSON.parse(argument);
    return typeof inside === "string" ? [inside] : [];
  } catch {
    return [argument];
  }
}

/**
 * The repos the user is active in, by their main checkouts: those of the folders their sessions ran in these past days,
 * temp folders aside, and the ones each lists under `## Related repos`.
 */
export function activeRepos(days = 7): string[] {
  const { claude, agy, own } = sessionFolders();
  const ran = [...claudeFolders(claude, days), ...agyFolders(agy, days, own)].filter((path) => !isTemp(path));
  const mains = (paths: string[]) => paths.flatMap((path) => mainCheckout(path) ?? []);
  const checkouts = [...new Set(mains([...new Set(ran)]))];
  const related = checkouts.flatMap((checkout) => {
    let paths: string[] = [];
    triedTo(() => (paths = relatedRepos(checkout).map(({ path }) => path)));
    return mains(paths);
  });
  return [...new Set([...checkouts, ...related])].sort();
}
