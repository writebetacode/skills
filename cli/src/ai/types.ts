// What each AI tool the skills run under keeps where, in one shape whichever it is.

/** What `wbc setup settings` reads and changes of a tool's settings. */
export type Settings = {
  env?: Record<string, unknown>;
  permissions?: { allow?: unknown[]; additionalDirectories?: unknown[] };
  statusLine?: unknown;
};

export type Cli = {
  /** What it's run by, and called in a plan. */
  command: "claude" | "agy";
  title: string;
  /** Set in every shell it opens. */
  variable: string;
  /** Its own folder. */
  folder: () => string;
  /** What this plugin is installed under there. */
  plugins: () => string;
  /** The user's instructions for every session of it. */
  instructions: () => string;
  settings: () => string;
  /**
   * The rule that lets a program of the plugin's run without a prompt: `wbc`, the path it's called by, and `run`, the
   * program and its words, " *" at the end for any after them.
   */
  letsRun: (wbc: string, run: string) => string;
  /** The rule that lets it write anywhere in a folder. */
  letsWrite: (folder: string) => string;
  /** What else its settings need, that no other tool has. */
  more?: (settings: Settings, vault: string | undefined) => void;
};
