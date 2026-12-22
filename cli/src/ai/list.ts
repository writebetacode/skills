import { type Caller, onPath } from "../shell.ts";
import { notesIn, readNote } from "../vault/files.ts";
import { nowLines } from "../vault/lines.ts";
import { vaultIfSet } from "../vault/root.ts";
import { CLIS, runningIn } from "./pick.ts";

/**
 * The AI tools set up on this machine, each with what it's good at, the one this runs in first. An entry is a topic hub
 * whose `cli` is the tool's command. A vault may sync to a machine without that tool, so one not here is left out.
 */
export function listed(caller: Caller): string {
  const own = runningIn(caller);
  const entries = new Map<string, string[]>();
  const vault = vaultIfSet();
  for (const path of vault ? notesIn(vault) : []) {
    const { properties, body } = readNote(path);
    const [command] = properties.cli ?? [];
    if (!command || properties.type?.[0] !== "topic" || properties.status?.[0] === "replaced") continue;
    const good = nowLines(body).flatMap(({ text }) => (/^- Good at\b/.test(text) ? `  ${text}` : []));
    entries.set(command, good);
  }
  const lines = [...CLIS]
    .sort((a, b) => Number(b === own) - Number(a === own))
    .flatMap((cli) => {
      const good = entries.get(cli.command);
      const said = `${cli.command}: ${cli.title}`;
      if (cli === own) return [`${said} (this one${good ? "" : ", not set up"})`, ...(good ?? [])];
      return good && onPath(cli.command) ? [said, ...good] : [];
    });
  return lines.join("\n") || "no AI tool is set up: /wbc:setup, run in one, does it";
}
