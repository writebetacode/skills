import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { claude } from "../ai/claude.ts";
import { setUpIn } from "../ai/pick.ts";
import type { Cli, Settings } from "../ai/types.ts";
import { attemptAt, type Caller, folderAt, placeOf, quote, Refused, run } from "../shell.ts";

// The user's settings of the AI tool this runs in, as they'd become. Nothing here writes them: the tool guards that file,
// so the change is shown, and the one write is a plain copy it can see. What a rule looks like is in the tool's own file
// under ai/.

/**
 * `vault`: the knowledge vault to give access to; `statusLine`: whether they want the plugin's; `merges`: whether the
 * skills' merges and releases may go ahead without the tool stopping them.
 */
export type Wanted = { vault: string | undefined; statusLine: boolean; merges: boolean };

/** Refused in any tool but Claude Code. */
function needsClaude(cli: Cli): void {
  if (cli !== claude)
    throw new Refused(`the status line reads what only Claude Code hands it, so there's none for ${cli.title}`);
}

/**
 * Where the plugin's status line is copied to: a plugin can't set one, and its own folder changes with each version.
 * `wbc-` keeps it off a status line of the user's own.
 */
const copyOfLine = () => join(claude.folder(), "wbc-statusline.mts");

/**
 * What copying the status line there would do, and with `write` does it. A file that's there stays: once copied, it's
 * the user's.
 */
export function copyStatusLine(caller: Caller, write: boolean): string {
  needsClaude(setUpIn(caller));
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

/** The list, and each of the others it lacks after it, once. */
const withAll = (list: unknown[], ...more: string[]): unknown[] => [
  ...list,
  ...new Set(more.filter((one) => !list.includes(one))),
];

/**
 * The `wbc` commands that merge and release, the only ones `--merges` allows. `pr merge` is run with nothing after it
 * too, which its " *" rule doesn't match in Claude Code while the version is a `*` as well; the others always name a
 * branch or version.
 */
const MERGES = ["pr merge", "pr merge *", "branch prune *", "release tag *", "release publish *"];

/**
 * Lets a write in the vault go ahead without a prompt: edits in it, and `wbc vault`, which changes nothing outside it.
 * The rules an older version wrote for the scripts `wbc vault` replaced go, since nothing runs those any more.
 */
function allowVault(settings: Settings, cli: Cli, wbc: string, vault: string): void {
  const own = cli.letsRun(wbc, "").slice(0, -1);
  const isOld = (rule: unknown) =>
    typeof rule === "string" &&
    rule.startsWith(own) &&
    /^(?:vault-[a-z-]+|record-dir|repo-name)\.sh(?: \*)?\)$/.test(rule.slice(own.length));
  const kept = (settings.permissions?.allow ?? []).filter((rule) => !isOld(rule));
  const allow = withAll(kept, cli.letsWrite(vault), cli.letsRun(wbc, "wbc vault *"));
  settings.permissions = { ...settings.permissions, allow };
}

/** Settings as text, in the file's own indent and with the characters it escapes escaped, as a tool in Go writes them. */
function written(settings: Settings, text: string): string {
  const [, indent = "  "] = /^([ \t]+)"/m.exec(text) ?? [];
  const said = `${JSON.stringify(settings, null, indent)}\n`;
  if (!/\\u00(?:26|3c|3e)/i.test(text)) return said;
  return said.replaceAll(/[&<>]/g, (one) => `\\u00${one.charCodeAt(0).toString(16)}`);
}

/**
 * The user's settings with what the tool needs and what was asked for: the change, and the copy that makes it. A value
 * that's there, theirs or an earlier run's, stays, a status line included.
 */
export function settingsSaid(caller: Caller, { vault, statusLine, merges }: Wanted): string {
  const { wbc, cwd } = caller;
  const cli = setUpIn(caller);
  if (statusLine) needsClaude(cli);
  const file = cli.settings();
  const { text, settings } = settingsIn(file);
  const before = JSON.stringify(settings);
  const folder = vault === undefined ? undefined : placeOf(folderAt(cwd, vault));
  if (folder !== undefined) allowVault(settings, cli, wbc, folder);
  const allowed = settings.permissions?.allow ?? [];
  const withMerges = withAll(allowed, ...MERGES.map((words) => cli.letsRun(wbc, `wbc ${words}`)));
  if (merges) settings.permissions = { ...settings.permissions, allow: withMerges };
  cli.more?.(settings, folder);
  const notes: string[] = [];
  if (settings.statusLine === undefined && statusLine) {
    const copy = copyOfLine();
    settings.statusLine = { type: "command", command: `node ${quote(copy)}`, padding: 0, refreshInterval: 60 };
    if (!existsSync(copy)) notes.push(`new file: ${copy}, the plugin's status line`);
  } else if (settings.statusLine === undefined && cli === claude) notes.push("no status line is set");
  if (!merges && withMerges.length > allowed.length) notes.push("merges and releases aren't allowed yet");
  if (JSON.stringify(settings) === before) return [...notes, `nothing to change in ${file}`].join("\n");

  const next = join(mkdtempSync(join(tmpdir(), "wbc.")), "settings.json");
  writeFileSync(next, written(settings, text));
  const { out } = run("diff", ["-u", "-L", file, "-L", "as it would be", text ? file : "/dev/null", next], cwd);
  return [...notes, `once they've agreed: cp ${quote(next)} ${quote(file)}`, "", out.trimEnd()].join("\n");
}
