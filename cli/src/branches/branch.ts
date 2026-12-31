import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  ask,
  askEach,
  branchHere,
  branchIn,
  git,
  hasBranch,
  hasRef,
  headOf,
  isGitFolder,
  isWithin,
  originsOf,
  readable,
  topOf,
  uncommitted,
} from "../git.ts";
import { asNamed, defaultBranch, knownDefault, mainCheckout, mainOf, originOf } from "../repo/repo.ts";
import { isFolder, quote, type Ran, Refused, runCheck, same } from "../shell.ts";
import { isOurs, keepRecord, planCheckout } from "./made.ts";
import { mayHave, namesSince, only, wasTakenOut } from "./taken-out.ts";

/** What to start from, by its whole name when it's a branch here. */
export const startOf = (cwd: string, from: string): string => (hasBranch(from, cwd) ? headOf(from) : from);

/**
 * git, for a command that reads the remote: two sessions fetching at once can trip over each other's lock on a branch's
 * ref, so a failure that says so gets one more try.
 */
export function reach(args: string[], cwd: string): Ran {
  const ran = git(args, cwd);
  return ran.code && /cannot lock ref|unable to create '[^']*\.lock'/i.test(ran.err) ? git(args, cwd) : ran;
}

/** What git fetches a branch of origin's by: from its place there into its own here. */
const refspecOf = (name: string) => `+${headOf(name)}:${originsOf(name)}`;
/** Fetches a branch of origin's into its own place here, whichever ones this clone was made to fetch. */
export const fetchBranch = (cwd: string, name: string, ...options: string[]): Ran =>
  reach(["fetch", "-q", ...options, "origin", refspecOf(name)], cwd);
/** Whether a fetch failed since origin has no such branch. */
const isMissing = ({ err }: Pick<Ran, "err">) => /couldn't find remote ref/i.test(err);

/** Takes a checkout back to where it is now, and says whether it did. */
export function wayBack(top: string): () => boolean {
  const was = branchHere(top);
  const at = was ? [was] : ["--detach", ask(["rev-parse", "HEAD"], top)];
  return () => switched(top, was, ...at).code === 0;
}

/** Switches a checkout to a branch. A hook of the repo's that fails after it changes nothing of that. */
export function switched(cwd: string, to: string, ...args: string[]): Ran {
  const ran = git(["switch", "-q", ...(args.length ? args : [to])], cwd);
  return ran.code && branchHere(cwd) === to ? { ...ran, code: 0 } : ran;
}

type Tree = { path: string; branch: string | undefined; isRebasing: boolean };

/**
 * A repo's worktrees, the main checkout first, or a bare repo's folder: each one's folder and the branch it's on, or
 * halfway through rebasing.
 */
export function worktrees(cwd: string): Tree[] {
  const entries = ask(["worktree", "list", "--porcelain", "-z"], cwd).split("\0\0").filter(Boolean);
  const halfway = entries.some((entry) => entry.includes("\0detached")) ? rebases(cwd) : undefined;
  const [first, ...linked] = entries.map((entry, i): Tree => {
    const [named = "", ...rest] = entry.split("\0");
    const on = branchIn(rest.find((line) => line.startsWith("branch "))?.slice("branch ".length) ?? "");
    const path = named.replace(/^worktree /, "");
    const rebased = on === undefined ? halfway?.get(i ? path : "") : undefined;
    return { path, branch: on ?? rebased, isRebasing: rebased !== undefined };
  });
  if (!first) return [];
  // Git gives the main one by its git folder when that's kept elsewhere. Asked from a linked one, nothing says where the
  // main one is then, nor is there one in a bare repo: the git folder stands for it, there whatever is removed.
  isGitFolder(first.path);
  const main = mainCheckout(cwd);
  return [main && !linked.some(({ path }) => same(path, main)) ? { ...first, path: main } : first, ...linked];
}

