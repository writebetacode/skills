import { hostName, hostOf, originOf } from "../repo.ts";
import { Refused } from "../shell.ts";
import { github } from "./github.ts";
import { gitlab } from "./gitlab.ts";
import type { CodeHost, Repo } from "./types.ts";

const HOSTS = { github, gitlab };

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
