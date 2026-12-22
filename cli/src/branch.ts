import { defaultBranch, hasBranch, originOf } from "./repo.ts";
import { ask, git, type Ran, Refused } from "./shell.ts";

/**
 * git, for a command that reads the remote: two sessions fetching at once can trip over each other's lock on a branch's
 * ref, so a failure that says so gets one more try.
 */
export function reach(args: string[], cwd: string): Ran {
  const ran = git(args, cwd);
  return ran.code && /cannot lock ref|unable to create '[^']*\.lock'/i.test(ran.err) ? git(args, cwd) : ran;
}

/** A repo's worktrees, the main checkout first: each one's folder and the branch it's on. */
export const worktrees = (cwd: string): { path: string; branch: string | undefined }[] =>
  ask(["worktree", "list", "--porcelain", "-z"], cwd)
    .split("\0\0")
    .filter(Boolean)
    .map((entry) => {
      const [first = "", ...rest] = entry.split("\0");
      const on = rest.find((line) => line.startsWith("branch "));
      return { path: first.replace(/^worktree /, ""), branch: on?.replace("branch refs/heads/", "") };
    });

const tried = (ran: Ran, instead?: string) => {
  if (ran.code) throw new Refused(instead ?? ran.err.trim());
};

/**
 * Makes a branch and switches to it, uncommitted changes carried along, and returns what it started from: origin's
 * default branch, fetched, even when the base names it, so new work never starts on a stale local copy; another base
 * (stacking) as it is here, else origin's. With no origin, a local branch. Changes that clash stay put, never stashed.
 */
export function newBranch(cwd: string, name: string, base?: string): string {
  if (hasBranch(name, cwd)) throw new Refused(`branch ${name} already exists here`);
  const from = originOf(cwd) ? fromOrigin(cwd, name, base) : (base ?? defaultBranch(cwd));
  if (!originOf(cwd) && !hasBranch(from, cwd)) throw new Refused(`no branch ${from} here`);
  tried(git(["switch", "-q", "--no-track", "-c", name, from], cwd));
  return from;
}

function fromOrigin(cwd: string, name: string, given?: string): string {
  const { code } = git(["ls-remote", "--exit-code", "origin", `refs/heads/${name}`], cwd);
  if (code === 0) throw new Refused(`branch ${name} already exists on origin`);
  if (code !== 2) throw new Refused(`can't reach origin to check whether ${name} is taken`);
  const main = defaultBranch(cwd);
  const base = given ?? main;
  if (base !== main && hasBranch(base, cwd)) return base;
  const lost = base === main ? `can't fetch origin/${base}` : `no branch ${base} here or on origin`;
  tried(reach(["fetch", "-q", "origin", base], cwd), lost);
  return `origin/${base}`;
}

/**
 * Cleans up after a merge: switches to the default branch and moves it up to origin's, where the checkout can, then
 * deletes each branch that's checked out nowhere and whose work is all in origin's default branch (the local one with no
 * origin): merging it would change nothing, so a squash merge counts. Says what it did with each, and why it kept one.
 */
