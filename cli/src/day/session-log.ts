import { statSync } from "node:fs";
import { isFolder } from "../ai/log.ts";
import { CLIS } from "../ai/pick.ts";
import type { Cli, Places, Session } from "../ai/types.ts";
import { mainCheckout } from "../repo/repo.ts";
import { Refused } from "../shell.ts";
import { vaultFolder } from "../vault/root.ts";

// The user's coding sessions, whichever AI tool each was in.

/** The AI tools with sessions here, refusing when none has any. */
export function withSessions(): Cli[] {
  const found = CLIS.filter(({ sessions }) => isFolder(sessions()));
  if (found.length) return found;
  throw new Refused(`no sessions folder: ${CLIS.map(({ sessions }) => sessions()).join(" or ")}`);
}

export const places = (): Places => ({
  own: CLIS.flatMap(({ own }) => own()),
  vault: vaultFolder(),
  repoOf: mainCheckout,
});

export type Logged = Session & { log: string };
/**
 * Each session written to since a moment, one left alone since holding nothing newer, or its part at the moments `isIn`
 * says yes to; and the logs that couldn't be read: gone, or off limits.
 */
export function sessionsSince(since: Date, isIn?: (moment: string) => boolean): { found: Logged[]; unread: string[] } {
  const around = places();
  const unread: string[] = [];
  const found = withSessions().flatMap((cli) =>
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
