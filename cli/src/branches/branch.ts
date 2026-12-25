import { dirname, join } from "node:path";
import { defaultBranch, hasBranch, mainCheckout, originOf } from "../repo/repo.ts";
import { ask, changes, git, quote, type Ran, Refused, runCheck, same } from "../shell.ts";
import { literal, mayHave, namesSince, wasTakenOut } from "./taken-out.ts";

/**
 * git, for a command that reads the remote: two sessions fetching at once can trip over each other's lock on a branch's
 * ref, so a failure that says so gets one more try.
 */
export function reach(args: string[], cwd: string): Ran {
  const ran = git(args, cwd);
  return ran.code && /cannot lock ref|unable to create '[^']*\.lock'/i.test(ran.err) ? git(args, cwd) : ran;
}

type Tree = { path: string; branch: string | undefined };

/** A repo's worktrees, the main checkout first, or a bare repo's folder: each one's folder and the branch it's on. */
export function worktrees(cwd: string): Tree[] {
  const [first, ...linked] = ask(["worktree", "list", "--porcelain", "-z"], cwd)
    .split("\0\0")
    .filter(Boolean)
    .map((entry): Tree => {
      const [path = "", ...rest] = entry.split("\0");
      const on = rest.find((line) => line.startsWith("branch "));
      return { path: path.replace(/^worktree /, ""), branch: on?.replace("branch refs/heads/", "") };
    });
  if (!first) return [];
  // Git gives the main one by its git folder when that's kept elsewhere. Asked from a linked one, nothing says where the
  // main one is then, nor is there one in a bare repo: the git folder stands for it, there whatever is removed.
  const main = mainCheckout(cwd);
  return [main && !linked.some(({ path }) => same(path, main)) ? { ...first, path: main } : first, ...linked];
}

/** Where each PR of a plan has a checkout of its own, inside the repo's main one. */
export const PLAN_FOLDER = ".worktrees";
/** Whether a folder is one of the checkouts made for plans. */
export const isPlanFolder = (main: string, top: string): boolean => same(dirname(top), join(main, PLAN_FOLDER));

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
  tried(git(["switch", "-q", "--no-track", "-c", name, from], cwd));
  return from;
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
  const { code } = git(["ls-remote", "--exit-code", "origin", `refs/heads/${name}`], cwd);
  if (code === 0) throw new Refused(`branch ${name} already exists on origin`);
  if (code !== 2) throw new Refused(`can't reach origin to check whether ${name} is taken`);
  if (commit) return commit;
  const main = defaultBranch(cwd);
  const base = given ?? main;
  if (base !== main && hasBranch(base, cwd)) return base;
  const lost = base === main ? `can't fetch origin/${base}` : `no branch ${base} here or on origin`;
  tried(reach(["fetch", "-q", "origin", base], cwd), lost);
  return `origin/${base}`;
}

/**
 * Cleans up after a merge, in the main checkout wherever it's run: Claude Code stops a session in a worktree from going
 * there itself, and that worktree may be one that goes. Fetches, leaves the branch checked out there for the default
 * one if it's to go, then deletes each branch whose work is all in origin's default branch (the local one with no
 * origin), squashed or not, as `alreadyIn` tells. A checkout made for a plan's PR goes with its
 * branch, never one with uncommitted work, nor any other checkout. One on a branch that isn't to go is never switched:
 * another session may be at work there; nor is the default branch moved up under uncommitted changes. Says what it did
 * with each, and why it kept one.
 */
