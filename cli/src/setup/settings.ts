import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { attemptAt, type Caller, claudeFolder, folderAt, quote, Refused, run } from "../shell.ts";

// The user's Claude Code settings as they'd become. Nothing here writes them: Claude Code guards that file, so the
// change is shown, and the one write is a plain copy it can see.

/** `vault`: the knowledge vault to give access to; `statusLine`: whether they want the plugin's. */
export type Wanted = { vault: string | undefined; statusLine: boolean };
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

/** Copies the status line there, unless a file is: once copied, it's the user's. */
export function copyStatusLine(): string {
  const copy = copyOfLine();
  if (existsSync(copy)) return `${copy} is there already, and stays as it is`;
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

/**
 * Lets a write in the vault go ahead without a prompt: the folder, edits in it, and `wbc vault`, which changes nothing
 * outside it, and no other `wbc` command. The rule names `wbc` as skills run it, links in its path kept, an installed
 * plugin's version as `*`, so an update needs no new one. Never the ":*" form, which reads a * in the path as it is.
 * The rules an older version wrote for the scripts `wbc vault` replaced go, since nothing runs those any more.
 */
function allowVault(settings: Settings, wbc: string, vault: string): void {
  const root = dirname(dirname(wbc));
  const isInstalled = /\/plugins\/cache\/[^/]+\/[^/]+\/[^/]+$/.test(root);
  const own = `Bash(${isInstalled ? join(dirname(root), "*") : root}/bin/`;
  const isOld = (rule: unknown) =>
    typeof rule === "string" &&
    rule.startsWith(own) &&
    /^(?:vault-[a-z-]+|record-dir|repo-name)\.sh(?: \*)?\)$/.test(rule.slice(own.length));
  settings.permissions ??= {};
  const { permissions } = settings;
  const withAll = (list: unknown[], ...more: string[]) => [...list, ...more.filter((one) => !list.includes(one))];
  permissions.additionalDirectories = withAll(permissions.additionalDirectories ?? [], vault);
  const kept = (permissions.allow ?? []).filter((rule) => !isOld(rule));
  permissions.allow = withAll(kept, `Edit(/${vault}/**)`, `${own}wbc vault *)`);
}

/**
 * The user's settings with fork mode off, so a skill can wait for the helpers it starts, and what else was asked for: the
 * change, and the copy that makes it. A value that's there, theirs or an earlier run's, stays, a status line included.
 */
export function settingsSaid({ wbc, cwd }: Caller, { vault, statusLine }: Wanted): string {
  const file = join(claudeFolder(), "settings.json");
  const { text, settings } = settingsIn(file);
  const before = JSON.stringify(settings);
  if (vault !== undefined) allowVault(settings, wbc, placeOf(folderAt(cwd, vault)));
  settings.env ??= {};
  settings.env[FORK] ??= "0";
  const notes: string[] = [];
  if (settings.statusLine === undefined && statusLine) {
    const copy = copyOfLine();
    settings.statusLine = { type: "command", command: `node ${quote(copy)}`, padding: 0, refreshInterval: 60 };
    if (!existsSync(copy)) notes.push(`new file: ${copy}, the plugin's status line`);
  } else if (settings.statusLine === undefined) notes.push("no status line is set");
  if (JSON.stringify(settings) === before) return [...notes, `nothing to change in ${file}`].join("\n");

  const [, indent = "  "] = /^([ \t]+)"/m.exec(text) ?? [];
  const next = join(mkdtempSync(join(tmpdir(), "wbc.")), "settings.json");
  writeFileSync(next, `${JSON.stringify(settings, null, indent)}\n`);
  const { out } = run("diff", ["-u", "-L", file, "-L", "as it would be", text ? file : "/dev/null", next], cwd);
  return [...notes, `once they've agreed: cp ${quote(next)} ${quote(file)}`, "", out.trimEnd()].join("\n");
}
