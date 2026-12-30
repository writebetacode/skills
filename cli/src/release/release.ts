import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, normalize, relative } from "node:path";
import { fetchBranch } from "../branches/branch.ts";
import { ask, branchesHere, branchHere, git, hasCommit, hasRef, isWithin, originsOf, topOf } from "../git.ts";
import { hostFor, pageOf, repoOf } from "../hosts/pick.ts";
import type { CodeHost } from "../hosts/types.ts";
import { defaultBranch, originOf } from "../repo/repo.ts";
import { Refused, writeWhole } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { linesIn } from "../vault/text.ts";
import { localDay } from "../when.ts";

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

export const FILE = "CHANGELOG.md";
export const BRANCH = "chore/release-v";

/** The host a release here is published on; refused where there's none, or one it isn't published on. */
function releaseHost(cwd: string): CodeHost {
  if (!originOf(cwd)) throw new Refused("a release needs an origin remote, on the host it's published on");
  const host = hostFor(repoOf(cwd), cwd);
  const why = host.unreleasable();
  if (why) throw new Refused(why);
  return host;
}

/** Origin's default branch as it is there now, its tags along, one moved there since moved here too. */
function fetched(cwd: string): { main: string; head: string } {
  const main = defaultBranch(cwd);
  const { code, err } = fetchBranch(cwd, main, "--force", "--tags");
  if (code) throw new Refused(`couldn't fetch ${main} from origin: ${err.trim()}`);
  return { main, head: originsOf(main) };
}

/**
 * The last release's tag up to a commit, the highest where a commit has several: one with a v, or without where none has
 * one, since beside those a plain 2026.12.01 is a deploy's. One that isn't three plain numbers, a pre-release's say, is
 * passed over.
 */
export function lastTag(cwd: string, head: string): string | undefined {
  const last = (start: string) => {
    const not = ["--exclude", `${start}*[!0-9.]*`, "--exclude", `${start}*.*.*.*`];
    const only = ["--match", `${start}*.[0-9]*.[0-9]*`, ...not];
    return git(["describe", "--tags", "--abbrev=0", ...only, head], cwd).out.trim();
  };
  const found = last("v[0-9]") || last("[0-9]");
  if (!found) return undefined;
  const there = ask(["tag", "--points-at", `${found}^{commit}`], cwd).split("\n");
  const byVersion = (a: string, b: string) => versionIn(a).localeCompare(versionIn(b), "en", { numeric: true });
  return there
    .filter((tag) => VERSION.test(tag) && tag.startsWith("v") === found.startsWith("v"))
    .sort(byVersion)
    .at(-1);
}

/** The ways a version is tagged, and the one to tag it by: as the last release was. */
const tagsOf = (version: string) => [`v${version}`, version];
const tagFor = (version: string, last = "v") => `${last.startsWith("v") ? "v" : ""}${version}`;

const tagHere = (cwd: string, version: string) => tagsOf(version).find((tag) => hasRef(`refs/tags/${tag}`, cwd));
function tagOnOrigin(cwd: string, version: string): string | undefined {
  const { code, out } = git(
    ["ls-remote", "--refs", "origin", ...tagsOf(version).map((tag) => `refs/tags/${tag}`)],
    cwd,
  );
  if (code) throw new Refused("couldn't list origin's tags");
  return /refs\/tags\/(\S+)/.exec(out)?.[1];
}
function refuseTagged(cwd: string, version: string): void {
  const here = tagHere(cwd, version);
  if (here) throw new Refused(`${here} is already tagged here`);
  const there = tagOnOrigin(cwd, version);
  if (there) throw new Refused(`${there} is already tagged on origin`);
}

/** The changelog as a commit has it, where it leads when it's a link. */
function changelogAt(cwd: string, commit: string): string {
  const said = (path: string) => git(["show", `${commit}:${path}`], cwd).out;
  const isLink = git(["ls-tree", "-z", "--full-tree", commit, FILE], cwd).out.startsWith("120000 ");
  return said(isLink ? normalize(said(FILE)) : FILE);
}

/** Refused while a release is under way, which is the user's to finish: another on top could repeat its changelog. */
function refuseUnderWay(cwd: string, main: string, head: string): void {
  const { code, out } = git(["ls-remote", "--heads", "origin", `${BRANCH}*`], cwd);
  if (code) throw new Refused("couldn't list origin's branches");
  const [, branch] = /refs\/heads\/(\S+)/.exec(out) ?? [];
  if (branch) throw new Refused(`a release is under way: branch ${branch} is still on origin`);
  const [, newest] = /^## (\d\S*)/m.exec(changelogAt(cwd, head)) ?? [];
  if (newest && !tagOnOrigin(cwd, newest))
    throw new Refused(`a release is under way: ${main}'s ${FILE} has ${newest}, which origin has no tag for`);
}

function groupOf(subject: string, body: string): Group {
  const [, type, breaks] = /^([a-z]+)(?:\([^)]*\))?(!)?:/.exec(subject.toLowerCase()) ?? [];
  if (breaks || /^BREAKING[ -]CHANGE:/m.test(body)) return "Breaking";
  return type === "feat" ? "Features" : type === "fix" || type === "perf" ? "Fixes" : "Other";
}

