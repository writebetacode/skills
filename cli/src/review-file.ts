import { existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { mainCheckout } from "./repo.ts";
import { git, Refused } from "./shell.ts";
import { moveNote, setProperty } from "./vault/note.ts";

/**
 * Files away the review of a pull request that's merged or closed, whichever skill gets there first: removes the
 * review's copy of the code, never by force, and its folder of drafts, then moves the file from active/ to merged/ or
 * closed/ beside it, its status to match. Says where it went, and what it kept and why.
 */
export function fileReview(cwd: string, given: string, state: "merged" | "closed", checkout = "."): string {
  const file = resolve(cwd, given);
  if (!existsSync(file)) throw new Refused(`no such review file: ${given}`);
  const name = basename(file, ".md");
  const kept = removeCode(resolve(cwd, checkout), join(tmpdir(), `review-${name}`));
  rmSync(join(tmpdir(), `review-post-${name}`), { recursive: true, force: true });
  const to = moveNote(cwd, file, join(dirname(dirname(file)), state));
  setProperty(cwd, to, "status", [state]);
  return [...kept, `filed ${to}`].join("\n");
}

function removeCode(checkout: string, copy: string): string[] {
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
