import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readlinkSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { ask, git, Refused } from "../shell.ts";
import { worktrees } from "./branch.ts";

// A throwaway copy of a repo to try things in (a test, a repro, a proof) without touching the checkout.

const NAME = "scratch.";

/**
 * Makes one from HEAD, detached, in a new folder under the temp one, and returns its path. With `changes` it holds the
 * checkout's uncommitted work too: staged and unstaged alike, and new files git doesn't ignore. The checkout is only
 * read.
 */
export function addCopy(cwd: string, changes: boolean): string {
  const top = ask(["rev-parse", "--show-toplevel"], cwd);
  const copy = realpathSync(mkdtempSync(join(tmpdir(), NAME)));
  const made = git(["worktree", "add", "-q", "--detach", copy, "HEAD"], top);
  // With its files there, it's only a hook of the repo's that failed.
  if (made.code && !existsSync(join(copy, ".git"))) {
    rmSync(copy, { recursive: true, force: true });
    throw new Refused(`couldn't make a copy of HEAD: ${made.err.trim()}`);
  }
  if (!changes) return copy;
  // Through a file, since a changed file's text needn't be UTF-8, and in one form whatever the user's settings say.
  const patch = `${copy}.patch`;
  const plain = ["--binary", "--no-ext-diff", "--no-textconv", "--no-color", "--src-prefix=a/", "--dst-prefix=b/"];
  ask(["diff", ...plain, `--output=${patch}`, "HEAD"], top);
  const applied = statSync(patch).size ? git(["apply", "--whitespace=nowarn", patch], copy) : undefined;
  rmSync(patch);
  if (applied?.code) {
    removeCopy(cwd, copy);
    throw new Refused(`the checkout's changes don't apply to a copy of HEAD: ${applied.err.trim()}`);
  }
  for (const file of ask(["ls-files", "-z", "-o", "--exclude-standard"], top).split("\0").filter(Boolean))
    try {
      copyAsIs(join(top, file), join(copy, file));
    } catch (error) {
      removeCopy(cwd, copy);
      throw new Refused(`couldn't copy ${file}: ${(error as Error).message}`);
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
 * Removes a copy `addCopy` made, its uncommitted changes too, and git's record of it, from any folder: the copy names
 * its repo. One already gone, after a restart say, is looked for in the repo of `cwd`. Any other path is refused.
 */
export function removeCopy(cwd: string, path: string): void {
  const given = resolve(cwd, path);
  const copy = existsSync(given) ? realpathSync(given) : given;
  if (!basename(copy).startsWith(NAME)) throw new Refused(`${path} isn't a copy wbc made`);
  const inRepo = (folder: string) => git(["rev-parse", "--git-dir"], folder).code === 0;
  const from = existsSync(copy) && inRepo(copy) ? copy : cwd;
  const [main, ...linked] = worktrees(from);
  if (!main || !linked.some((each) => each.path === copy))
    throw new Refused(`${path} isn't one of this repo's worktrees`);
  ask(["worktree", "remove", "--force", copy], main.path);
  ask(["worktree", "prune"], main.path);
}
