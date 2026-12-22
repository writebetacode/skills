import { join } from "node:path";
import { type Caller, PLUGIN, placeOf, Refused } from "../shell.ts";
import { notesIn, readNote } from "../vault/files.ts";
import { agy } from "./agy.ts";
import { claude } from "./claude.ts";
import { isFolder } from "./log.ts";
import type { Cli } from "./types.ts";

/** The AI tools the plugin knows. */
export const CLIS: Cli[] = [claude, agy];

/**
 * The one `wbc` runs in, or nothing in a plain shell or a tool it doesn't know. One opened from the other's shell has
 * both their variables, so there it goes by whose copy of the plugin this is.
 */
export function runningIn({ wbc }: Pick<Caller, "wbc"> = { wbc: join(PLUGIN, "bin/wbc") }): Cli | undefined {
  const [only, another] = CLIS.filter(({ variable }) => process.env[variable]);
  return another ? CLIS.find(({ plugins }) => placeOf(wbc).startsWith(`${placeOf(plugins())}/`)) : only;
}

/** The same for setup, which changes what one tool keeps: refused where there's none. */
export function setUpIn(caller: Caller): Cli {
  const cli = runningIn(caller);
  if (cli) return cli;
  const known = CLIS.map(({ title }) => title).join(" and ");
  throw new Refused(`setup works in ${known}, and this is neither that wbc can tell, so nothing was changed`);
}

/** The entry in the vault of each AI tool set up, by its command: a topic hub whose `cli` that is. */
export function entriesIn(vault: string | undefined): Map<string, { path: string; body: string[] }> {
  const entries = (vault ? notesIn(vault) : []).flatMap((path) => {
    const { properties, body } = readNote(path);
    const [command] = properties.cli ?? [];
    const isEntry = command && properties.type?.[0] === "topic" && properties.status?.[0] !== "replaced";
    return isEntry ? [[command, { path, body }] as const] : [];
  });
  return new Map(entries);
}

/**
 * The AI tools whose sessions count, those set up, or each before any is; and those left out that have sessions here.
 * Whether one is installed is never asked: it may be gone, or off this shell's PATH, with a week of work in it.
 */
export function counted(vault: string | undefined): { counts: Cli[]; leftOut: Cli[] } {
  const entries = entriesIn(vault);
  const setUp = CLIS.filter(({ command }) => entries.has(command));
  const counts = setUp.length ? setUp : CLIS;
  return { counts, leftOut: CLIS.filter((cli) => !counts.includes(cli) && isFolder(cli.sessions())) };
}
