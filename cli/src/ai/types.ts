// What each AI tool the skills run under keeps where, in one shape whichever it is.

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
};