/** The branch each checkout halfway through a rebase had, which git says is on none: by its folder, "" for the main one. */
function rebases(cwd: string): Map<string, string> {
  const main = ask(["rev-parse", "--path-format=absolute", "--git-common-dir"], cwd);
  const linked = join(main, "worktrees");
  const own = isFolder(linked) ? readdirSync(linked).map((id) => join(linked, id)) : [];
  const found = new Map<string, string>();
  for (const folder of [main, ...own]) {
    const file = ["rebase-merge", "rebase-apply"].map((state) => join(folder, state, "head-name")).find(existsSync);
    const branch = file && branchIn(readFileSync(file, "utf8").trimEnd());
    const top = () => dirname(resolve(folder, readFileSync(join(folder, "gitdir"), "utf8").trim()));
    if (branch) found.set(folder === main ? "" : top(), branch);
  }
  return found;
}

/**
 * Has git forget a checkout deleted by hand that still holds one of these branches. No other: its folder may only be
 * out of reach, on a disk that isn't plugged in.
 */
export function forgetGone(cwd: string, names: string[]): void {
  for (const { path, branch = "" } of worktrees(cwd).slice(1))
    if (names.includes(branch) && !existsSync(path)) git(["worktree", "remove", path], cwd);
}

const tried = (ran: Ran, instead?: string) => {
  if (ran.code) throw new Refused(instead ?? ran.err.trim());
};

/**
 * Makes a branch and switches to it, uncommitted changes carried along, and returns what it started from: origin's
 * default branch, fetched, even when the base names it, so new work never starts on a stale local copy; another base
 * (stacking) as it is here, else origin's. With no origin, a local branch. Changes that clash stay put, never stashed.
 */
