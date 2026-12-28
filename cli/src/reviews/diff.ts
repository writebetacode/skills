import { lstatSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { headOf, originsOf } from "../branches/branch.ts";
import type { Line, Place } from "../hosts/types.ts";
import { defaultBranch, originOf } from "../repo/repo.ts";
import { ask, askEach, changes, git, PLAIN_DIFF, Refused, topOf } from "../shell.ts";

/** git's diff as every machine writes it, whatever the user's own settings say. */
const PLAIN = ["-c", "core.quotePath=false"];
const DIFF = [
  ...["diff", ...PLAIN_DIFF, "--no-relative"],
  ...[
    "--unified=3",
    "--inter-hunk-context=0",
    "--find-renames",
    "-l1000",
    "--diff-algorithm=default",
    "--indent-heuristic",
  ],
  "--submodule=short",
];

type Hunk = { path: string; was: string; gone: boolean; lines: Line[] };

/** What changed between two commits, a hunk at a time: a host takes a comment on these lines and no others. */
export function hunksOf(cwd: string, base: string, head: string): Hunk[] {
  const { code, out, err } = git([...PLAIN, ...DIFF, base, head], cwd);
  if (code) throw new Refused(`git diff ${base} ${head}: ${err.trim()}`);
  const hunks: Hunk[] = [];
  let was = "";
  let path = "";
  let [old, now, olds, news] = [0, 0, 0, 0];
  for (const line of out.split("\n")) {
    const hunk = hunks.at(-1);
    if (hunk && (olds > 0 || news > 0)) {
      const kind = line[0] === "+" ? "added" : line[0] === "-" ? "removed" : line[0] === "\\" ? undefined : "same";
      if (!kind) continue;
      hunk.lines.push({ kind, old, new: now });
      if (kind !== "added") [old, olds] = [old + 1, olds - 1];
      if (kind !== "removed") [now, news] = [now + 1, news - 1];
      continue;
    }
    // git ends a name holding a space with a tab.
    if (line.startsWith("--- ")) was = line.slice(4).replace(/\t$/, "").replace(/^a\//, "");
    if (line.startsWith("+++ ")) path = line.slice(4).replace(/\t$/, "").replace(/^b\//, "");
    const [, a, m = "1", b, n = "1"] = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line) ?? [];
    if (a === undefined || b === undefined) continue;
    [old, now, olds, news] = [Number(a), Number(b), Number(m), Number(n)];
    const gone = path === "/dev/null";
    hunks.push({ path: gone ? was : path, was: was === "/dev/null" ? path : was, gone, lines: [] });
  }
  return hunks;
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
export function localDiff(cwd: string, base?: string): string {
  const top = topOf(cwd);
  const has = (ref: string) => git(["rev-parse", "-q", "--verify", `${ref}^{commit}`], top).code === 0;
  const parted = (ref: string) => {
    const { code, out } = git(["merge-base", "HEAD", ref], top);
    if (code) throw new Refused(`HEAD and ${ref.replace("refs/heads/", "")} share no history`);
    return out.trim();
  };
  const start = () => {
    if (base) {
      const ref = [originsOf(base), headOf(base), base].find(has);
      if (!ref) throw new Refused(`no base ${base} here, neither origin's nor a local one`);
      return parted(ref);
    }
    if (changes(top).length) return ask(["rev-parse", "HEAD"], top);
    const main = defaultBranch(top);
    return parted((originOf(top) ? originsOf : headOf)(main));
  };
  const from = start();
  const said = (args: string[], env?: Record<string, string>) => {
    const { code, out, err } = git([...PLAIN, ...DIFF, ...args], top, env);
    // --no-index exits 1 whenever two files differ, which a new one always does.
    if (code > 1) throw new Refused(`git diff: ${err.trim()}`);
    return out;
  };
  const fresh = askEach(["ls-files", "-z", "--others", "--exclude-standard"], top);
  const isLink = (file: string) => lstatSync(join(top, file)).isSymbolicLink();
  /** New links, by an index and objects of their own: --no-index follows one to a folder, and shows nothing of it. */
  const linked = (links: string[]) => {
    if (!links.length) return "";
    const own = mkdtempSync(join(tmpdir(), "review-links-"));
    const env = { GIT_INDEX_FILE: join(own, "index"), GIT_OBJECT_DIRECTORY: own };
    // Whatever their names hold, and in a sparse checkout, wherever they are.
    const add = ["--literal-pathspecs", "-c", "core.sparseCheckout=false", "add", "--intent-to-add"];
    try {
      const { code, err } = git([...add, "--", ...links], top, env);
      if (code) throw new Refused(`git add: ${err.trim()}`);
      return said([], env);
    } finally {
      rmSync(own, { recursive: true, force: true });
    }
  };
  const files = fresh.filter((file) => !isLink(file));
  const patch =
    said([from]) +
    files.map((file) => said(["--no-index", "--", "/dev/null", file])).join("") +
    linked(fresh.filter(isLink));
  const file = join(mkdtempSync(join(tmpdir(), "review-diff-")), "changes.patch");
  writeFileSync(file, patch);
  return `${from} ${file}`;
}
