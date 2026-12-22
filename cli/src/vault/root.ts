import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { Refused, run } from "../shell.ts";

/** What your global CLAUDE.md says of the vault: `folder` is undefined when it names one that can't be reached. */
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

/** The lines under a `##` heading of the user's global CLAUDE.md, or nothing when it has no such heading. */
export function claudeSection(heading: string): { conf: string; lines: string[] | undefined } {
  const conf = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "CLAUDE.md");
  const text = statSync(conf, { throwIfNoEntry: false }) ? readFileSync(conf, "utf8") : "";
  let found: string[] | undefined;
  let inside = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) inside = line.slice(3).trim() === heading;
    if (inside && line.startsWith("## ")) found ??= [];
    else if (inside) found?.push(line);
  }
  return { conf, lines: found };
}

/**
 * The "- Knowledge: <path>" line under "## Vault", its path up to a trailing "(…)", "~" or a relative path read from the
 * home folder; nothing when no vault is set. `tool`: the brackets say its command-line tool is on.
 */
function named(): Named | undefined {
  const { conf, lines } = claudeSection("Vault");
  for (const line of lines ?? []) {
    const [, value] = /^- Knowledge:\s*(.*?)\s*$/.exec(line) ?? [];
    if (!value) continue;
    const given = value.replace(/\s*\([^()]*\)$/, "");
    const path = resolve(homedir(), given.replace(/^~(?=\/|$)/, homedir()));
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
  return Boolean(vault?.folder && vault.tool) && run("sh", ["-c", "command -v obsidian"], "/").code === 0;
}
