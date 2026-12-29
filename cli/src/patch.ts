// How a diff is asked for, and what it says.

/** The options that have git write a diff one way, whatever the user's own settings say. */
export const PLAIN_DIFF = [
  ...["--no-color", "--no-ext-diff", "--no-textconv", "--src-prefix=a/", "--dst-prefix=b/", "--no-relative"],
  ...["--find-renames", "-l1000", "--diff-algorithm=default", "--indent-heuristic", "--inter-hunk-context=0"],
  // What's only lying about in a submodule is no change of this repo's.
  ...["--submodule=short", "--ignore-submodules=untracked"],
];

const ESCAPES: Record<string, string> = { a: "\x07", b: "\b", t: "\t", n: "\n", v: "\v", f: "\f", r: "\r" };
/**
 * The name a line of a diff's header gives a file, its a/ or b/ left off; none on a side that has no such file. git ends
 * one holding a space with a tab, and puts one holding a quote, a backslash or a tab in quotes, escaped, even with -z.
 */
function nameOn(line: string): string {
  const [, side, said = ""] = /^(?:(---|\+\+\+)|rename from|rename to) (.*?)\t?$/s.exec(line) ?? [];
  const [, quoted] = /^"(.*)"$/s.exec(said) ?? [];
  const name =
    quoted?.replaceAll(/\\(\d{3}|.)/g, (_, each: string) =>
      each.length > 1 ? String.fromCharCode(Number.parseInt(each, 8)) : (ESCAPES[each] ?? each),
    ) ?? said;
  if (name === "/dev/null") return "";
  return side ? name.slice(2) : name;
}

/**
 * A line of a diff, by its number on each side. One only on one side has the next line's on the other, but the one before
 * in a hunk with no lines there, as git and the hosts count.
 */
export type DiffLine = { kind: "added" | "removed" | "same"; text: string; old: number; new: number };
/** A file's changes, a hunk at a time. `was` and `path`: its name on each side, "" on one that has no such file. */
export type FileDiff = { was: string; path: string; hunks: DiffLine[][] };

const KINDS: Record<string, DiffLine["kind"]> = { "+": "added", "-": "removed" };

/** The files of a patch git wrote with `PLAIN_DIFF`, or of several in a row. */
export function filesIn(patch: string): FileDiff[] {
  const files: FileDiff[] = [];
  /** The next line's number on each side, and how many the hunk has left there. */
  let [old, now, olds, news] = [0, 0, 0, 0];
  for (const line of patch.split("\n")) {
    const file = files.at(-1);
    const hunk = file?.hunks.at(-1);
    if (hunk && (olds > 0 || news > 0)) {
      // `\ No newline at end of file`
      if (line.startsWith("\\")) continue;
      const kind = KINDS[line[0] ?? ""] ?? "same";
      hunk.push({ kind, text: line.slice(1), old, new: now });
      if (kind !== "added") [old, olds] = [old + 1, olds - 1];
      if (kind !== "removed") [now, news] = [now + 1, news - 1];
      continue;
    }
    if (line.startsWith("diff --git ")) files.push({ was: "", path: "", hunks: [] });
    if (!file) continue;
    if (/^(?:---|rename from) /.test(line)) file.was = nameOn(line);
    if (/^(?:\+\+\+|rename to) /.test(line)) file.path = nameOn(line);
    const [head, a, m = "1", b, n = "1"] = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line) ?? [];
    if (!head) continue;
    [old, olds, now, news] = [Number(a), Number(m), Number(b), Number(n)];
    file.hunks.push([]);
  }
  return files;
}
