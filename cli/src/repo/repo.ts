import { existsSync, readdirSync, realpathSync } from "node:fs";
import { basename, isAbsolute, join, relative } from "node:path";
import { checkoutTop, folderAt, git, isFolder, Refused, run } from "../shell.ts";
import { inCode } from "../vault/edit.ts";
import { readNote } from "../vault/files.ts";
import { sectionIn, vaultFolder } from "../vault/root.ts";

// What a skill asks about a repo. Each answer comes from here alone, so no two skills work it out differently.

/** A path as given from a folder, a leading ~ included. */
export const at = (cwd: string, path = ".") => folderAt(cwd, path);

/** The first thing git says to a question, or nothing when it can't answer. */
const says = (args: string[], cwd: string): string | undefined => {
  const { code, out } = git(args, cwd);
  return code ? undefined : out.trimEnd();
};

/** `bare`: a git folder, or a bare repo's own folder (like the .bare layout's container), never a place to write. */
type Found = { main: string } | { main: undefined; bare: boolean; why: string };

/** Whether a folder in a checkout's .worktrees/, there or removed, is of the same repo. */
function belongs(path: string, around: string): boolean {
  const common = (folder: string) =>
    isFolder(folder) ? says(["rev-parse", "--path-format=absolute", "--git-common-dir"], folder) : undefined;
  const own = common(around);
  return own !== undefined && (!isFolder(path) || common(path) === own);
}

/**
 * The main checkout a folder belongs to, where its CLAUDE.local.md lives. A bare repo has none, so each of its
 * worktrees counts as its own.
 */
function locate(path: string, given: string): Found {
  const lost = (why: string, bare = false): Found => ({ main: undefined, bare, why });
  // One of a plan's worktrees or Claude Code's, still there or removed: the same folder in the checkout around it (so a
  // submodule there maps to its own), else that checkout. Another repo's kept in a folder called .worktrees isn't one.
  const [, around, holder, inside = ""] =
    /^(.*?)\/(\.claude\/worktrees|\.worktrees)\/[^/]+(?:\/(.*))?$/.exec(path) ?? [];
  let folder = path;
  if (around !== undefined && (holder !== ".worktrees" || belongs(path, around)))
    folder = inside && isFolder(join(around, inside)) ? join(around, inside) : around;
  if (!isFolder(folder)) return lost(`no such folder: ${given}`);

  const kinds = says(["rev-parse", "--is-inside-git-dir", "--is-bare-repository"], folder);
  if (kinds?.includes("true"))
    return lost(`${given} is a git folder or a bare repo's own folder, with no checkout`, true);
  const { code, out, err } = git(["rev-parse", "--show-toplevel"], folder);
  const top = code ? "" : out.trimEnd();
  if (!top) {
    const [said = ""] = err.trim().split("\n");
    const isNone = !said || said.includes("not a git repository");
    return lost(isNone ? `not in a git repo: ${given}` : `git can't read ${given}: ${said.replace(/^fatal: /, "")}`);
  }

  // A submodule checked out in a linked worktree: the same submodule in its superproject's main checkout.
  const parent = says(["rev-parse", "--show-superproject-working-tree"], folder);
  if (parent) {
    const main = locate(parent, parent).main;
    const own = main && join(main, relative(parent, top));
    if (own && main !== parent && existsSync(join(own, ".git"))) return locate(own, own);
  }

  // The first of git's list is the main checkout; or a bare repo's git folder; or a git folder kept elsewhere: a
  // submodule's, whose config names its checkout, or a --separate-git-dir one, which names none.
  const [first = "", ...rest] =
    (says(["worktree", "list", "--porcelain"], folder) ?? "").split("\n\n")[0]?.split("\n") ?? [];
  const main = rest.includes("bare") ? top : first.replace(/^worktree /, "");
  if (says(["rev-parse", "--is-inside-git-dir"], main) !== "true") return { main };
  return { main: checkoutTop(main) || top };
}

const located = new Map<string, Found>();
function found(cwd: string, path?: string): Found {
  const folder = at(cwd, path);
  const known = located.get(folder) ?? locate(folder, path ?? cwd);
  if (known.main !== undefined) located.set(folder, known);
  return known;
}

/** The main checkout a folder belongs to, or nothing outside a repo. */
export const mainCheckout = (cwd: string): string | undefined => found(cwd).main;

/** The same, refusing where there's none. */
export function mainOf(cwd: string, path?: string): string {
  const place = found(cwd, path);
  if (place.main === undefined) throw new Refused(place.why);
  return place.main;
}

/** The main checkout, or outside a repo the folder itself. */
function rootOf(cwd: string, path?: string): string {
  const { main } = found(cwd, path);
  if (main) return main;
  const folder = at(cwd, path);
  if (!isFolder(folder)) throw new Refused(`no such folder: ${path ?? cwd}`);
  return realpathSync(folder);
}

