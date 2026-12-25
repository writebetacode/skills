import { branchTicket, hostName, hostOf, originOf } from "../repo/repo.ts";
import { Asks, git, Refused, triedTo } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { github } from "./github.ts";
import { githubTracker } from "./github-tracker.ts";
import { gitlab } from "./gitlab.ts";
import { gitlabTracker } from "./gitlab-tracker.ts";
import { jira } from "./jira.ts";
import { loggedIn, unready } from "./tool.ts";
import type { CodeHost, Repo, Tracker } from "./types.ts";

const HOSTS = { github, gitlab };
const NAMES = { github: "GitHub", gitlab: "GitLab" };
const TRACKERS = { github: githubTracker, gitlab: gitlabTracker };

/** The repo a checkout's origin is, on whichever host. */
export function repoOf(cwd: string): Repo {
  const url = originOf(cwd);
  const host = hostOf(cwd);
  if (!url || !host) throw new Refused("this repo has no origin remote, so it's on no host");
  const path = url
    .replace(/^[a-z+]+:\/\/[^/]+\//i, "")
    .replace(/^[^/]*:\/?/, "")
    .replace(/\/+$/, "")
    .replace(/\.git$/, "");
  return { host, site: hostName(url), path };
}

export const hostFor = (repo: Repo, cwd: string): CodeHost => HOSTS[repo.host](repo, cwd);

const LINKS = {
  github: /^https?:\/\/([^/]+)\/([^/]+\/[^/]+)\/(pull|issues)\/(\d+)/,
  gitlab: /^https?:\/\/([^/]+)\/(.+?)\/-\/(merge_requests|issues|work_items)\/(\d+)/,
};
/** What a link to a pull request or an issue names, whichever host it's on. */
export function linked(url: string): { repo: Repo; kind: "pull" | "issue"; number: number } | undefined {
  for (const host of ["gitlab", "github"] as const) {
    const [, site, path, what, number] = LINKS[host].exec(url) ?? [];
    if (!site || !path) continue;
    const kind = what === "pull" || what === "merge_requests" ? "pull" : "issue";
    // Its host's tool knows a site by its name alone, whatever port its pages are on.
    return { repo: { host, site: site.replace(/:\d+$/, ""), path }, kind, number: Number(number) };
  }
  return undefined;
}

export const isSame = (a: Repo, b: Repo): boolean =>
  a.host === b.host && `${a.site}/${a.path}`.toLowerCase() === `${b.site}/${b.path}`.toLowerCase();

/** The page a repo has on its host. */
export const pageOf = ({ site, path }: Repo): string => `https://${site}/${path}`;

const CLIS = { github: "gh", gitlab: "glab" } as const;
/**
 * Whether the user can use each host these repos are on, and Jira when they do, a line each as `## Daily` names it;
 * then each other place they're logged in.
 */
export function logins(paths: string[], cwd: string, withJira: boolean): string {
  const { github, gitlab, jira: inJira } = loggedIn(cwd);
  const lines = new Map<string, string>();
  const say = (host: Repo["host"], site: string, stop: string | undefined) => {
    const name = `${NAMES[host]}${site === "github.com" ? "" : `: ${site}`}`;
    if (!lines.has(name)) lines.set(name, `${name}: ${stop ?? "logged in"}`);
  };
  for (const path of paths) {
    const lost = triedTo(() => {
      const { host, site } = repoOf(path);
      say(host, site, unready(CLIS[host], site, cwd));
    });
    if (lost) lines.set(path, `${path}: ${lost.message.replace(/^this repo has /, "")}`);
  }
  for (const site of github) say("github", site, undefined);
  for (const site of gitlab) say("gitlab", site, undefined);
  if (withJira || inJira) lines.set("Jira", `Jira: ${inJira ? "logged in" : unready("acli", "Jira", cwd)}`);
  return [...lines.values()].join("\n");
}

/** Where tickets are: a repo on its host, or a project in Jira, or all of it. */
export type Place = Repo | { host: "jira"; project?: string };

export const trackerFor = (place: Place, cwd: string): Tracker =>
  place.host === "jira" ? jira(place.project, cwd) : TRACKERS[place.host](place, cwd);

/** Whether a ticket's key in one place says which it is from another; `site`: whether both are on the same tracker. */
export function inTracker(place: Place, other: Place, within: "repo" | "site" = "repo"): boolean {
  if (place.host === "jira" || other.host === "jira") return place.host === other.host;
  return within === "repo" ? isSame(place, other) : place.host === other.host && place.site === other.site;
}

const JIRA_KEY = /^([A-Za-z][A-Za-z0-9_]+)-\d+$/;
/** A ticket's own page, or one of a board, a queue or a service desk's customers with it open. */
const JIRA_LINK =
  /^https?:\/\/[^/]+\/(?:(?:[^?#]*\/)?(?:browse|projects\/[^/]+\/issues|(?:jira|servicedesk)\/[^?#]+)\/|.*[?&]selectedIssue=)([A-Za-z][A-Za-z0-9_]+-\d+)(?![\w-])/;
const EPIC_LINK = /^https?:\/\/([^/]+)\/groups\/(.+?)\/-\/epics\/(\d+)/;

/** The place and key of a ticket named by its key or its link; nothing when it's neither. */
export function ticketAt(cwd: string, given: string): { place: Place; key: string } | undefined {
  const key = JIRA_LINK.exec(given)?.[1] ?? given;
  const [, project] = JIRA_KEY.exec(key) ?? [];
  if (project) return { place: { host: "jira", project: project.toUpperCase() }, key: key.toUpperCase() };
  const link = linked(given);
  if (link?.kind === "issue") return { place: link.repo, key: `#${link.number}` };
  const [, site, group, epic] = EPIC_LINK.exec(given) ?? [];
  if (site && group) return { place: { host: "gitlab", site, path: group }, key: `${group}&${epic}` };
  // 42, #42, owner/name#42; and GitLab's epics, &5 or group&5.
  const [, path, mark = "#", number] =
    /^(?:([\w.-]+(?:\/[\w.-]+)+(?=#)|[\w./-]+(?=&))?([#&]))?(\d+)$/.exec(given) ?? [];
  if (!number) return undefined;
  const here = repoOf(cwd);
  if (mark === "&") return here.host === "gitlab" ? { place: here, key: given } : undefined;
  return { place: path ? { ...here, path } : here, key: `#${number}` };
}

/** Where to look for tickets or file one: the place named, else where the branch's ticket is, else for the user to say. */
export function placeOf(cwd: string, given?: string): Place {
  if (given === undefined) {
    const ticket = branchTicket(git(["branch", "--show-current"], cwd).out.trim());
    const [, project] = JIRA_KEY.exec(ticket ?? "") ?? [];
    if (project) return { host: "jira", project };
    if (!originOf(cwd))
      throw new Asks(
        "the branch names no ticket and this repo has no origin: --in the tracker the user named, else ask",
      );
    if (ticket) return repoOf(cwd);
    const { host, path } = repoOf(cwd);
    throw new Asks(
      `the branch names no ticket to go by: --in the tracker the user named (${NAMES[host]}, for ${path} → --in ${host}), else ask, your guess --in ${host}`,
    );
  }
  if (/^jira$/i.test(given)) return { host: "jira" };
  if (/^git(?:hub|lab)$/i.test(given)) {
    const here = originOf(cwd) ? repoOf(cwd) : undefined;
    if (here?.host === given.toLowerCase()) return here;
    throw new UsageError(`this repo isn't on ${given}: --in takes the link of the one there`);
  }
  if (/^[A-Z][A-Z0-9_]+$/.test(given)) return { host: "jira", project: given };
  const link = linked(given);
  if (link) return link.repo;
  const [, site = "", path] = /^https?:\/\/([^/:]+)(?::\d+)?\/(.+?)\/*$/.exec(given) ?? [];
  const isHere = site !== "" && site === hostName(originOf(cwd) ?? "");
  const host = (["github", "gitlab"] as const).find((each) => site.includes(each)) ?? (isHere && hostOf(cwd));
  if (path && host) return { host, site, path };
  if (/^[\w.-]+(?:\/[\w.-]+)+$/.test(given)) return { ...repoOf(cwd), path: given };
  throw new UsageError(
    `--in takes github, gitlab, jira, a repo as owner/name or its link, or a Jira project's key: not ${given}`,
  );
}