export function pruneBranches(from: string, branches: string[], base = defaultBranch(from)): string {
  // A bare repo has no main checkout, so there it's the one this runs in.
  const cwd = mainCheckout(from) ?? from;
  const hasOrigin = originOf(cwd) !== undefined;
  const current = () => ask(["branch", "--show-current"], cwd);
  const stay = branches.includes(current()) ? switchTo(cwd, base) : undefined;
  const onto = hasOrigin ? `origin/${base}` : base;
  if (hasOrigin) {
    const kept = `kept ${branches.join(", ")}`;
    const { code, err } = reach(["fetch", "-q", "--prune", "origin"], cwd);
    if (code) throw new Refused(`${kept}: fetch failed: ${err.trim()}`);
    // Not a pull, which needs a branch that tracks origin's, and may rebase or merge; nor under uncommitted changes.
    const moved = current() === base && !hasEdits(cwd) ? git(["merge", "-q", "--ff-only", onto], cwd) : undefined;
    if (moved?.code) throw new Refused(`${kept}: ${base} here can't move up to ${onto}: ${moved.err.trim()}`);
  }
  // Never the one this runs in, which may go.
  const main = worktrees(cwd)[0]?.path ?? cwd;
  const isIn = alreadyIn(main, onto);
  const outcome = (name: string): string => {
    if (!hasBranch(name, main)) return `${name}: no local branch`;
    const at = worktrees(main).find(({ branch }) => branch === name)?.path;
    const isPlans = at !== undefined && isPlanFolder(main, at);
    if (at && !isPlans)
      return stay && same(at, ask(["rev-parse", "--show-toplevel"], cwd))
        ? `kept ${name}: still checked out in ${at} (${stay})`
        : `kept ${name}: checked out in a worktree`;
    // Exit 1 is only a conflict; above 1, git couldn't run it.
    if (git(["merge-tree", "--write-tree", onto, name], main).code > 1)
      return `kept ${name}: git merge-tree --write-tree failed: it needs git 2.38 or later`;
    if (!isIn(name)) return `kept ${name}: not fully merged into ${onto}`;
    if (at) {
      const waiting = changes(at).map(({ path }) => path);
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
const hasEdits = (cwd: string) => ask(["status", "--porcelain", "--untracked-files=no"], cwd) !== "";

/** Switches a checkout to a branch, or says why it stays where it is. */
function switchTo(cwd: string, branch: string): string | undefined {
  const [own, shared] = ask(["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], cwd).split("\n");
  if (own !== shared) return "a linked worktree keeps its branch";
  if (hasEdits(cwd)) return "uncommitted changes";
  const { code, err } = git(["switch", "-q", branch], cwd);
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
  const isBehind = git(["merge-base", "--is-ancestor", base, name], cwd).code !== 0;
  const caught = isBehind ? `${catchUp(cwd, name, base, checks)}\n` : "";
  const at = worktrees(cwd).find(({ branch }) => branch === base);
  tried(at ? git(["merge", "-q", "--ff-only", name], at.path) : git(["fetch", "-q", ".", `${name}:${base}`], cwd));
  const now = ask(["rev-parse", "--short", base], cwd);
  return `${caught}merged ${name} into ${base}, now at ${now}\n${pruneBranches(cwd, [name], base)}`;
}

/** What a base stands for: origin's own version of the default branch, `fresh` fetching it, else the branch here. */
export function baseRef(cwd: string, base: string, fresh = false): string {
  const onOrigin = `origin/${base}`;
  const isHere = hasBranch(base, cwd) && base !== defaultBranch(cwd);
  if (!originOf(cwd) || isHere) return base;
  if (fresh) tried(reach(["fetch", "-q", "origin", base], cwd), `can't fetch ${onOrigin}`);
  return git(["rev-parse", "-q", "--verify", onOrigin], cwd).code ? base : onOrigin;
}

/** Rebases a branch onto its base where it's checked out and runs its checks, or leaves it as it was, saying why. */
function catchUp(cwd: string, name: string, base: string, checks: string[] | undefined): string {
  const top = worktrees(cwd).find(({ branch }) => branch === name)?.path;
  if (!top || !checks)
    throw new Refused(
      `${base} has commits ${name} lacks: rebase ${name} onto ${base}, run the tests again, then merge`,
    );
  const waiting = changes(top).map(({ path }) => path);
  if (waiting.length)
    throw new Refused(`${base} has commits ${name} lacks, and ${top} has uncommitted changes: ${waiting.join(", ")}`);
  const was = ask(["rev-parse", "HEAD"], top);
  const { code, out, err } = git(["rebase", "-q", base], top);
  if (code) {
    git(["rebase", "--abort"], top);
    throw new Refused(
      `${base} has commits ${name} lacks, and they conflict, so ${name} is as it was. Where both sides' intent is clear: \`git rebase ${quote(base)}\` in ${top}, the tests again, then the same command; else stop.\n${`${out}${err}`.trim()}`,
    );
  }
  const failed = checks.map((check) => ({ check, ...runCheck(check, top) })).filter((ran) => ran.code);
  if (!failed.length) return `rebased ${name} onto ${base}, which had moved on; its checks pass`;
  ask(["reset", "-q", "--hard", was], top);
  const said = failed.map(({ check, code: exit, out: text }) => `${check}\nexit ${exit}\n${text}`).join("\n\n");
  throw new Refused(
    `${base} has commits ${name} lacks, and with them a check fails, so ${name} is as it was: the two need fitting together. \`git rebase ${quote(base)}\` in ${top}, fix what fails, commit it, then the same command.\n\n${said}`,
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
    const paths = namesIn(ask(["diff", "--name-only", "-z", "--no-renames", from, commit], top));
    const names = namesSince(top, from, onto, paths);
    // Named by itself, since a log of some files leaves it out when it's a merge whose first parent is older than `from`.
    const first = ask(["rev-list", "--first-parent", `${from}..${onto}`], top)
      .split("\n")
      .at(-1);
    if (!first || !could({ from, first, commit, names })) return false;
    const log = ["log", "--first-parent", "--format=%H", `${first}..${onto}`, "--", ...names.map(literal)];
    for (const version of [...ask(log, top).split("\n").filter(Boolean), first]) {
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
  const changed = namesIn(ask(["diff", "--name-only", "-z", "--no-renames", base, tree], cwd));
  if (changed.some((path) => !sides.has(path))) return true;
  return code ? undefined : false;
}

/** The names in a list git ends each of with a NUL. */
const namesIn = (list: string): string[] => list.split("\0").filter(Boolean);

/**
 * Rebases the checked out branch onto origin's base, fetched, only when it needs it: it holds commits whose changes the
 * base already has (one it was stacked on, merged since, squashed or not), which go, with everything older; or it
 * conflicts. A rebase that stops on a conflict stays in progress.
 */
export function rebaseBranch(cwd: string, base: string): string {
  const onto = `origin/${base}`;
  tried(reach(["fetch", "-q", "origin", base], cwd), `couldn't fetch ${base} from origin`);
  const isIn = alreadyIn(cwd, onto);
  // Newest first.
  for (const commit of ask(["rev-list", `${onto}..HEAD`], cwd)
    .split("\n")
    .filter(Boolean)) {
    if (!isIn(commit)) continue;
    rebase(cwd, onto, ["--onto", onto, commit]);
    const short = ask(["rev-parse", "--short", commit], cwd);
    return `rebased onto ${onto}, dropping ${short} and older: ${base} already has their changes`;
  }
  const { code } = git(["merge-tree", "--write-tree", onto, "HEAD"], cwd);
  if (code > 1) throw new Refused("git merge-tree failed: needs git 2.38 or later");
  if (code === 0) return `no rebase needed: no merged work, and it merges cleanly into ${onto}`;
  rebase(cwd, onto, [onto]);
  return `rebased onto ${onto}: it conflicted with ${base}`;
}

function rebase(cwd: string, onto: string, args: string[]): void {
  const { code, out, err } = git(["rebase", ...args], cwd);
  if (!code) return;
  const said = `${out}${err}`.trim();
  // git keeps this ref while a rebase waits on a conflict, and only then.
  if (git(["rev-parse", "--verify", "-q", "REBASE_HEAD"], cwd).code) throw new Refused(said);
  throw new Refused(
    `${said}\nstopped on a conflict rebasing onto ${onto}: resolve it, then git rebase --continue; or git rebase --abort`,
  );
}