export const hasBranch = (branch: string, cwd: string) =>
  git(["show-ref", "--verify", "--quiet", `refs/heads/${branch}`], cwd).code === 0;

/** A branch by the name git has it under: on a disk that ignores case, `Main` finds `main`. */
export function asNamed(branch: string, cwd: string): string {
  const all = git(["for-each-ref", "--format=%(refname:lstrip=2)", "refs/heads"], cwd).out.split("\n");
  if (all.includes(branch) || !hasBranch(branch, cwd)) return branch;
  return all.find((each) => each.toLowerCase() === branch.toLowerCase()) ?? branch;
}

/** The URL of a repo's origin, or nothing when it has none. */
export const originOf = (cwd: string): string | undefined => says(["remote", "get-url", "origin"], cwd) || undefined;

/**
 * The default branch, where git can tell which it is. Origin's, asked afresh: `main`, not `origin/main`; out of reach, as
 * git last saw it. With no origin, the first there is of git's init.defaultBranch, main and master.
 */
export function knownDefault(cwd: string): string | undefined {
  if (originOf(cwd)) {
    const asked = says(["ls-remote", "--symref", "origin", "HEAD"], cwd) ?? "";
    const [, now] = /^ref: refs\/heads\/(.+)\tHEAD$/m.exec(asked) ?? [];
    const head = says(["symbolic-ref", "refs/remotes/origin/HEAD"], cwd)?.replace("refs/remotes/origin/", "");
    // Kept where git keeps it, for when origin is out of reach.
    if (now && head !== now) git(["remote", "set-head", "origin", now], cwd);
    return now ?? head;
  }
  const usual = [says(["config", "--get", "init.defaultBranch"], cwd), "main", "master"];
  return usual.find((branch) => branch && hasBranch(branch, cwd));
}

/** The same, else with no origin the branch checked out, which covers a name of its own. */
export function defaultBranch(cwd: string): string {
  const known = knownDefault(cwd);
  if (known) return known;
  if (originOf(cwd)) throw new Refused("origin has no default branch");
  const here = says(["branch", "--show-current"], cwd);
  if (!here) throw new Refused("no local default branch");
  return here;
}