export function newBranch(cwd: string, name: string, base?: string): string {
  const from = branchStart(cwd, name, base);
  tried(switched(cwd, name, "--no-track", "-c", name, startOf(cwd, from)));
  return from.replace(/^refs\/remotes\//, "");
}

/** What a new branch starts from, fetched, its name free here and on origin: its base, or the commit given instead. */
export function branchStart(cwd: string, name: string, base?: string, commit?: string): string {
  if (hasBranch(name, cwd)) throw new Refused(`branch ${name} already exists here`);
  if (originOf(cwd)) return fromOrigin(cwd, name, base, commit);
  if (commit) return commit;
  const from = base ?? defaultBranch(cwd);
  if (!hasBranch(from, cwd)) throw new Refused(`no branch ${from} here`);
  return from;
}

function fromOrigin(cwd: string, name: string, given?: string, commit?: string): string {
  const { code } = git(["ls-remote", "--exit-code", "origin", headOf(name)], cwd);
  if (code === 0) throw new Refused(`branch ${name} already exists on origin`);
  if (code !== 2) throw new Refused(`can't reach origin to check whether ${name} is taken`);
  if (commit) return commit;
  const main = defaultBranch(cwd);
  const base = given ?? main;
  if (base !== main && hasBranch(base, cwd)) return base;
  const lost = base === main ? `can't fetch origin/${base}` : `no branch ${base} here or on origin`;
  tried(fetchBranch(cwd, base), lost);
  return originsOf(base);
}

/**
 * Renames a branch, and the checkout wbc made for it, which is named after it. One that can't be moved stays where it is,
 * saying why.
 */
export function renameBranch(cwd: string, from: string, to: string): string {
  const main = mainOf(cwd);
  forgetGone(main, [from]);
  tried(git(["branch", "-m", from, to], main));
  const said = `renamed ${from} to ${to}`;
  const at = worktrees(main).find(({ branch }) => branch === to)?.path;
  if (!at || !isOurs(main, at, from)) return said;
  const top = planCheckout(main, to);
  // git would move it into a folder that's there.
  const { code, err } = existsSync(top)
    ? { code: 1, err: `${top} is taken` }
    : git(["worktree", "move", at, top], main);
  if (code) return `${said}, its checkout still ${at}: ${err.trim()}`;
  // What set it up runs again: an install may hold the path it was made at.
  keepRecord(main, top, { isMade: true, ran: [] });
  return `${said}, its checkout now ${top}`;
}

/**
 * Cleans up after a merge, in the main checkout wherever it's run: Claude Code stops a session in a worktree from going
 * there itself, and that worktree may be one that goes. Fetches, leaves the branch checked out there for the default
 * one if it's to go, then deletes each branch whose work is all in origin's default branch (the local one with no
 * origin), squashed or not, as `alreadyIn` tells: never the default one itself, nor the one it's checked against, whose
 * work is always in it. A checkout wbc made for a plan's PR goes with its branch, never one with uncommitted work, nor any
 * other checkout. One on a branch that isn't to go is never switched: another session may be at work there; nor is the
 * default branch moved up under uncommitted changes. Says what it did with each, and why it kept one.
 */
export function pruneBranches(from: string, names: string[], given = defaultBranch(from)): string {
  // A bare repo has no main checkout, so there it's the one this runs in.
  const cwd = mainCheckout(from) ?? from;
  const branches = [...new Set(names.map((name) => asNamed(name, cwd)))];
  const base = asNamed(given, cwd);
  const hasOrigin = originOf(cwd) !== undefined;
  const current = () => branchHere(cwd);
  const onto = hasOrigin ? originsOf(base) : headOf(base);
  const said = hasOrigin ? `origin/${base}` : base;
  const all = `kept ${branches.join(", ")}`;
  if (hasOrigin) {
    // The base along with whatever this clone was made to fetch, which can leave it out.
    const also = ["-c", `remote.origin.fetch=${refspecOf(base)}`];
    const whole = reach([...also, "fetch", "-q", "--prune", "origin"], cwd);
    // A clone of one branch alone asks for that one too, which goes from origin when it's merged.
    const { code, err } = isMissing(whole) ? fetchBranch(cwd, base) : whole;
    if (code) throw new Refused(`${all}: fetch failed: ${err.trim()}`);
  }
  forgetGone(cwd, branches);
  // Never the one this runs in, which may go.
  const main = worktrees(cwd)[0]?.path ?? cwd;
  const isIn = alreadyIn(main, onto);
  const trunk = knownDefault(cwd);
  /** Why a branch isn't to go, whatever has it checked out. */
  const staying = (name: string): string | undefined => {
    if (!hasBranch(name, main)) return `${name}: no local branch`;
    if (name === trunk) return `kept ${name}: it's the default branch`;
    if (name === base) return `kept ${name}: it's the branch work is merged into`;
    // Exit 1 is only a conflict; above 1, git couldn't run it.
    if (git(["merge-tree", "--write-tree", onto, headOf(name)], main).code > 1)
      return `kept ${name}: git merge-tree --write-tree failed: it needs git 2.38 or later`;
    return isIn(headOf(name)) ? undefined : `kept ${name}: not fully merged into ${said}`;
  };
  const stays = new Map(branches.map((name) => [name, staying(name)]));
  const here = current();
  const isGoing = stays.has(here) && !stays.get(here);
  // Known before anything is switched, so a refusal leaves the checkout where it was.
  if (hasOrigin && (isGoing || here === base) && !hasEdits(cwd) && hasBranch(base, cwd))
    if (!isWithin(headOf(base), onto, cwd))
      throw new Refused(`${all}: ${base} here can't move up to ${said}: it has commits ${said} lacks`);
  const stay = isGoing ? switchTo(cwd, base) : undefined;
  // Not a pull, which needs a branch that tracks origin's, and may rebase or merge; nor under uncommitted changes.
  const isUnder = hasOrigin && current() === base && !hasEdits(cwd);
  const moved = isUnder ? git(["merge", "-q", "--ff-only", onto], cwd) : undefined;
  if (moved?.code) throw new Refused(`${all}: ${base} here can't move up to ${said}: ${moved.err.trim()}`);
  const outcome = (name: string): string => {
    const why = stays.get(name);
    if (why) return why;
    const { path: at, isRebasing } = worktrees(main).find(({ branch }) => branch === name) ?? {};
    // What it has committed since is on no branch yet.
    if (isRebasing) return `kept ${name}: ${at} is halfway through rebasing it`;
    if (at && !isOurs(main, at, name))
      return stay && same(at, topOf(cwd))
        ? `kept ${name}: still checked out in ${at} (${stay})`
        : `kept ${name}: checked out in a worktree`;
    if (at) {
      const waiting = uncommitted(at);
      if (waiting.length) return `kept ${name} and its checkout ${at}: uncommitted ${waiting.join(", ")}`;
      const { code: failed, err } = git(["worktree", "remove", at], main);
      if (failed) return `kept ${name} and its checkout ${at}: ${err.trim().split("\n")[0]}`;
    }
    if (git(["branch", "-q", "-D", name], main).code) return `kept ${name}: git branch -D failed`;
    return `deleted ${name}${at ? ` and its checkout ${at}` : ""}`;
  };
  return branches.map(outcome).join("\n");
}

/** Whether a file git tracks has changes that aren't committed. */
const hasEdits = (cwd: string) => ask(["status", "--porcelain", "-z", "--untracked-files=no"], cwd) !== "";

/** Switches a checkout to a branch, or says why it stays where it is. */
function switchTo(cwd: string, branch: string): string | undefined {
  const [own, shared] = ask(["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], cwd).split("\n");
  if (own !== shared) return "a linked worktree keeps its branch";
  if (hasEdits(cwd)) return "uncommitted changes";
  const plain = switched(cwd, branch);
  // Not here yet, and git looks for it only among what this clone was made to fetch.
  const isUnfound = plain.code && !hasBranch(branch, cwd);
  const { code, err } = isUnfound ? switched(cwd, branch, "-c", branch, originsOf(branch)) : plain;
  return code ? `couldn't switch to ${branch}: ${err.split("\n")[0]}` : undefined;
}

/**
 * Merges a finished branch in a repo with no origin, where there's no pull request to do it: moves the base it was cut
 * from up to it, fast-forward only, in whichever checkout holds the base, then prunes it. A base that has moved on,
 * another plan's work say, is taken in first and the repo's checks run again. The base is given, never guessed: with the
 * branch checked out and no remote, nothing says which branch is the default one. `checks`: those kept for the branch.
 */
export function mergeBranch(cwd: string, name: string, base: string, checks: string[] | undefined): string {
  if (originOf(cwd)) throw new Refused(`this repo has an origin remote, so ${name} goes through a PR`);
  for (const each of [name, base]) if (!hasBranch(each, cwd)) throw new Refused(`no local branch ${each}`);
  if (name === base) throw new Refused(`${name} is its own base: nothing to merge`);
  forgetGone(cwd, [name, base]);
  const halfway = worktrees(cwd).find(({ branch, isRebasing }) => isRebasing && (branch === name || branch === base));
  if (halfway)
    throw new Refused(
      `${halfway.path} is halfway through rebasing ${halfway.branch}: finish that there (\`git rebase --continue\`), or drop it (\`git rebase --abort\`), then the same command`,
    );
  const [onto, head] = [headOf(base), headOf(name)];
  const isBehind = !isWithin(onto, head, cwd);
  const caught = isBehind ? `${catchUp(cwd, name, base, checks)}\n` : "";
  const at = worktrees(cwd).find(({ branch }) => branch === base);
  tried(at ? git(["merge", "-q", "--ff-only", head], at.path) : git(["fetch", "-q", ".", `${head}:${onto}`], cwd));
  const now = ask(["rev-parse", "--short", onto], cwd);
  return `${caught}merged ${name} into ${base}, now at ${now}\n${pruneBranches(cwd, [name], base)}`;
}

/**
 * What a base stands for: origin's own version of the default branch, fetched when it's `fresh` that's wanted or none is
 * here yet, else the branch here, by its whole name.
 */
export function baseRef(cwd: string, base: string, fresh = false): string {
  const onOrigin = originsOf(base);
  const isHere = hasBranch(base, cwd);
  const none = new Refused(`no branch ${base} here or on origin`);
  if (isHere && (!originOf(cwd) || base !== defaultBranch(cwd))) return headOf(base);
  if (!originOf(cwd)) throw none;
  if (!fresh && hasRef(onOrigin, cwd)) return onOrigin;
  const { code, err } = fetchBranch(cwd, base);
  if (!code) return onOrigin;
  if (isHere && !fresh) return headOf(base);
  throw isMissing({ err }) ? none : new Refused(`can't fetch origin/${base}`);
}

/**
 * What a rebase onto a base takes to lose no work. Left to itself, git skips each commit the base has had word for word:
 * right while the base still has its work, however changed since, and a loss once that was taken out.
 */
export function keeping(cwd: string, onto: string): string[] {
  const top = topOf(cwd);
  const alike = (side: string, ...range: string[]) =>
    askEach(["rev-list", "--topo-order", "--cherry-mark", side, ...range], top).flatMap((line) =>
      line.startsWith("=") ? [line.slice(1)] : [],
    );
  const isOut = (commit: string) => {
    const from = `${commit}^`;
    const [version] = alike("--left-only", `${onto}...${commit}`, `^${from}`);
    if (!version) return false;
    const paths = askEach(["diff", "--name-only", "-z", "--no-renames", from, commit, "--"], top);
    return wasTakenOut(top, { from, commit, version, onto }, namesSince(top, version, onto, paths));
  };
  return alike("--right-only", `${onto}...HEAD`).some(isOut) ? ["--reapply-cherry-picks"] : [];
}

/** Rebases a branch onto its base where it's checked out and runs its checks, or leaves it as it was, saying why. */
function catchUp(cwd: string, name: string, base: string, checks: string[] | undefined): string {
  const top = worktrees(cwd).find(({ branch }) => branch === name)?.path;
  if (!top || !checks)
    throw new Refused(
      `${base} has commits ${name} lacks: rebase ${name} onto ${base}, run the tests again, then merge`,
    );
  const waiting = uncommitted(top);
  if (waiting.length)
    throw new Refused(`${base} has commits ${name} lacks, and ${top} has uncommitted changes: ${waiting.join(", ")}`);
  const was = ask(["rev-parse", "HEAD"], top);
  // Its short name, or as much of the whole one as a tag called the same leaves clear.
  const keep = keeping(top, headOf(base));
  const rebasing = `\`git ${["rebase", ...keep, quote(readable(headOf(base), top))].join(" ")}\` in ${top}`;
  const { code, out, err } = git(["rebase", "-q", ...keep, headOf(base)], top);
  if (code) {
    git(["rebase", "--abort"], top);
    throw new Refused(
      `${base} has commits ${name} lacks, and they conflict, so ${name} is as it was. Where both sides' intent is clear: ${rebasing}, the tests again, then the same command; else stop.\n${`${out}${err}`.trim()}`,
    );
  }
  const failed = checks.map((check) => ({ check, ...runCheck(check, top) })).filter((ran) => ran.code);
  if (!failed.length) return `rebased ${name} onto ${base}, which had moved on; its checks pass`;
  ask(["reset", "-q", "--hard", was], top);
  const said = failed.map(({ check, code: exit, out: text }) => `${check}\nexit ${exit}\n${text}`).join("\n\n");
  throw new Refused(
    `${base} has commits ${name} lacks, and with them a check fails, so ${name} is as it was: the two need fitting together. ${rebasing}, fix what fails, commit it, then the same command.\n\n${said}`,
  );
}

/**
 * Tells whether a base has a commit's changes already, squashed or not, though someone changed the same lines since:
 * where merging it now conflicts, the versions of its files the base has had since they parted say, newest first, under
 * whatever name. Never so once any of the work was taken out again, by a version since the one that had it all too, since
 * whoever puts it back needs the branch.
 */
export function alreadyIn(cwd: string, onto: string): (commit: string) => boolean {
  // From the top, since git merge-tree names files from the folder it runs in and git diff from the top. A bare repo has
  // none to go up to.
  const top = join(cwd, ask(["rev-parse", "--show-cdup"], cwd));
  const could = mayHave(top, onto);
  return (commit) => {
    const now = brings(top, onto, commit);
    if (now !== undefined) return !now;
    const from = git(["merge-base", onto, commit], top).out.trim();
    if (!from) return false;
    const paths = askEach(["diff", "--name-only", "-z", "--no-renames", from, commit, "--"], top);
    const names = namesSince(top, from, onto, paths);
    // Named by itself, since a log of some files leaves it out when it's a merge whose first parent is older than `from`.
    const first = askEach(["rev-list", "--first-parent", `${from}..${onto}`], top).at(-1);
    if (!first || !could({ from, first, commit, names })) return false;
    const log = ["log", "--first-parent", "--format=%H", `${first}..${onto}`, ...only(names)];
    for (const version of [...askEach(log, top), first]) {
      const then = brings(top, version, commit);
      if (then) return false;
      if (then === false) return !wasTakenOut(top, { from, commit, version, onto }, names);
    }
    return false;
  };
}

/**
 * Whether merging a commit into a base would change any file, one that only one of them still has included; undefined
 * when all it would change are lines that conflict.
 */
function brings(cwd: string, base: string, commit: string): boolean | undefined {
  const { code, out } = git(["merge-tree", "--write-tree", "-z", base, commit], cwd);
  if (code > 1) return true;
  const [tree = "", ...rest] = out.split("\0");
  // `<mode> <object> <stage>\t<path>` for each side that has a conflicted file: 1 where they parted, 2 the base, 3 the
  // commit.
  const sides = new Map<string, string>();
  for (const line of rest.slice(0, rest.indexOf(""))) {
    const [, side = "", path = ""] = /^\d+ \w+ (\d)\t(.*)$/s.exec(line) ?? [];
    sides.set(path, `${sides.get(path) ?? ""}${side}`);
  }
  if ([...sides.values()].some((of) => !of.endsWith("23"))) return true;
  const changed = askEach(["diff", "--name-only", "-z", "--no-renames", base, tree, "--"], cwd);
  if (changed.some((path) => !sides.has(path))) return true;
  return code ? undefined : false;
}

/**
 * Rebases the checked out branch onto origin's base, fetched, only when it needs it: it holds commits whose changes the
 * base already has (one it was stacked on, merged since, squashed or not), which go, with everything older; or it
 * conflicts. A rebase that stops on a conflict stays in progress.
 */
export function rebaseBranch(cwd: string, base: string): string {
  const onto = originsOf(base);
  tried(fetchBranch(cwd, base), `couldn't fetch ${base} from origin`);
  const isIn = alreadyIn(cwd, onto);
  // Newest first.
  for (const commit of askEach(["rev-list", `${onto}..HEAD`], cwd)) {
    if (!isIn(commit)) continue;
    rebase(cwd, base, ["--onto", onto, commit]);
    const short = ask(["rev-parse", "--short", commit], cwd);
    return `rebased onto origin/${base}, dropping ${short} and older: ${base} already has their changes`;
  }
  const { code } = git(["merge-tree", "--write-tree", onto, "HEAD"], cwd);
  if (code > 1) throw new Refused("git merge-tree failed: needs git 2.38 or later");
  if (code === 0) return `no rebase needed: no merged work, and it merges cleanly into origin/${base}`;
  rebase(cwd, base, [...keeping(cwd, onto), onto]);
  return `rebased onto origin/${base}: it conflicted with ${base}`;
}

function rebase(cwd: string, base: string, args: string[]): void {
  const { code, out, err } = git(["rebase", ...args], cwd);
  if (!code) return;
  const said = `${out}${err}`.trim();
  // git keeps this ref while a rebase waits on a conflict, and only then.
  if (git(["rev-parse", "--verify", "-q", "REBASE_HEAD"], cwd).code) throw new Refused(said);
  throw new Refused(
    `${said}\nstopped on a conflict rebasing onto origin/${base}: resolve it, then git rebase --continue; or git rebase --abort`,
  );
}
