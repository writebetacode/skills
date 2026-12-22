import { homedir } from "node:os";
import { join } from "node:path";
import type { Cli } from "./types.ts";

/** Claude Code's own folder. */
const folder = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");

export const claude: Cli = {
  command: "claude",
  title: "Claude Code",
  variable: "CLAUDECODE",
  folder,
  plugins: () => join(folder(), "plugins/cache"),
  instructions: () => join(folder(), "CLAUDE.md"),
  settings: () => join(folder(), "settings.json"),
};
