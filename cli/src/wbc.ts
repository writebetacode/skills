import { find, usage } from "./commands.ts";
import { type Caller, Refused } from "./shell.ts";
import { UsageError } from "./usage.ts";

export type Answer = { status: 0 | 1 | 2; stdout: string; stderr: string };

/** What wbc answers a command line with: 0 done, 1 refused and why, 2 wrong usage. */
export function wbc(caller: Caller, args: string[]): Answer {
  try {
    const found = find(args);
    if (!found)
      throw new UsageError(args.length ? `there's no \`wbc ${args.slice(0, 2).join(" ")}\`` : "say what to do");
    const said = found.command.run(caller, found.command.read(found.rest));
    return { status: 0, stdout: said && `${said}\n`, stderr: "" };
  } catch (error) {
    if (error instanceof UsageError) return { status: 2, stdout: "", stderr: `${error.message}\n${usage(args)}\n` };
    if (error instanceof Refused) return { status: 1, stdout: "", stderr: `${error.message}\n` };
    throw error;
  }
}
