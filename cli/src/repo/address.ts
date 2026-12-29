import { run } from "../shell.ts";

// A remote's address, however it's written: git@host:a/b.git, ssh://git@host:22/a/b, https://host/a/b/, /a/folder.

type Parts = { scheme: string; host: string; path: string };

/** The one reader of an address. With no scheme, what's before the first colon is the host, and what's after no port. */
function partsOf(url: string): Parts {
  const [, scheme = "", site, rest = ""] = /^([a-z+]+):\/\/(?:[^/]*@)?([^/:]*)(?::\d+)?(.*)$/i.exec(url) ?? [];
  const [, host = site ?? "", after = rest] = (site === undefined && /^(?:[^/]*@)?([^/:]+):(.*)$/.exec(url)) || [];
  const path = (host ? after.replace(/^\/+/, "") : rest || url).replace(/\/+$/, "").replace(/\.git$/, "");
  return { scheme: scheme.toLowerCase(), host, path };
}

/** A remote's address as host/owner/name, one for one repo. */
export function address(url: string): string {
  const { host, path } = partsOf(url);
  return (host ? `${host}/${path}` : path).toLowerCase();
}

/** The repo's own part of it: owner/name, in the case it's written in. */
export const pathOf = (url: string): string => partsOf(url).path;

/** The host name in a remote's address, an SSH alias seen through. */
export function hostName(url: string): string {
  const { scheme, host } = partsOf(url);
  const isSsh = host !== "" && (scheme === "ssh" || scheme === "");
  // `ssh -G` prints what an alias in the SSH config stands for.
  const name = (isSsh && /^hostname (.+)$/m.exec(run("ssh", ["-G", host], "/").out)?.[1]) || host;
  const site = name.toLowerCase();
  // The names GitHub and GitLab give for SSH over port 443.
  return { "ssh.github.com": "github.com", "altssh.gitlab.com": "gitlab.com" }[site] ?? site;
}
