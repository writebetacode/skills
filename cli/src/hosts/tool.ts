import { type Ran, Refused, run } from "../shell.ts";

// The hosts' own command-line tools, which hold the user's logins.

type Name = "gh" | "glab" | "acli";
const TOOLS: Record<Name, { home: string; status: (site: string) => string[]; login: (site: string) => string }> = {
  gh: {
    home: "https://cli.github.com",
    status: (site) => ["auth", "status", "--hostname", site],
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
};

const NO_NETWORK = /dial tcp|no such host|error connecting|timeout|timed out|x509|certificate|can't reach the host/i;

export type Tool = {
  /** What it says, whether it worked or not. */
  tries(args: string[], input?: string): Ran;
  /** The same, refused with why when it didn't. */
  asks(args: string[], input?: string): string;
  /** Its answer read as JSON. */
  json<T>(args: string[], input?: string): T;
  /** What it said, read as JSON. */
  read<T>(text: string): T;
  /** What to say of a call that failed. */
  failed(ran: Ran): Refused;
};

/** What keeps the user from using a tool on a site, with the command that fixes it; nothing when they're logged in. */
export function unready(name: Name, site: string, cwd: string): string | undefined {
  const { home, status, login } = TOOLS[name];
  const { code, out, err } = run(name, status(site), cwd, "", QUIET);
  if (code === 0) return undefined;
  if (code === 127) return `${name} isn't installed: ${home} says how, then \`${login(site)}\``;
  const [why = ""] = (err + out).split("\n").filter((line) => NO_NETWORK.test(line));
  return why ? `couldn't check: ${why.trim()}` : `not logged in: \`${login(site)}\``;
}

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
  const { home, status, login } = TOOLS[name];
  const tries = (args: string[], input = "") => run(name, args, cwd, input, QUIET);
  const failed = ({ code, out, err }: Ran): Refused => {
    if (code === 127) return new Refused(`${name} isn't installed: ${home} says how, then \`${login(site)}\``);
    const words = (text: string) =>
      text.split("\n").filter((line) => line.trim() && !/^hint: |^ {2}|^ERROR$/.test(line.trim() && line));
    const said = (words(err).length ? words(err) : words(out)).slice(0, 6).join("\n").trim() || `exit ${code}`;
    if (/unknown (?:shorthand )?(?:flag|command)/i.test(said))
      return new Refused(`${name} is too old for this: update it (${home})\n${said}`);
    const auth = tries(status(site));
    const why = auth.out + auth.err;
    // A login it couldn't check for want of a network isn't one it lacks.
    if (auth.code && !NO_NETWORK.test(why))
      return new Refused(`${name} isn't logged in to ${site}: \`${login(site)}\``);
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
  return { tries, asks, failed, read, json: <T>(args: string[], input?: string) => read<T>(asks(args, input)) };
}
