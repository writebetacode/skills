import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { reach } from "../branches/branch.ts";
import { hostFor, pageOf, repoOf } from "../hosts/pick.ts";
import type { CodeHost } from "../hosts/types.ts";
import { defaultBranch, originOf } from "../repo/repo.ts";
import { ask, git, Refused, writeWhole } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { localDay } from "../vault/check.ts";

// A release, worked out from the conventional commits on origin's default branch. What's asked of git is asked of
// origin too, since a release or a tag made from another clone is only there.

const GROUPS = ["Breaking", "Features", "Fixes", "Other"] as const;
type Group = (typeof GROUPS)[number];
type Commit = { hash: string; subject: string; group: Group };
type Next = { last: string | undefined; version: string; calls: string | undefined; commits: Commit[] };

export const VERSION = /^v?(\d+\.\d+\.\d+)$/;
export function versionIn(given: string): string {
  const [, version] = VERSION.exec(given) ?? [];
  if (!version) throw new UsageError("a version is <major>.<minor>.<patch>");
  return version;
}

const FILE = "CHANGELOG.md";
const BRANCH = "chore/release-v";

/** The host a release here is published on; refused where there's none, or one it isn't published on. */
export function releaseHost(cwd: string): CodeHost {
  if (!originOf(cwd)) throw new Refused("a release needs an origin remote, on the host it's published on");
  const host = hostFor(repoOf(cwd), cwd);
  const why = host.unreleasable();
  if (why) throw new Refused(why);
  return host;
}

/** Origin's default branch as it is there now, its tags along. */
function fetched(cwd: string): { main: string; head: string } {
  const main = defaultBranch(cwd);
  if (reach(["fetch", "--quiet", "--tags", "origin", main], cwd).code)
    throw new Refused(`couldn't fetch ${main} from origin`);
  return { main, head: `origin/${main}` };
}

/** The last release's tag up to a commit, one that isn't v<major>.<minor>.<patch>, a pre-release's say, passed over. */
export function lastTag(cwd: string, head: string): string | undefined {
  const only = ["--match", "v[0-9]*.[0-9]*.[0-9]*", "--exclude", "v*[!0-9.]*", "--exclude", "v*.*.*.*"];
  const { code, out } = git(["describe", "--tags", "--abbrev=0", ...only, head], cwd);
  return code ? undefined : out.trim();
}

function isOnOrigin(cwd: string, tag: string): boolean {
  const { code } = git(["ls-remote", "--exit-code", "--tags", "origin", `refs/tags/${tag}`], cwd);
  if (code !== 0 && code !== 2) throw new Refused("couldn't list origin's tags");
  return code === 0;
}
const isHere = (cwd: string, tag: string) => git(["rev-parse", "-q", "--verify", `refs/tags/${tag}`], cwd).code === 0;
function refuseTagged(cwd: string, tag: string): void {
  if (isHere(cwd, tag)) throw new Refused(`${tag} is already tagged here`);
  if (isOnOrigin(cwd, tag)) throw new Refused(`${tag} is already tagged on origin`);
}

/** Refused while a release is under way, which is the user's to finish: another on top could repeat its changelog. */
function refuseUnderWay(cwd: string, main: string, head: string): void {
  const { code, out } = git(["ls-remote", "--heads", "origin", `${BRANCH}*`], cwd);
  if (code) throw new Refused("couldn't list origin's branches");
  const [, branch] = /refs\/heads\/(\S+)/.exec(out) ?? [];
  if (branch) throw new Refused(`a release is under way: branch ${branch} is still on origin`);
  const [, newest] = /^## (\d\S*)/m.exec(git(["show", `${head}:${FILE}`], cwd).out) ?? [];
  if (newest && !isOnOrigin(cwd, `v${newest}`))
    throw new Refused(`a release is under way: ${main}'s ${FILE} has ${newest}, which origin has no tag for`);
}

function groupOf(subject: string, body: string): Group {
  const [, type, breaks] = /^([A-Za-z]+)(?:\([^)]*\))?(!)?:/.exec(subject) ?? [];
  if (breaks || /^BREAKING[ -]CHANGE:/m.test(body)) return "Breaking";
  return type === "feat" ? "Features" : type === "fix" || type === "perf" ? "Fixes" : "Other";
}

function commitsIn(cwd: string, range: string): Commit[] {
  const said = ask(["log", "--reverse", "--no-merges", "--format=%H%x00%s%x00%b%x01", range], cwd);
  return said.split("\x01").flatMap((entry) => {
    const [hash = "", subject = "", body = ""] = entry.trimStart().split("\0");
    // The commit a release makes of itself.
    return hash && !subject.startsWith("chore(release)") ? { hash, subject, group: groupOf(subject, body) } : [];
  });
}

const BUMPS = ["major", "minor", "patch"] as const;
type Bump = (typeof BUMPS)[number];
const isBump = (word: string): word is Bump => BUMPS.some((bump) => bump === word);
function bumped(version: string, bump: Bump): string {
  const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
  return { major: `${major + 1}.0.0`, minor: `${major}.${minor + 1}.0`, patch: `${major}.${minor}.${patch + 1}` }[bump];
}

/** The version the commits since the last release call for: the last one, bumped by the biggest change among them. */
function calledFor(last: string | undefined, commits: Commit[]): string | undefined {
  if (!last) return "0.1.0";
  const has = (group: Group) => commits.some((commit) => commit.group === group);
  // Below 1.0.0 nothing is promised yet, so a break is no more than a minor one.
  if (has("Breaking")) return bumped(last, last.startsWith("0.") ? "minor" : "major");
  if (has("Features")) return bumped(last, "minor");
  return has("Fixes") ? bumped(last, "patch") : undefined;
}

