import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { activeRepos } from "../day/repos.ts";
import { git } from "../git.ts";
import type { CodeHost } from "../hosts/types.ts";
import { type Found, fetchPull, pullHere, pullOf } from "../pulls/pull.ts";
import { mainCheckout, mainOf } from "../repo/repo.ts";
import { attempt, Refused } from "../shell.ts";
import { recordsFolder, reviewsName } from "../vault/hub.ts";
import { linesOf, moveNote, setProperty, touch } from "../vault/note.ts";
import { titleLink } from "./entries.ts";

/** Where a review keeps its copy of the code, by its file's name: <repo>-<number>. */
const copyOf = (name: string) => join(tmpdir(), `review-${name}`);

/** Has git forget a copy that's gone, after a restart say: one still on its list stops the next from being made. */
const forgetCopy = (copy: string, main: string) => existsSync(copy) || git(["worktree", "remove", copy], main);

/**
 * Fetches a pull request and checks its code out in the review's own copy, made the first time, so what's read is what
 * would merge, whatever the checkout here holds. Never by force: a copy someone worked in stays as it is.
 */
export function fetchReview(cwd: string, given?: string): string {
  const { head, base, copy, link } = fetched(cwd, pullHere(cwd, given));
  return `head: ${head}\nbase: ${base}\ncode: ${copy}\npermalink: ${link}`;
}

/** The same, for a pull request in hand. `link`: the form of one to lines of a file at its head. */
export function fetched(cwd: string, found: Found) {
  const { code, pull } = found;
  const { base } = fetchPull(cwd, found);
  const main = mainOf(cwd);
  const copy = copyOf(`${reviewsName(cwd)}-${pull.number}`);
  if (existsSync(copy) && mainCheckout(copy) !== main)
    throw new Refused(`${copy} is there already and isn't this repo's: move it away first`);
  forgetCopy(copy, main);
  const { code: failed, err } = existsSync(copy)
    ? git(["checkout", "-q", "--detach", pull.head], copy)
    : git(["worktree", "add", "-q", "--detach", copy, pull.head], main);
  // With it at that commit, only a hook of the repo's failed.
  const isThere = existsSync(copy) && git(["rev-parse", "HEAD"], copy).out.trim() === pull.head;
  if (failed && !isThere) throw new Refused(`couldn't check ${pull.name} out in ${copy}: ${err.trim()}`);
  return { head: pull.head, base, copy, link: linkTo(code, pull) };
}

/** The form of a link to lines of a file at a commit of a pull request, or of a repo by its page. */
export const linkTo = (code: CodeHost, at: Parameters<CodeHost["link"]>[0]): string =>
  code.link(at, "<path>", "<line>", "<last line>");

export function reviewAt(cwd: string, given: string): string {
  const file = resolve(cwd, given);
  if (!existsSync(file)) throw new Refused(`no such review file: ${given}`);
  return file;
}

/**
 * Files away the review of a pull request that's merged or closed, whichever skill gets there first: removes the
 * review's copy of the code, never by force, then moves the file from active/ to merged/ or closed/ beside it, its
 * status to match, and puts it on the day's note. Says where it went, and what it kept and why.
 */
export function fileReview(cwd: string, given: string, state: "merged" | "closed", checkout = "."): string {
  const file = reviewAt(cwd, given);
  const name = basename(file, ".md");
  const kept = removeCode(resolve(cwd, checkout), name);
  const to = moveNote(cwd, file, join(dirname(dirname(file)), state));
  setProperty(cwd, to, "status", [state]);
  touch(cwd, to);
  return [...kept, `filed ${to}`].join("\n");
}

/**
 * Files away each active review whose pull request is merged or closed, across the repos the user is active in. One it
 * can't check or file is said with why, and stays.
 */
export function fileDone(cwd: string): string {
  // By folder, since clones of one repo share theirs.
  const folders = new Map(
    activeRepos().map((checkout) => [join(recordsFolder(cwd, "reviews", false, checkout), "active"), checkout]),
  );
  const files = [...folders].flatMap(([active, checkout]) => {
    const names = existsSync(active) ? readdirSync(active).filter((name) => name.endsWith(".md")) : [];
    return names.sort().map((name) => ({ checkout, file: join(active, name) }));
  });
  if (!files.length) return "no reviews are filed as active";
  let open = 0;
  const said = files.flatMap(({ checkout, file }) => {
    const url = titleLink(linesOf(file));
    if (!url) return `not checked: ${file}: no link to its pull request on its title line`;
    const { got: state, refused: lost } = attempt(() => pullOf(checkout, url).pull.state);
    if (lost) return `not checked: ${file}: ${lost.message.split("\n")[0]}`;
    if (state === "open") {
      open++;
      return [];
    }
    const { got: filed, refused } = attempt(() => fileReview(cwd, file, state, checkout));
    return refused ? `kept ${file}: ${refused.message}` : filed;
  });
  const still = `${open === 1 ? "1 review is of a pull request" : `${open} reviews are of pull requests`} still open`;
  return said.length ? said.join("\n") : `nothing to file: ${still}`;
}

/** Removes a review's copy of the code, never by force; what it kept, and why. */
export function removeCode(checkout: string, name: string): string[] {
  const copy = copyOf(name);
  if (!existsSync(copy)) {
    const main = mainCheckout(checkout);
    if (main) forgetCopy(copy, main);
    return [];
  }
  const main = mainCheckout(copy);
  if (!main) return [`kept ${copy}: not a worktree of a repo here`];
  const { code, err } = git(["worktree", "remove", copy], main);
  return code ? [`kept ${copy}: ${err.trim().split("\n")[0]}`] : [];
}
