import { readFileSync } from "node:fs";
import { layOut } from "./setup/layout.ts";
import { addLines } from "./setup/lines.ts";
import { copyStatusLine, settingsSaid } from "./setup/settings.ts";
import { type Command, command, flag, text } from "./usage.ts";

export const SETUP: Record<string, Command> = {
  "setup lines": command({
    usage: "setup lines <file> '<heading>' < <lines>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [file = "", heading = ""] }) =>
      addLines(cwd, file, heading, readFileSync(0, "utf8").split("\n")),
  }),
  "setup settings": command({
    usage: "setup settings [--vault <vault>] [--status-line] [--merges]",
    options: { vault: text, "status-line": flag, merges: flag },
    run: (caller, { flags: { vault, "status-line": statusLine, merges } }) =>
      settingsSaid(caller, { vault, statusLine, merges }),
  }),
  "setup status-line": command({
    usage: "setup status-line [--write]",
    options: { write: flag },
    run: (_, { flags }) => copyStatusLine(flags.write),
  }),
  "setup layout": command({
    usage: "setup layout <vault> [--obsidian] [--write]",
    options: { obsidian: flag, write: flag },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [vault = ""], flags }) => layOut(cwd, vault, flags),
  }),
};
