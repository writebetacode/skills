import { type Caller, onPath } from "../shell.ts";
import { nowLines } from "../vault/lines.ts";
import { vaultIfSet } from "../vault/root.ts";
import { CLIS, entriesIn, runningIn } from "./pick.ts";

/**
 * The AI tools set up on this machine, each with all its entry says of it now, however it's worded, the one this runs in
 * first. A vault may sync to a machine without that tool, so one not here is left out.
 */
export function listed(caller: Caller): string {
  const own = runningIn(caller);
  const entries = entriesIn(vaultIfSet());
  const lines = [...CLIS]
    .sort((a, b) => Number(b === own) - Number(a === own))
    .flatMap((cli) => {
      const entry = entries.get(cli.command);
      const known = entry && nowLines(entry.body).map(({ text }) => `  ${text}`);
      const said = `${cli.command}: ${cli.title}`;
      if (cli === own) return [`${said} (this one${known ? "" : ", not set up"})`, ...(known ?? [])];
      return known && onPath(cli.command) ? [said, ...known] : [];
    });
  return lines.join("\n") || "no AI tool is set up: /wbc:setup, run in one, does it";
}
