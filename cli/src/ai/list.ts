import { type Caller, onPath } from "../shell.ts";
import { nowLines } from "../vault/lines.ts";
import { vaultIfSet } from "../vault/root.ts";
import { CLIS, entriesIn, runningIn } from "./pick.ts";

/**
 * The AI tools set up on this machine, each with what it's good at, the one this runs in first. A vault may sync to a
 * machine without that tool, so one not here is left out.
 */
export function listed(caller: Caller): string {
  const own = runningIn(caller);
  const entries = entriesIn(vaultIfSet());
  const lines = [...CLIS]
    .sort((a, b) => Number(b === own) - Number(a === own))
    .flatMap((cli) => {
      const entry = entries.get(cli.command);
      const good = entry && nowLines(entry.body).flatMap(({ text }) => (/^- Good at\b/.test(text) ? `  ${text}` : []));
      const said = `${cli.command}: ${cli.title}`;
      if (cli === own) return [`${said} (this one${good ? "" : ", not set up"})`, ...(good ?? [])];
      return good && onPath(cli.command) ? [said, ...good] : [];
    });
  return lines.join("\n") || "no AI tool is set up: /wbc:setup, run in one, does it";
}
