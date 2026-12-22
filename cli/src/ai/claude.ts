import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { Cli, Settings } from "./types.ts";

/** Claude Code's own folder. */
const folder = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");

/**
 * An installed plugin's version is a `*`, so an update needs no new rule, and links in its path are kept. Never the ":*"
 * form, which reads a * in the path as it is.
 */
function letsRun(wbc: string, run: string): string {
  const root = dirname(dirname(wbc));
  const isInstalled = /\/plugins\/cache\/[^/]+\/[^/]+\/[^/]+$/.test(root);
  return `Bash(${isInstalled ? join(dirname(root), "*") : root}/bin/${run})`;
}

/** The vault as a folder of its own, and fork mode off, so a skill can wait for the helpers it starts. */
function more(settings: Settings, vault: string | undefined): void {
  if (vault !== undefined) {
    const folders = settings.permissions?.additionalDirectories ?? [];
    const additionalDirectories = folders.includes(vault) ? folders : [...folders, vault];
    settings.permissions = { ...settings.permissions, additionalDirectories };
  }
  settings.env ??= {};
  settings.env.CLAUDE_CODE_FORK_SUBAGENT ??= "0";
}

export const claude: Cli = {
  command: "claude",
  title: "Claude Code",
  variable: "CLAUDECODE",
  folder,
  plugins: () => join(folder(), "plugins/cache"),
  instructions: () => join(folder(), "CLAUDE.md"),
  settings: () => join(folder(), "settings.json"),
  letsRun,
  letsWrite: (folder) => `Edit(/${folder}/**)`,
  more,
};
