import { type Ran, Refused, run, triedTo } from "../shell.ts";
import type { Listed } from "./types.ts";

// The hosts' own command-line tools, which hold the user's logins.

type Name = "gh" | "glab" | "acli";
const TOOLS: Record<Name, { home: string; status: (site: string) => string[]; login: (site: string) => string }> = {
  gh: {
    home: "https://cli.github.com",
    // Of the account in use alone: another one logged out fails the whole answer.
    status: (site) => ["auth", "status", "--active", "--hostname", site],
    login: (site) => `gh auth login --hostname ${site} --web`,
  },
  glab: {
    home: "https://gitlab.com/gitlab-org/cli",
    status: (site) => ["auth", "status", "--hostname", site],
    login: (site) => `glab auth login --hostname ${site} --web`,
  },
  acli: {
    home: "https://developer.atlassian.com/cloud/acli/",
    status: () => ["jira", "auth", "status"],
    login: () => "acli jira auth login --web",
  },
};
/** So no tool asks anything, looks for its own update or colors what it says. */
const QUIET = {
  GH_PROMPT_DISABLED: "1",
  GH_NO_UPDATE_NOTIFIER: "1",
  GLAB_CHECK_UPDATE: "false",
  NO_PROMPT: "1",
  NO_COLOR: "1",
  // gh colors its JSON for this one, whatever NO_COLOR says.
  CLICOLOR_FORCE: "0",
};

const NO_NETWORK = /dial tcp|no such host|error connecting|timeout|timed out|x509|certificate|can't reach the host/i;
const TOO_OLD = /unknown (?:shorthand )?(?:flag|command)/i;
/** A call the host never answered, which it may be carrying out still. */
export const UNANSWERED =
  /\bHTTP 5\d\d\b|\b5\d\d (?:Internal|Bad|Service|Gateway)|time[d-]? ?out|connection reset|\bEOF\b/i;

type Tool = {
  /** What it says, whether it worked or not. */
  tries(args: string[], input?: string): Ran;
  /** The same, refused with why when it didn't. */
  asks(args: string[], input?: string): string;
  /** Its answer read as JSON, or nothing where it says, in words like these, that there's no such thing. */
  find<T>(args: string[], missing: RegExp): T | undefined;
  /** Its answer read as JSON. */
  json<T>(args: string[], input?: string): T;
  /** What it said, read as JSON. */
  read<T>(text: string): T;
  /** What to say of a call that failed. */
  failed(ran: Ran): Refused;
};

/** A tool's options, each of a list's on its own, and none for what has no value. */
export const options = (given: Record<string, string | string[] | boolean | undefined>): string[] =>
  Object.entries(given).flatMap(([name, value]) => {
    if (typeof value === "boolean" || value === undefined) return value ? [name] : [];
    return [value].flat().flatMap((each) => [name, each]);
  });

/** A list as one value, and nothing for an empty one. */
export const commas = (list: string[]): string | undefined => list.join(",") || undefined;

/** The first of a list asked for one longer than what's shown, and whether there are more. */
export const upTo = <T, U>(most: number, found: T[], as: (json: T) => U): Listed<U> => ({
  items: found.slice(0, most).map(as),
  more: found.length > most,
});

/** What keeps the user from using a tool on a site, with the command that fixes it; nothing when they're logged in. */
export function unready(name: Name, site: string, cwd: string): string | undefined {
  const { home, status, login } = TOOLS[name];
  const { code, out, err } = run(name, status(site), cwd, "", QUIET);
  if (code === 0) return undefined;
  if (code === 127) return `${name} isn't installed: ${home} says how, then \`${login(site)}\``;
  const why = (err + out).split("\n").find((line) => [NO_NETWORK, UNANSWERED, TOO_OLD].some((each) => each.test(line)));
  return why ? `couldn't check: ${why.trim()}` : `${LOGGED_OUT}: \`${login(site)}\``;
}
const LOGGED_OUT = "not logged in";

/** Does the last part of a change; what stops it also says what went before. */
export function atLast(went: string, change: () => void): void {
  const refused = triedTo(change);
  if (refused) throw new Refused(`${refused.message}\n${went} already`);
}
export const REST = "the rest of it is changed";

/** The sites the user is logged in to, by each tool's own list. */
export function loggedIn(cwd: string): { github: string[]; gitlab: string[]; jira: boolean } {
  // One site it can't get into fails the whole answer, so each is looked for by its own line.
  const { out, err } = run("glab", ["auth", "status", "--all"], cwd, "", QUIET);
  const gitlab = [...(out + err).matchAll(/logged in to (\S+)/gi)].map(([, site = ""]) => site);
  const github = unready("gh", "github.com", cwd) ? [] : ["github.com"];
  return { github, gitlab, jira: !unready("acli", "Jira", cwd) };
}

/** One of the hosts' tools, for one of its sites. */
export function tool(name: Name, site: string, cwd: string): Tool {
  const tries = (args: string[], input = "") => {
    const ran = run(name, args, cwd, input, QUIET);
    // Said at once: read on, "not found" would be the ticket.
    if (ran.code === 127) throw new Refused(unready(name, site, cwd));
    return ran;
  };
  const failed = ({ code, out, err }: Ran): Refused => {
    const words = (text: string) =>
      text.split("\n").filter((line) => line.trim() && !/^hint: |^ {2}|^ERROR$/.test(line.trim() && line));
    const said = (words(err).length ? words(err) : words(out)).slice(0, 6).join("\n").trim() || `exit ${code}`;
    if (TOO_OLD.test(said)) return new Refused(`${name} is too old for this: update it (${TOOLS[name].home})\n${said}`);
    // A host that's failing fails the check of a login too.
    const lacks = UNANSWERED.test(said) ? undefined : unready(name, site, cwd);
    if (lacks?.startsWith(LOGGED_OUT))
      return new Refused(lacks.replace(LOGGED_OUT, `${name} isn't logged in to ${site}`));
    const sandbox = NO_NETWORK.test(said)
      ? `\n(${name} couldn't reach ${site}: a sandbox with no network does that too)`
      : "";
    return new Refused(`${name} ${said}${sandbox}`);
  };
  const asks = (args: string[], input?: string) => {
    const ran = tries(args, input);
    if (ran.code) throw failed(ran);
    return ran.out;
  };
  const read = <T>(text: string): T => {
    try {
      return JSON.parse(text);
    } catch {
      throw new Refused(
        `${name} for ${site} gave something that isn't JSON: ${text.trim().slice(0, 200) || "nothing"}`,
      );
    }
  };
  const find = <T>(args: string[], missing: RegExp): T | undefined => {
    const ran = tries(args);
    if (ran.code && missing.test(ran.err + ran.out)) return undefined;
    if (ran.code) throw failed(ran);
    return read(ran.out);
  };
  return { tries, asks, failed, read, find, json: <T>(args: string[], input?: string) => read<T>(asks(args, input)) };
}
