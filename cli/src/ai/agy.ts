import { homedir } from "node:os";
import { join } from "node:path";
import type { Cli } from "./types.ts";

/** The Antigravity CLI's own folder. Its instructions and plugins sit beside it, shared with Antigravity's app. */
const folder = () => process.env.ANTIGRAVITY_CONFIG_DIR || join(homedir(), ".gemini/antigravity-cli");
const shared = () => join(homedir(), ".gemini/config");

export const agy: Cli = {
  command: "agy",
  title: "Antigravity CLI",
  variable: "ANTIGRAVITY_CONVERSATION_ID",
  folder,
  plugins: () => join(shared(), "plugins/wbc"),
  instructions: () => join(shared(), "AGENTS.md"),
  settings: () => join(folder(), "settings.json"),
};
