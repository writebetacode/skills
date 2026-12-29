import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { claude } from "../ai/claude.ts";
import { CLIS, runningIn } from "../ai/pick.ts";
import { folderAt, onPath, Refused } from "../shell.ts";
import { inCode } from "./edit.ts";
import { linesIn } from "./text.ts";

/** What your global instructions say of the vault: `folder` is undefined when it names one that can't be reached. */
type Named = { given: string; folder: string | undefined; tool: boolean; conf: string };

/** A folder's place on disk, or nothing when it isn't one that can be read: gone, unplugged or off limits. */
function reachable(path: string): string | undefined {
  try {
    accessSync(path, constants.R_OK | constants.X_OK);
    return statSync(path).isDirectory() ? realpathSync(path) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The lines under a `##` heading of the user's global instructions, and the file they're in: those of the AI tool this
 * runs in, else of the first that has the heading, so what was set up in one holds in the other; no lines when none has.
 */
export function globalSection(heading: string): { conf: string; lines: string[] | undefined } {
  const own = runningIn() ?? claude;
  const from = [own, ...CLIS].find((cli) => sectionIn(cli.instructions(), heading)) ?? own;
  const conf = from.instructions();
  return { conf, lines: sectionIn(conf, heading) };
}

/**
 * The lines under a `##` heading of a file, up to the next `#` or `##`, or nothing when it has no such heading. One in a
 * code block is an example, not a heading.
 */
export function sectionIn(conf: string, heading: string): string[] | undefined {
  const { lines } = linesIn(statSync(conf, { throwIfNoEntry: false }) ? readFileSync(conf, "utf8") : "");
  const code = inCode(lines, lines.length);
  let found: string[] | undefined;
  let inside = false;
  for (const [i, line] of lines.entries()) {
    if (!code[i] && /^##? /.test(line)) {
      inside = line.startsWith("## ") && line.slice(3).trim() === heading;
      if (inside) found ??= [];
    } else if (inside) found?.push(line);
  }
  return found;
}

/**
 * The "- Knowledge: <path>" line under "## Vault", its path up to a trailing "(…)", "~" or a relative path read from the
 * home folder; nothing when no vault is set. `tool`: the brackets say its command-line tool is on.
 */
function named(): Named | undefined {
  const { conf, lines } = globalSection("Vault");
  for (const line of lines ?? []) {
    const [, value] = /^- Knowledge:\s*(.*?)\s*$/.exec(line) ?? [];
    if (!value) continue;
    const whole = folderAt(homedir(), value);
    // The brackets may be the folder's own: ~/Notes (work).
    const path = reachable(whole) ? whole : folderAt(homedir(), value.replace(/\s*\([^()]*\)$/, ""));
    return { given: path, folder: reachable(path), tool: /\(.*command-line tool.*\)/.test(value), conf };
  }
  return undefined;
}

/** The vault's folder, or nothing when none is set or it can't be reached. */
export const vaultFolder = (): string | undefined => named()?.folder;

/** The vault's folder, or nothing when none is set; one that can't be reached is refused. */
export const vaultIfSet = (): string | undefined => (named() ? vaultOrRefuse() : undefined);

/** The vault's folder, refusing with a way forward: none set is told apart from one that can't be reached. */
export function vaultOrRefuse(): string {
  const vault = named();
  if (!vault) throw new Refused("no knowledge vault set: /wbc:setup makes one");
  if (!vault.folder)
    throw new Refused(`the knowledge vault ${vault.given}, named in ${vault.conf}, isn't a folder that can be reached`);
  return vault.folder;
}

/** Whether notes go through Obsidian's own command-line tool: the vault's line says it's on, and it's installed. */
export function usesObsidian(): boolean {
  const vault = named();
  return Boolean(vault?.folder && vault.tool) && onPath("obsidian");
}
