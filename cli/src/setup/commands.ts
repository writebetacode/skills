import { readFileSync } from "node:fs";
import { type Command, command, flag, text } from "../usage.ts";
import { toolSaid } from "./cli.ts";
import { layOut } from "./layout.ts";
import { addLines } from "./lines.ts";
import { copyStatusLine, settingsSaid } from "./settings.ts";

export const SETUP: Record<string, Command> = {
  "setup cli": command({ usage: "setup cli", run: (caller) => toolSaid(caller) }),
  "setup lines": command({
    usage: "setup lines <file> '<heading>' [--write] < <lines>",
    options: { write: flag },
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [file = "", heading = ""], flags }) =>
      addLines(cwd, file, heading, readFileSync(0, "utf8").split("\n"), flags.write),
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
    run: (caller, { flags }) => copyStatusLine(caller, flags.write),
  }),
  "setup layout": command({
    usage: "setup layout <vault> [--obsidian] [--write]",
    options: { obsidian: flag, write: flag },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [vault = ""], flags }) => layOut(cwd, vault, flags),
  }),
};