export function pruneBranches(cwd: string, branches: string[], base = defaultBranch(cwd)): string {
  const hasOrigin = originOf(cwd) !== undefined;
  const stay = switchTo(cwd, base);
  const onto = hasOrigin ? `origin/${base}` : base;
  if (hasOrigin) {
    const kept = `kept ${branches.join(", ")}`;
    const { code, err } = reach(["fetch", "-q", "--prune", "origin"], cwd);
    if (code) throw new Refused(`${kept}: fetch failed: ${err.trim()}`);
    // Not a pull, which needs a branch that tracks origin's, and may rebase or merge.
    const moved = stay ? undefined : git(["merge", "-q", "--ff-only", onto], cwd);
    if (moved?.code) throw new Refused(`${kept}: ${base} here can't move up to ${onto}: ${moved.err.trim()}`);
  }
  const here = ask(["branch", "--show-current"], cwd);
  const tree = ask(["rev-parse", `${onto}^{tree}`], cwd);
  const outcome = (name: string): string => {
    if (!hasBranch(name, cwd)) return `${name}: no local branch`;
    if (stay && name === here) return `kept ${name}: still checked out here (${stay})`;
    if (worktrees(cwd).some(({ branch }) => branch === name)) return `kept ${name}: checked out in a worktree`;
    // Exit 1 is a conflict, so not merged; above 1, git couldn't run it.
    const { code, out } = git(["merge-tree", "--write-tree", onto, name], cwd);
    if (code > 1) return `kept ${name}: git merge-tree --write-tree failed: it needs git 2.38 or later`;
    if (out.trim() !== tree) return `kept ${name}: not fully merged into ${onto}`;
    return git(["branch", "-q", "-D", name], cwd).code ? `kept ${name}: git branch -D failed` : `deleted ${name}`;
  };
  return branches.map(outcome).join("\n");
}

/** Switches a checkout to a branch, or says why it stays where it is. */
function switchTo(cwd: string, branch: string): string | undefined {
  const [own, shared] = ask(["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], cwd).split("\n");
  if (own !== shared) return "a linked worktree keeps its branch";
  if (ask(["status", "--porcelain", "--untracked-files=no"], cwd)) return "uncommitted changes";
  const { code, err } = git(["switch", "-q", branch], cwd);
  return code ? `couldn't switch to ${branch}: ${err.split("\n")[0]}` : undefined;
}

/**
 * Merges a finished branch in a repo with no origin, where there's no pull request to do it: moves the base it was cut
 * from up to it, fast-forward only, in whichever checkout holds the base, then prunes it. The base is given, never
 * guessed: with the branch checked out and no remote, nothing says which branch is the default one.
 */
export function mergeBranch(cwd: string, name: string, base: string): string {
  if (originOf(cwd)) throw new Refused(`this repo has an origin remote, so ${name} goes through a PR`);
  for (const each of [name, base]) if (!hasBranch(each, cwd)) throw new Refused(`no local branch ${each}`);
  if (name === base) throw new Refused(`${name} is its own base: nothing to merge`);
  tried(
    git(["merge-base", "--is-ancestor", base, name], cwd),
    `${base} has commits ${name} lacks: rebase ${name} onto ${base}, run the tests again, then merge`,
  );
  const at = worktrees(cwd).find(({ branch }) => branch === base);
  tried(at ? git(["merge", "-q", "--ff-only", name], at.path) : git(["fetch", "-q", ".", `${name}:${base}`], cwd));
  const now = ask(["rev-parse", "--short", base], cwd);
  return `merged ${name} into ${base}, now at ${now}\n${pruneBranches(cwd, [name], base)}`;
}

/**
 * Rebases the checked out branch onto origin's base, fetched, only when it needs it: it holds commits whose changes the
 * base already has (one it was stacked on, merged since, squashed or not), which go, with everything older; or it
 * conflicts. A rebase that stops on a conflict stays in progress.
 */
export function rebaseBranch(cwd: string, base: string): string {
  const onto = `origin/${base}`;
  tried(reach(["fetch", "-q", "origin", base], cwd), `couldn't fetch ${base} from origin`);
  const tree = ask(["rev-parse", "--verify", `${onto}^{tree}`], cwd);
  const merged = (commit: string) => git(["merge-tree", "--write-tree", onto, commit], cwd);
  // Newest first. A commit whose changes the base already has merges into it without changing its tree.
  for (const commit of ask(["rev-list", `${onto}..HEAD`], cwd)
    .split("\n")
    .filter(Boolean)) {
    if (merged(commit).out.split("\n")[0] !== tree) continue;
    rebase(cwd, onto, ["--onto", onto, commit]);
    const short = ask(["rev-parse", "--short", commit], cwd);
    return `rebased onto ${onto}, dropping ${short} and older: ${base} already has their changes`;
  }
  const { code } = merged("HEAD");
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
