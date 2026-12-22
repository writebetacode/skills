import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fetchPull, pullHere } from "./pull.ts";
import { mainCheckout, mainOf, repoName } from "./repo.ts";
import { git, Refused } from "./shell.ts";
import { moveNote, setProperty } from "./vault/note.ts";

/** Where a review keeps its copy of the code, by its file's name: <repo>-<number>. */
const copyOf = (name: string) => join(tmpdir(), `review-${name}`);

/**
 * Fetches a pull request and checks its code out in the review's own copy, made the first time, so what's read is what
 * would merge, whatever the checkout here holds. Never by force: a copy someone worked in stays as it is.
 */
export function fetchReview(cwd: string, given?: string): string {
  const found = pullHere(cwd, given);
  const { code, pull } = found;
  const { base } = fetchPull(cwd, found);
  const main = mainOf(cwd);
  const copy = copyOf(`${repoName(cwd).name}-${pull.number}`);
  if (existsSync(copy) && mainCheckout(copy) !== main)
    throw new Refused(`${copy} is there already and isn't this repo's: move it away first`);
  git(["worktree", "prune"], main);
  const { code: failed, err } = existsSync(copy)
    ? git(["checkout", "-q", "--detach", pull.head], copy)
    : git(["worktree", "add", "-q", "--detach", copy, pull.head], main);
  if (failed) throw new Refused(`couldn't check ${pull.name} out in ${copy}: ${err.trim()}`);
  const links = code.link(pull.head, "<path>", "<line>", "<last line>");
  return `head: ${pull.head}\nbase: ${base}\ncode: ${copy}\npermalink: ${links}`;
}

/**
 * Files away the review of a pull request that's merged or closed, whichever skill gets there first: removes the
 * review's copy of the code, never by force, then moves the file from active/ to merged/ or closed/ beside it, its
 * status to match. Says where it went, and what it kept and why.
 */
export function fileReview(cwd: string, given: string, state: "merged" | "closed", checkout = "."): string {
  const file = resolve(cwd, given);
  if (!existsSync(file)) throw new Refused(`no such review file: ${given}`);
  const name = basename(file, ".md");
  const kept = removeCode(resolve(cwd, checkout), name);
  const to = moveNote(cwd, file, join(dirname(dirname(file)), state));
  setProperty(cwd, to, "status", [state]);
  return [...kept, `filed ${to}`].join("\n");
}

/** Removes a review's copy of the code, never by force; what it kept, and why. */
export function removeCode(checkout: string, name: string): string[] {
  const copy = copyOf(name);
  if (!existsSync(copy)) {
    // Gone after a restart, say, but still on its repo's list, where the next review's copy couldn't be made.
    const main = mainCheckout(checkout);
    if (main) git(["worktree", "prune"], main);
    return [];
  }
  const main = mainCheckout(copy);
  if (!main) return [`kept ${copy}: not a worktree of a repo here`];
  const { code, err } = git(["worktree", "remove", copy], main);
  return code ? [`kept ${copy}: ${err.trim().split("\n")[0]}`] : [];
}