/** The commit a release makes of itself, and squashed, whose subject a host can add its PR's number to. */
const RELEASES = /^chore\(release\): v?\d+\.\d+\.\d+(?: \(#\d+\))?$/;
function commitsIn(cwd: string, range: string): Commit[] {
  const said = ask(["log", "--reverse", "--no-merges", "--format=%H%x00%s%x00%b%x01", range], cwd);
  return said.split("\x01").flatMap((entry) => {
    const [hash = "", subject = "", body = ""] = entry.trimStart().split("\0");
    return hash && !RELEASES.test(subject) ? { hash, subject, group: groupOf(subject, body) } : [];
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
export function nextRelease(cwd: string, asked?: string): Next {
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
  const here = branchHere(cwd);
  const branches = branchesHere(cwd, BRANCH);
  const other = branches.find((branch) => !(branch === here && branch === `${BRANCH}${version}`));
  if (other) throw new Refused(`a release is under way: branch ${other} is still here`);
  refuseTagged(cwd, version);
  return { last: tag, version, calls, commits };
}

export function nextSaid(cwd: string, asked?: string): string {
  const { last = "none", version, calls = "no release", commits } = nextRelease(cwd, asked);
  const choice = version === calls ? "" : `, your choice: the commits call for ${calls}`;
  const lines = commits.map(({ group, subject }) => `- ${group}: ${subject}`);
  return `last: ${last}\nversion: ${version}${choice}\n\n${lines.join("\n")}`;
}

export function refuseTheme(theme: string): void {
  if (!theme.trim() || theme.includes("\n")) throw new UsageError("a release's theme is one line, and not empty");
}

/** Writes the release's section of the changelog, above the newest there; the theme is all of it that isn't git's. */
export function writeChangelog(cwd: string, given: string, theme: string): string {
  const own = versionIn(given);
  refuseTheme(theme);
  const top = topOf(cwd);
  const file = join(top, FILE);
  const now = existsSync(file) ? readFileSync(file, "utf8") : "# Changelog\n";
  const isSection = (line: string, version: string) => line.split(" ", 2).join(" ") === `## ${version}`;
  const { lines: there, brk } = linesIn(now);
  if (there.some((line) => isSection(line, own))) throw new Refused(`${FILE} has a section for ${own} already`);

  const { last, commits } = nextRelease(cwd, own);
  const page = pageOf(repoOf(cwd));
  const tag = tagFor(own, last);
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
  const ours = (text: string) => text.replaceAll("\n", brk);
  const whole =
    at < 0 ? now.trimEnd() + ours(`\n\n${section}\n`) : now.slice(0, at) + ours(`${section}\n\n`) + now.slice(at);
  writeWhole(file, whole);
  return relative(realpathSync(top), realpathSync(file));
}

/** Tags the merged commit, once it's on origin's default branch: a tag on one that wasn't there failed a release. */
export function tagRelease(cwd: string, given: string, commit: string): string {
  const version = versionIn(given);
  const { main, head } = fetched(cwd);
  if (!hasCommit(commit, cwd)) throw new Refused(`no commit ${commit} here, even after fetching origin's ${main}`);
  if (!isWithin(commit, head, cwd)) throw new Refused(`${commit} isn't on origin's ${main}, so it isn't tagged`);
  refuseTagged(cwd, version);
  const tag = tagFor(version, lastTag(cwd, commit));
  ask(["tag", "-a", tag, "-m", tag, commit], cwd);
  const { code, err } = git(["push", "--quiet", "--no-follow-tags", "origin", `refs/tags/${tag}`], cwd);
  if (code) throw new Refused(`couldn't push ${tag} to origin, so it's tagged here only: ${err.trim()}`);
  return `tagged ${commit} as ${tag}, here and on origin`;
}

/** What a changelog says of a version, under its heading; nothing when it has no section, or an empty one. */
export function sectionOf(changelog: string, version: string): string {
  const { lines } = linesIn(changelog);
  const at = lines.findIndex((line) => line.startsWith("## ") && line.split(" ")[1] === version);
  if (at < 0) return "";
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return rest
    .slice(0, end < 0 ? undefined : end)
    .join("\n")
    .trim();
}

/** Publishes a release under its tag, with its section of the changelog as that tag has it, never without notes. */
export function publishRelease(cwd: string, given: string): string {
  const version = versionIn(given);
  const here = tagHere(cwd, version);
  const tag = here ?? tagFor(version, lastTag(cwd, "HEAD"));
  const host = releaseHost(cwd);
  const url = host.release(tag);
  if (url) return `${tag} is published already: ${url}`;
  if (!here) throw new Refused(`no tag ${tag} here: \`wbc release tag\` makes it`);
  const notes = sectionOf(changelogAt(cwd, tag), version);
  if (!notes) throw new Refused(`no notes for ${version}: its section in ${tag}'s ${FILE} is missing or empty`);
  return `published ${tag}: ${host.publish(tag, notes)}`;
}
