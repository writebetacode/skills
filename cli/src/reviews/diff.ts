import { lstatSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ask, git, hasCommit, headOf, newFiles, originsOf, readable, says, topOf } from "../git.ts";
import type { Line, Place } from "../hosts/types.ts";
import { filesIn, PLAIN_DIFF } from "../patch.ts";
import { defaultBranch, originOf } from "../repo/repo.ts";
import { inTemp, Refused, tempFolder } from "../shell.ts";

const DIFF = ["diff", ...PLAIN_DIFF, "--unified=3"];

type Hunk = { path: string; was: string; gone: boolean; lines: Line[] };

/** What changed between two commits, a hunk at a time: a host takes a comment on these lines and no others. */
export function hunksOf(cwd: string, base: string, head: string): Hunk[] {
  const { code, out, err } = git([...DIFF, base, head], cwd);
  if (code) throw new Refused(`git diff ${base} ${head}: ${err.trim()}`);
  return filesIn(out).flatMap(({ was, path, hunks }) =>
    hunks.map((lines) => ({ path: path || was, was: was || path, gone: !path, lines })),
  );
}

/**
 * Where a comment on some of a file's lines goes: those of them the diff shows, in the first hunk with any, or nothing
 * when it shows none. A finding cites the file as it is now, so a removed line counts only in a file that's gone.
 */
export function placeOf(hunks: Hunk[], path: string, from: number, to: number): Place | undefined {
  for (const { path: file, was, gone, lines } of hunks) {
    if (file !== path) continue;
    const shown = lines.filter((line) => {
      const at = gone ? line.old : line.new;
      return (gone || line.kind !== "removed") && at >= from && at <= to;
    });
    const [first] = shown;
    const last = shown.at(-1);
    if (first && last) return { path, was, from: first, to: last };
  }
  return undefined;
}

/**
 * The diff a review of local work reads, new files included, in a file; the checkout and its index only read. From where
 * the branch left the base named; with none named, from the last commit when work is uncommitted, so the review is of
 * that work alone, else from where it left the default branch.
 */
export function localDiff(cwd: string, base?: string): { from: string; file: string; isEmpty: boolean } {
  const top = topOf(cwd);
  const parted = (ref: string) => {
    const point = says(["merge-base", "HEAD", ref], top);
    if (!point) throw new Refused(`HEAD and ${readable(ref, top)} share no history`);
    return point;
  };
  const start = () => {
    if (base) {
      const ref = [originsOf(base), headOf(base), base].find((each) => hasCommit(each, top));
      if (!ref) throw new Refused(`no base ${base} here, neither origin's nor a local one`);
      return parted(ref);
    }
    // By what the patch would hold: git's status also counts what's no part of it, another checkout that sits here say.
    if (fresh.length || said(["HEAD"])) return ask(["rev-parse", "HEAD"], top);
    const main = defaultBranch(top);
    return parted((originOf(top) ? originsOf : headOf)(main));
  };
  const said = (args: string[], env?: Record<string, string>) => {
    const { code, out, err } = git([...DIFF, ...args], top, { env });
    // --no-index exits 1 whenever two files differ, which a new one always does.
    if (code > 1) throw new Refused(`git diff: ${err.trim()}`);
    return out;
  };
  const fresh = newFiles(top);
  const from = start();
  const isLink = (file: string) => lstatSync(join(top, file)).isSymbolicLink();
  /** New links, by an index and objects of their own: --no-index follows one to a folder, and shows nothing of it. */
  const linked = (links: string[]) =>
    inTemp((own) => {
      const env = { GIT_INDEX_FILE: join(own, "index"), GIT_OBJECT_DIRECTORY: own };
      // Whatever their names hold, and in a sparse checkout, wherever they are.
      const add = ["--literal-pathspecs", "-c", "core.sparseCheckout=false", "add", "--intent-to-add"];
      const { code, err } = git([...add, "--", ...links], top, { env });
      if (code) throw new Refused(`git add: ${err.trim()}`);
      return said([], env);
    });
  const links = fresh.filter(isLink);
  const files = fresh.filter((file) => !isLink(file));
  const patch =
    said([from]) +
    files.map((file) => said(["--no-index", "--", "/dev/null", file])).join("") +
    (links.length ? linked(links) : "");
  const file = join(tempFolder("review-diff-"), "changes.patch");
  writeFileSync(file, patch);
  return { from, file, isEmpty: !patch };
}