/** The next release, fetched: the version the commits call for, else the one or the bump asked for. */
function nextRelease(cwd: string, asked?: string): Next {
  const wanted = asked === undefined || isBump(asked) ? undefined : versionIn(asked);
  releaseHost(cwd);
  const { main, head } = fetched(cwd);
  refuseUnderWay(cwd, main, head);
  const tag = lastTag(cwd, head);
  const commits = commitsIn(cwd, tag ? `${tag}..${head}` : head);
  const nothing = `nothing to release since ${tag ?? "the start"}`;
  if (!commits.length) throw new Refused(`${nothing}: no commits since it`);
  const last = tag === undefined ? undefined : versionIn(tag);
  const calls = calledFor(last, commits);
  const version = wanted ?? (asked && isBump(asked) ? bumped(last ?? "0.0.0", asked) : calls);
  if (!version) throw new Refused(`${nothing}: no feat, fix, perf or breaking commit since it`);
  // The one that lets by is this release's own, checked out, as when its changelog is written.
  const here = git(["branch", "--show-current"], cwd).out.trim();
  const branches = ask(["for-each-ref", "--format=%(refname:short)", `refs/heads/${BRANCH}*`], cwd).split("\n");
  const other = branches.find((branch) => branch && !(branch === here && branch === `${BRANCH}${version}`));
  if (other) throw new Refused(`a release is under way: branch ${other} is still here`);
  refuseTagged(cwd, `v${version}`);
  return { last: tag, version, calls, commits };
}

export function nextSaid(cwd: string, asked?: string): string {
  const { last = "none", version, calls = "no release", commits } = nextRelease(cwd, asked);
  const choice = version === calls ? "" : `, your choice: the commits call for ${calls}`;
  const lines = commits.map(({ group, subject }) => `- ${group}: ${subject}`);
  return `last: ${last}\nversion: ${version}${choice}\n\n${lines.join("\n")}`;
}

/** Writes the release's section of the changelog, above the newest there; the theme is all of it that isn't git's. */
export function writeChangelog(cwd: string, given: string, theme: string): string {
  const own = versionIn(given);
  const words = theme.trim().split(/\s+/).filter(Boolean).length;
  if (!words || words > 8 || theme.includes("\n"))
    throw new UsageError(`a release's theme is one line of 1 to 8 words, and this has ${words}`);
  const file = join(ask(["rev-parse", "--show-toplevel"], cwd), FILE);
  const now = existsSync(file) ? readFileSync(file, "utf8") : "# Changelog\n";
  const isSection = (line: string, version: string) => line.split(" ", 2).join(" ") === `## ${version}`;
  if (now.split("\n").some((line) => isSection(line, own)))
    throw new Refused(`${FILE} has a section for ${own} already`);

  const { last, commits } = nextRelease(cwd, own);
  const page = pageOf(repoOf(cwd));
  const tag = `v${own}`;
  const link = last ? `[${last}...${tag}](${page}/compare/${last}...${tag})` : `[${tag}](${page}/commits/${tag})`;
  const short = (hash: string) => ask(["rev-parse", "--short=7", hash], cwd);
  const groups = GROUPS.flatMap((group) => {
    const lines = commits
      .filter((commit) => commit.group === group)
      .map(({ hash, subject }) => `- ${subject} ([${short(hash)}](${page}/commit/${hash}))`);
    return lines.length ? [`### ${group}\n\n${lines.join("\n")}`] : [];
  });
  const section = [`## ${own} — ${localDay()}`, `**${theme.trim()}**\n${link}`, ...groups].join("\n\n");
  const at = now.search(/^## /m);
  const whole = at < 0 ? `${now.trimEnd()}\n\n${section}\n` : `${now.slice(0, at)}${section}\n\n${now.slice(at)}`;
  writeWhole(file, whole);
  return FILE;
}

/** Tags the merged commit, once it's on origin's default branch: a tag on one that wasn't there failed a release. */
export function tagRelease(cwd: string, given: string, commit: string): string {
  const tag = `v${versionIn(given)}`;
  const { main, head } = fetched(cwd);
  if (git(["cat-file", "-e", `${commit}^{commit}`], cwd).code)
    throw new Refused(`no commit ${commit} here, even after fetching origin's ${main}`);
  if (git(["merge-base", "--is-ancestor", commit, head], cwd).code)
    throw new Refused(`${commit} isn't on origin's ${main}, so it isn't tagged`);
  refuseTagged(cwd, tag);
  ask(["tag", "-a", tag, "-m", tag, commit], cwd);
  const { code, err } = git(["push", "--quiet", "origin", `refs/tags/${tag}`], cwd);
  if (code) throw new Refused(`couldn't push ${tag} to origin, so it's tagged here only: ${err.trim()}`);
  return `tagged ${commit} as ${tag}, here and on origin`;
}

/** Publishes a release under its tag, with its section of the changelog as that tag has it, never without notes. */
export function publishRelease(cwd: string, given: string): string {
  const version = versionIn(given);
  const tag = `v${version}`;
  const host = releaseHost(cwd);
  const url = host.release(tag);
  if (url) return `${tag} is published already: ${url}`;
  if (!isHere(cwd, tag)) throw new Refused(`no tag ${tag} here: \`wbc release tag\` makes it`);
  const lines = git(["show", `${tag}:${FILE}`], cwd).out.split("\n");
  const at = lines.findIndex((line) => line.startsWith("## ") && line.split(" ")[1] === version);
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  const notes =
    at < 0
      ? ""
      : rest
          .slice(0, end < 0 ? undefined : end)
          .join("\n")
          .trim();
  if (!notes) throw new Refused(`no notes for ${version}: its section in ${tag}'s ${FILE} is missing or empty`);
  return `published ${tag}: ${host.publish(tag, notes)}`;
}
