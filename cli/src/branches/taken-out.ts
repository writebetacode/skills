import { ask } from "../shell.ts";

// Whether a base took a branch's work out again once it had it. Merging the branch can't tell where its lines changed
// too, so this reads what each later commit did to them.

/** The lines a change takes out and puts in, in one place. */
type Hunk = { removed: string[]; added: string[] };

/** What a file's name is as a path git takes as it stands. */
export const literal = (path: string) => `:(literal)${path}`;

/**
 * What changed between two commits, in some files or in all. Spacing is left off, and so is a line with no word on it: a
 * brace or a blank is in every file, so it says nothing of whose it was.
 */
export function hunksOf(cwd: string, from: string, to: string, paths: string[] = []): Hunk[] {
  const args = ["diff", "--no-color", "--no-ext-diff", "-M", "--unified=0", from, to, "--", ...paths.map(literal)];
  const hunks: Hunk[] = [];
  let left = 0;
  for (const line of ask(args, cwd).split("\n")) {
    const hunk = hunks.at(-1);
    if (hunk && left > 0) {
      if (line.startsWith("\\")) continue;
      left--;
      const text = line.slice(1).trim();
      if (/\w/.test(text)) (line.startsWith("-") ? hunk.removed : hunk.added).push(text);
      continue;
    }
    const [head, olds = "1", news = "1"] = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line) ?? [];
    if (!head) continue;
    left = Number(olds) + Number(news);
    hunks.push({ removed: [], added: [] });
  }
  return hunks;
}

/** Some files' names, and each one the base has renamed them to since. */
export function namesSince(cwd: string, from: string, onto: string, paths: string[]): string[] {
  const log = ["log", "--first-parent", "--diff-merges=first-parent", "--reverse", "--format=", "-M"];
  const said = ask([...log, "--diff-filter=R", "--name-status", "-z", `${from}..${onto}`], cwd);
  const fields = said.split("\0").filter((field) => field.trim());
  const names = new Set(paths);
  // `R<how alike>`, the old name, the new one.
  for (let i = 0; i + 2 < fields.length; i += 3) {
    const [, was = "", is = ""] = fields.slice(i, i + 3);
    if (names.has(was)) names.add(is);
  }
  return [...names];
}

/**
 * Whether a commit takes some of a branch's work out of these files: it drops more of the work's lines than it puts
 * others in for, or undoes one of its edits. A line that turns up elsewhere in the same commit only moved.
 */
export function takesOut(cwd: string, commit: string, work: Hunk[], paths: string[]): boolean {
  const own = new Set(work.flatMap(({ added }) => added));
  const whole = hunksOf(cwd, `${commit}^1`, commit);
  const put = new Set(whole.flatMap(({ added }) => added));
  const gone = new Set(whole.flatMap(({ removed }) => removed));
  /** Most of what an edit dropped is back, and where it had put lines in, some of those went for it. */
  const undoes = ({ removed, added }: Hunk) =>
    work.some((edit) => {
      const back = edit.removed.filter((line) => !own.has(line) && !gone.has(line) && added.includes(line));
      const isInstead = !edit.added.length || edit.added.some((line) => removed.includes(line));
      return back.length * 2 > edit.removed.length && isInstead;
    });
  return hunksOf(cwd, `${commit}^1`, commit, paths).some(
    (hunk) => hunk.removed.filter((line) => own.has(line) && !put.has(line)).length > hunk.added.length || undoes(hunk),
  );
}
