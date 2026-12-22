import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { attemptAt, type Caller, claudeFolder, folderAt, quote, Refused, run } from "../shell.ts";

// The user's Claude Code settings as they'd become. Nothing here writes them: Claude Code guards that file, so the
// change is shown, and the one write is a plain copy it can see.

/**
 * `vault`: the knowledge vault to give access to; `statusLine`: whether they want the plugin's; `merges`: whether the
 * skills' merges and releases may go ahead without Claude Code stopping them.
 */
export type Wanted = { vault: string | undefined; statusLine: boolean; merges: boolean };
type Settings = {
  env?: Record<string, unknown>;
  permissions?: { allow?: unknown[]; additionalDirectories?: unknown[] };
  statusLine?: unknown;
};

const FORK = "CLAUDE_CODE_FORK_SUBAGENT";

/**
 * Where the plugin's status line is copied to: a plugin can't set one, and its own folder changes with each version.
 * `wbc-` keeps it off a status line of the user's own.
 */
const copyOfLine = () => join(claudeFolder(), "wbc-statusline.mts");

/**
 * What copying the status line there would do, and with `write` does it. A file that's there stays: once copied, it's
 * the user's.
 */
export function copyStatusLine(write: boolean): string {
  const copy = copyOfLine();
  if (existsSync(copy)) return `${copy} is there already, and stays as it is`;
  if (!write) return `add ${copy}: --write adds it`;
  attemptAt(copy, () => {
    mkdirSync(dirname(copy), { recursive: true });
    copyFileSync(join(import.meta.dirname, "statusline.mts"), copy);
  });
  return `made ${copy}`;
}

/** The settings there are; {} when there's no file yet, or an empty one. */
function settingsIn(file: string): { text: string; settings: Settings } {
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  let settings: unknown = {};
  try {
    if (text.trim()) settings = JSON.parse(text);
  } catch {
    settings = undefined;
  }
  if (!settings || typeof settings !== "object" || Array.isArray(settings))
    throw new Refused(`${file} isn't a JSON object, so nothing can be added to it: it has to be fixed first`);
  return { text, settings };
}

/** Where a folder is, or will be once it's made: its nearest folder that's there, links seen through, and the rest. */
const placeOf = (path: string): string =>
  existsSync(path) ? realpathSync(path) : join(placeOf(dirname(path)), basename(path));

/** The list, and each of the others it lacks after it. */
const withAll = (list: unknown[], ...more: string[]) => [...list, ...more.filter((one) => !list.includes(one))];

/**
 * How a rule for one of the plugin's commands starts: its folder as skills run it, links in its path kept, an installed
 * plugin's version as `*`, so an update needs no new rule. Never the ":*" form, which reads a * in the path as it is.
 */
function ruleStart(wbc: string): string {
  const root = dirname(dirname(wbc));
  const isInstalled = /\/plugins\/cache\/[^/]+\/[^/]+\/[^/]+$/.test(root);
  return `Bash(${isInstalled ? join(dirname(root), "*") : root}/bin/`;
}

/**
 * The `wbc` commands that merge and release, the only ones `--merges` allows. `pr merge` is run with nothing after it
 * too, which its " *" rule doesn't match while the version is a `*` as well; the others always name a branch or version.
 */
const MERGES = ["pr merge", "pr merge *", "branch prune *", "release tag *", "release publish *"];

/**
 * Lets a write in the vault go ahead without a prompt: the folder, edits in it, and `wbc vault`, which changes nothing
 * outside it. The rules an older version wrote for the scripts `wbc vault` replaced go, since nothing runs those any more.
 */
function allowVault(settings: Settings, own: string, vault: string): void {
  const isOld = (rule: unknown) =>
    typeof rule === "string" &&
    rule.startsWith(own) &&
    /^(?:vault-[a-z-]+|record-dir|repo-name)\.sh(?: \*)?\)$/.test(rule.slice(own.length));
  settings.permissions ??= {};
  const { permissions } = settings;
  permissions.additionalDirectories = withAll(permissions.additionalDirectories ?? [], vault);
  const kept = (permissions.allow ?? []).filter((rule) => !isOld(rule));
  permissions.allow = withAll(kept, `Edit(/${vault}/**)`, `${own}wbc vault *)`);
}

/**
 * The user's settings with fork mode off, so a skill can wait for the helpers it starts, and what else was asked for: the
 * change, and the copy that makes it. A value that's there, theirs or an earlier run's, stays, a status line included.
 */
export function settingsSaid({ wbc, cwd }: Caller, { vault, statusLine, merges }: Wanted): string {
  const file = join(claudeFolder(), "settings.json");
  const { text, settings } = settingsIn(file);
  const before = JSON.stringify(settings);
  const own = ruleStart(wbc);
  if (vault !== undefined) allowVault(settings, own, placeOf(folderAt(cwd, vault)));
  const allowed = settings.permissions?.allow ?? [];
  const withMerges = withAll(allowed, ...MERGES.map((rule) => `${own}wbc ${rule})`));
  if (merges) settings.permissions = { ...settings.permissions, allow: withMerges };
  settings.env ??= {};
  settings.env[FORK] ??= "0";
  const notes: string[] = [];
  if (settings.statusLine === undefined && statusLine) {
    const copy = copyOfLine();
    settings.statusLine = { type: "command", command: `node ${quote(copy)}`, padding: 0, refreshInterval: 60 };
    if (!existsSync(copy)) notes.push(`new file: ${copy}, the plugin's status line`);
  } else if (settings.statusLine === undefined) notes.push("no status line is set");
  if (!merges && withMerges.length > allowed.length) notes.push("merges and releases aren't allowed yet");
  if (JSON.stringify(settings) === before) return [...notes, `nothing to change in ${file}`].join("\n");

  const [, indent = "  "] = /^([ \t]+)"/m.exec(text) ?? [];
  const next = join(mkdtempSync(join(tmpdir(), "wbc.")), "settings.json");
  writeFileSync(next, `${JSON.stringify(settings, null, indent)}\n`);
  const { out } = run("diff", ["-u", "-L", file, "-L", "as it would be", text ? file : "/dev/null", next], cwd);
  return [...notes, `once they've agreed: cp ${quote(next)} ${quote(file)}`, "", out.trimEnd()].join("\n");
}
