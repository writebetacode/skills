import { readFileSync } from "node:fs";
import { join } from "node:path";
import { done } from "./done.ts";
import { next } from "./next.ts";
import { type Caller, PLUGIN, Refused } from "./shell.ts";
import { start } from "./start.ts";
import { parse, USAGE, UsageError } from "./usage.ts";

export type Answer = { status: 0 | 1 | 2; stdout: string; stderr: string };

/** What wbc answers a command line with: 0 done, 1 refused and why, 2 wrong usage. */
export function wbc(caller: Caller, args: string[]): Answer {
  try {
    return { status: 0, stdout: `${answer(caller, args)}\n`, stderr: "" };
  } catch (error) {
    if (error instanceof UsageError) return { status: 2, stdout: "", stderr: `${error.message}\n${USAGE}\n` };
    if (error instanceof Refused) return { status: 1, stdout: "", stderr: `${error.message}\n` };
    throw error;
  }
}

function answer(caller: Caller, args: string[]): string {
  const request = parse(args);
  switch (request.command) {
    case "version": {
      const { version } = JSON.parse(readFileSync(join(PLUGIN, ".claude-plugin/plugin.json"), "utf8"));
      return `wbc ${version} (Node ${process.version})`;
    }
    case "next":
      return next(caller, request.plan);
    case "start":
      return start(caller, request);
    case "done":
      return done(caller, request);
  }
}
