import { statSync } from "node:fs";
import { isFolder } from "../ai/log.ts";
import { CLIS, counted } from "../ai/pick.ts";
import type { Cli, Places, Session } from "../ai/types.ts";
import { mainCheckout } from "../repo/repo.ts";
import { Refused, triedTo } from "../shell.ts";
import { vaultFolder } from "../vault/root.ts";

// The user's coding sessions, whichever AI tool each was in.

/** The AI tools whose sessions are read, refusing when none of them has any here. */
export function withSessions(): Cli[] {
  const { counts } = counted(vaultFolder());
  const found = counts.filter(({ sessions }) => isFolder(sessions()));
  if (found.length) return found;
  throw new Refused(`no sessions folder: ${counts.map(({ sessions }) => sessions()).join(" or ")}`);
}

/** A line for each AI tool with sessions here that aren't read, so none goes missing quietly. */
export const leftOutSaid = (): string[] =>
  counted(vaultFolder()).leftOut.map(
    ({ title }) =>
      `${title} has sessions here that aren't counted, since it isn't set up: run /wbc:setup in it to add it`,
  );

export const places = (): Places => ({
  own: CLIS.flatMap(({ own }) => own()),
  vault: vaultFolder(),
  repoOf: mainCheckout,
});

export type Logged = Session & { log: string };
/**
 * Each session written to since a moment, one left alone since holding nothing newer, or its part at the moments `isIn`
 * says yes to; and the logs that couldn't be read: gone, or off limits. With none to read, it says who else has some.
 */
export function sessionsSince(since: Date, isIn?: (moment: string) => boolean): { found: Logged[]; unread: string[] } {
  let tools: Cli[] = [];
  const lost = triedTo(() => (tools = withSessions()));
  if (lost) throw new Refused([lost.message, ...leftOutSaid()].join("\n"));
  const around = places();
  const unread: string[] = [];
  const found = tools.flatMap((cli) =>
    cli.logs().flatMap((log) => {
      if ((statSync(log, { throwIfNoEntry: false })?.mtime ?? 0) <= since) return [];
      try {
        const session = cli.read(log, around, isIn);
        return session ? [{ ...session, log }] : [];
      } catch (error) {
        if (!(error instanceof Error && "code" in error)) throw error;
        unread.push(`(couldn't read ${log})`);
        return [];
      }
    }),
  );
  return { found, unread };
}
