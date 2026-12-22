import { type Caller, onPath } from "../shell.ts";
import { notesIn, readNote } from "../vault/files.ts";
import { nowLines } from "../vault/lines.ts";
import { vaultIfSet } from "../vault/root.ts";
import { CLIS, runningIn } from "./pick.ts";

/** Each AI tool's entry in the vault, by its command: a topic hub whose `cli` that is. */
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
