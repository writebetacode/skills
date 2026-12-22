import { join } from "node:path";
import { type Caller, PLUGIN, placeOf } from "../shell.ts";
import { agy } from "./agy.ts";
import { claude } from "./claude.ts";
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
