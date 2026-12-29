import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { ask, git, newFiles, topOf } from "../git.ts";
import { PLAIN_DIFF } from "../patch.ts";
import { inTemp, Refused, tempFolder, wordsOf } from "../shell.ts";
import { worktrees } from "./branch.ts";

// A throwaway copy of a repo to try things in (a test, a repro, a proof) without touching the checkout.

const NAME = "scratch.";

/**
 * Makes one from HEAD, detached, in a new folder under the temp one, and returns its path. With `changes` it holds the
 * checkout's uncommitted work too: staged and unstaged alike, and new files git doesn't ignore. The checkout is only
 * read.
 */
export function addCopy(cwd: string, changes: boolean): string {
  const top = topOf(cwd);
  const copy = realpathSync(tempFolder(NAME));
  const made = git(["worktree", "add", "-q", "--detach", copy, "HEAD"], top);
  // With its files there, it's only a hook of the repo's that failed.
  if (made.code && !existsSync(join(copy, ".git"))) {
    rmSync(copy, { recursive: true, force: true });
    throw new Refused(`couldn't make a copy of HEAD: ${made.err.trim()}`);
  }
  if (!changes) return copy;
  // Through a file, since a changed file's text needn't be UTF-8, and in one form whatever the user's settings say.
  const applied = inTemp((folder) => {
    const patch = join(folder, "changes.patch");
    ask(["diff", ...PLAIN_DIFF, "--binary", `--output=${patch}`, "HEAD"], top);
    return statSync(patch).size ? git(["apply", "--whitespace=nowarn", patch], copy) : undefined;
  });
  if (applied?.code) {
    removeCopy(cwd, copy);
    throw new Refused(`the checkout's changes don't apply to a copy of HEAD: ${applied.err.trim()}`);
  }
  for (const file of newFiles(top))
    try {
      copyAsIs(join(top, file), join(copy, file));
    } catch (error) {
      removeCopy(cwd, copy);
      throw new Refused(`couldn't copy ${file}: ${wordsOf(error)}`);
    }
  return copy;
}

/** Copies a file or folder, a link as the link it is: `cpSync` fails on one that leads nowhere. */
export function copyAsIs(from: string, to: string): void {
  if (lstatSync(from).isSymbolicLink()) {
    mkdirSync(dirname(to), { recursive: true });
    symlinkSync(readlinkSync(from), to);
  } else cpSync(from, to, { recursive: true, verbatimSymlinks: true });
}

/**
 * Removes a copy `addCopy` made, its uncommitted changes too, and git's record of it: one of `cwd`'s repo, or from any
 * folder one of the repo its .git leads to, which another checkout's, copied over it, can change. Any other is refused.
 */
export function removeCopy(cwd: string, path: string): void {
  const given = resolve(cwd, path);
  const copy = existsSync(given) ? realpathSync(given) : given;
  if (!basename(copy).startsWith(NAME)) throw new Refused(`${path} isn't a copy wbc made`);
  const inRepo = (folder: string) => git(["rev-parse", "--git-dir"], folder).code === 0;
  const [main] =
    [cwd, copy]
      .filter((folder) => existsSync(folder) && inRepo(folder))
      .map(worktrees)
      .find(([first, ...linked]) => first?.path !== copy && linked.some((each) => each.path === copy)) ?? [];
  if (!main) throw new Refused(`${path} isn't one of this repo's worktrees: run this in the repo it was copied from`);
  // Its folder first: git won't remove one whose .git leads elsewhere.
  rmSync(copy, { recursive: true, force: true });
  ask(["worktree", "remove", "--force", copy], main.path);
}