/** A remote's address as host/owner/name, however it's written: git@host:a/b.git, ssh://git@host:22/a/b, https://… */
export const address = (url: string): string =>
  url
    .replace(/^[a-z+]+:\/\//, "")
    .replace(/^[^@/]*@/, "")
    .replace(/:\d+\//, "/")
    .replace(":", "/")
    .replace(/\.git\/?$/, "")
    .replace(/\/+$/, "")
    .toLowerCase();

/** The host name in a remote's address, an SSH alias seen through. */
export function hostName(url: string): string {
  const [, scheme, rest = ""] = /^(?:([a-z+]+):\/\/)?(.*)$/i.exec(url) ?? [];
  let host = (rest.split("/")[0] ?? "").replace(/^.*@/, "").replace(/:.*$/, "");
  const overSsh = scheme ? scheme === "ssh" : /^[^/]+:/.test(rest);
  if (overSsh && host) {
    // `ssh -G` prints what an alias in the SSH config stands for.
    host = /^hostname (.+)$/m.exec(run("ssh", ["-G", host], "/").out)?.[1] ?? host;
  }
  // The names GitHub and GitLab give for SSH over port 443.
  return { "ssh.github.com": "github.com", "altssh.gitlab.com": "gitlab.com" }[host] ?? host;
}

type Host = "github" | "gitlab";
/**
 * The code host origin is on, or nothing with no origin. Judged by its host name alone, since a repo's path can name
 * the other one (gitlab.com/acme/github-sync); a name that says neither is asked of both hosts' tools.
 */
export function hostOf(cwd: string): Host | undefined {
  const url = originOf(cwd);
  if (!url) return undefined;
  const name = hostName(url);
  const hosts = ["github", "gitlab"] as const;
  const named = hosts.find((host) => name.includes(host));
  if (named) return named;
  const tools = { github: "gh", gitlab: "glab" };
  const [host, other] = hosts.filter((each) => run(tools[each], ["repo", "view"], cwd).code === 0);
  if (host && !other) return host;
  throw new Refused("can't tell whether origin is on GitHub or GitLab: ask the user");
}

/**
 * The name a repo goes by in the vault: its hub's, the note in `hubs` whose origin is the repo's; else the last part of
 * its origin's address, else its main checkout's folder.
 */
export function repoName(cwd: string, path?: string, hubs = vaultHubs()): { name: string; hub: boolean } {
  const root = rootOf(cwd, path);
  const url = originOf(root);
  if (!url) return { name: basename(root), hub: false };
  const want = address(url);
  for (const file of hubs && isFolder(hubs) ? readdirSync(hubs).sort() : []) {
    if (!hubs || !file.endsWith(".md")) continue;
    const [origin] = readNote(join(hubs, file)).properties.origin ?? [];
    if (origin && address(origin) === want) return { name: basename(file, ".md"), hub: true };
  }
  return { name: basename(want), hub: false };
}

const vaultHubs = (): string | undefined => {
  const vault = vaultFolder();
  return vault && join(vault, "repos");
};

export type Related = { name: string; path: string; how: string };

/** The `## Related repos` lines of a folder's main checkout: `- <name> (<path>): <how>`, a sibling folder with no path. */
export function relatedRepos(cwd: string, path?: string): Related[] {
  const { root, entries } = related(cwd, path);
  return entries.map(({ name, path: where, how }) => {
    const folder = where.startsWith("~/") || isAbsolute(where) ? at("/", where) : `${root}/${where}`;
    return { name, path: isFolder(folder) ? realpathSync(folder) : folder, how };
  });
}

function related(cwd: string, path?: string): { root: string; entries: Related[] } {
  const place = found(cwd, path);
  if (place.main === undefined && place.bare) {
    const where = path ?? cwd;
    throw new Refused(
      `no checkout to read Related repos from in ${where}: it's a git folder or a bare repo's own folder`,
    );
  }
  const root = rootOf(cwd, path);
  const entries = ["CLAUDE.md", "CLAUDE.local.md"].flatMap((file) => {
    const lines = sectionIn(join(root, file), "Related repos") ?? [];
    const code = inCode(lines, lines.length);
    return lines.flatMap((line, i) => {
      // The path's brackets may hold a pair of its own: (../web (old)).
      const [, name, where, how = ""] =
        /^- ([^ :]+)(?: *\(((?:[^()]|\([^()]*\))*|[^)]*)\))?(.*)$/.exec(line) ?? [];
      if (!name || code[i]) return [];
      const beside = `../${name.split("/").at(-1)}`;
      return [{ name, path: where?.trim() || beside, how: how.replace(/^\s*:?\s*/, "") }];
    });
  });
  return { root, entries };
}

/** The checkout, a folder's own or a related repo's, whose origin a URL is or lies in, like a pull request's link. */
export function checkoutFor(url: string, cwd: string, path?: string): { name: string; path: string } | undefined {
  const key = (remote: string) => [hostName(remote).toLowerCase(), ...address(remote).split("/").slice(1)].join("/");
  const want = `${key(url)}/`;
  const root = rootOf(cwd, path);
  const checkouts = [{ name: repoName(root).name, path: root }, ...relatedRepos(cwd, path)];
  return checkouts.find((checkout) => {
    const origin = isFolder(checkout.path) && originOf(checkout.path);
    return origin && want.startsWith(`${key(origin)}/`);
  });
}

/**
 * The folders a repo keeps its specs in, from its top, most specs first: each outermost folder called specs that holds
 * Markdown git tracks, wherever it sits (docs/specs, openspec/specs, .kiro/specs).
 */
export function specFolders(cwd: string, path?: string): string[] {
  const top = isFolder(at(cwd, path)) ? checkoutTop(at(cwd, path)) : undefined;
  if (!top) throw new Refused(`not in a git repo: ${path ?? cwd}`);
  const count = new Map<string, number>();
  for (const file of git(["ls-files", "-z", "--", "*.md"], top).out.split("\0")) {
    const [, folder] = /^((?:.*?\/)?specs)\//.exec(file) ?? [];
    if (folder) count.set(folder, (count.get(folder) ?? 0) + 1);
  }
  return [...count].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1)).map(([folder]) => folder);
}

const TYPES = /^(?:feat|fix|chore|docs|refactor|test|tests|perf|build|ci|style|revert)$/i;
/**
 * The ticket a branch's name carries, `ABC-123` or `#123`, looked for only at its start or right after its type: 2 to
 * 10 letters, a dash and digits (10 is Jira's limit, and some teams use five, so fix/http-500 reads as a key too), or
 * digits alone. A type before the digits is never a key: feat-123 is #123.
 */
export function branchTicket(branch: string): string | undefined {
  const [, after] = /^[^/]*\/(.*)$/.exec(branch) ?? [];
  for (const name of [branch, after]) {
    const [, word, digits] = /^([a-z]+)-(\d+)(?=[-_/]|$)/i.exec(name ?? "") ?? [];
    if (word && TYPES.test(word)) return `#${digits}`;
    if (word && word.length >= 2 && word.length <= 10) return `${word.toUpperCase()}-${digits}`;
    const [, number] = (!word && /^(\d+)(?=-|$)/.exec(name ?? "")) || [];
    if (number) return `#${number}`;
  }
  return undefined;
}
