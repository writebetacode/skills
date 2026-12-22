// What each AI tool the skills run under keeps where, in one shape whichever it is.

/** What `wbc setup settings` reads and changes of a tool's settings. */
export type Settings = {
  env?: Record<string, unknown>;
  permissions?: { allow?: unknown[]; additionalDirectories?: unknown[] };
  statusLine?: unknown;
};

/** Who spoke, what they said, and each tool they ran, in a few words. */
export type Turn = { who: "USER" | "CLAUDE" | "MODEL"; text: string; tools: string[] };

/** A session, or the part of it asked for, whichever tool it was in. */
export type Session = {
  /** The moment it began, empty when its log doesn't say. */
  start: string;
  /** The folders it worked in. */
  folders: string[];
  /** Where it worked, and its branch or model. */
  label: string;
  title?: string | undefined;
  prs: string[];
  skills: string[];
  /** The skills the user ran by typing their names, which `skills` may lack. */
  typed: string[];
  turns: Turn[];
};

/** What tells where a session worked: `own`, the folders every tool keeps its own things in, and the vault. */
export type Places = { own: string[]; vault: string | undefined; repoOf: (path: string) => string | undefined };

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
  /** The folders it keeps its own things in, never where the user works. */
  own: () => string[];
  /** The folder its sessions are in, there once it has had one. */
  sessions: () => string;
  /** The log of each session there. */
  logs: () => string[];
  /** The folders its sessions worked in, those written to these past days. */
  workedIn: (days: number, places: Places) => string[];
  /**
   * The session a log tells, or its part at the moments `isIn` says yes to: cut before anything else is worked out, since
   * a session can move between folders. Nothing for one the user typed nothing in, or only in temp folders.
   */
  read: (log: string, places: Places, isIn?: (moment: string) => boolean) => Session | undefined;
};
