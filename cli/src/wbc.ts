import { find, usage } from "./commands.ts";
import { Asks, type Caller, Refused } from "./shell.ts";
import { REPORT, UsageError } from "./usage.ts";

/** 3 is bin/wbc's own, for a Node that's missing or too old. */
export type Answer = { status: 0 | 1 | 2 | 4; stdout: string; stderr: string };

/** The command a line asks for help with, if it does: `--help` or `-h` before any files, or `help` first. */
function helpFor(args: string[]): string[] | undefined {
  const files = args.indexOf("--");
  const own = files < 0 ? args : args.slice(0, files);
  const words = own.filter((arg) => arg !== "--help" && arg !== "-h");
  if (words[0] === "help") return words.slice(1);
  return words.length < own.length ? words : undefined;
}

/** What wbc answers a command line with: 0 done, 1 refused and why, 2 wrong usage, 4 a question for the user. */
export function wbc(caller: Caller, args: string[]): Answer {
  const asked = helpFor(args);
  if (asked) return { status: 0, stdout: `${usage(asked)}\n`, stderr: "" };
  try {
    const found = find(args);
    if (!found)
      throw new UsageError(args.length ? `there's no \`wbc ${args.slice(0, 2).join(" ")}\`` : "say what to do");
    const said = found.command.run(caller, found.command.read(found.rest));
    // Not in the output, which other commands and scripts read.
    return { status: 0, stdout: said && `${said}\n`, stderr: found.command.ends ? `${REPORT}\n` : "" };
  } catch (error) {
    if (error instanceof UsageError) return { status: 2, stdout: "", stderr: `${error.message}\n${usage(args)}\n` };
    if (error instanceof Asks) return { status: 4, stdout: `${error.message}\n`, stderr: "" };
    if (error instanceof Refused) return { status: 1, stdout: "", stderr: `${error.message}\n` };
    // A file or folder it can't read or write, which says which.
    if (error instanceof Error && "syscall" in error)
      return { status: 1, stdout: "", stderr: `couldn't finish: ${error.message.replace(/^[A-Z]+: /, "")}\n` };
    throw error;
  }
}
