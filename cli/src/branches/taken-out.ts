import { ask } from "../shell.ts";

// Whether a base took a branch's work out again once it had it. Merging the branch can't tell where the same lines
// changed too, so this follows the work's lines, by where they are, through each commit that touched its files since.

/** What a file's name is as a path git takes as it stands. */
const literal = (path: string) => `:(literal)${path}`;
/** Whether some files' names are more than a command line may hold. */
const isLong = (paths: string[]) => paths.reduce((sum, path) => sum + literal(path).length, 0) > 200_000;
/** What keeps a git command to some files, or to all of them when it couldn't be told which: a wider answer, never a wrong one. */
export const only = (paths: string[]): string[] => ["--", ...(isLong(paths) ? [] : paths.map(literal))];

/** Lines a commit takes out of a file, those it puts in their place, and where: the first's number on each side. */
type Block = { old: number; now: number; removed: string[]; added: string[] };
type FileDiff = { was: string; path: string; blocks: Block[] };

/** How a diff is asked for, so that it reads the same whatever the user's git is set to. */
const PLAIN = ["--no-color", "--no-ext-diff", "--no-textconv", "--src-prefix=a/", "--dst-prefix=b/"];
const PATCH = [...PLAIN, "--patch", "--unified=0", "--inter-hunk-context=0"];

function diffOf(cwd: string, from: string, to: string, paths: string[]): FileDiff[] {
  return filesIn(ask(["diff", ...PATCH, "-M", "-z", from, to, ...only(paths)], cwd));
}

/** The files of a patch, or of several in a row. */
function filesIn(patch: string): FileDiff[] {
  const files: FileDiff[] = [];
  let left = 0;
  for (const line of patch.split("\n")) {
    const file = files.at(-1);
    const block = file?.blocks.at(-1);
    if (block && left > 0) {
      if (line.startsWith("\\")) continue;
      (line.startsWith("-") ? block.removed : block.added).push(line.slice(1).trim());
      left--;
      continue;
    }
    if (line.startsWith("diff --git ")) files.push({ was: "", path: "", blocks: [] });
    // git ends a name holding a space with a tab.
    const [, side, name = ""] = /^(--- a\/|\+\+\+ b\/|rename from |rename to )(.*?)\t?$/.exec(line) ?? [];
    if (file && side) file[/^(---|rename from)/.test(side) ? "was" : "path"] = name;
    const [head, o, m = "1", n, k = "1"] = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line) ?? [];
    if (!head || !file) continue;
    // With no lines on a side, git gives the one before.
    const first = (at: string | undefined, count: string) => Number(at) + (count === "0" ? 1 : 0);
    file.blocks.push({ old: first(o, m), now: first(n, k), removed: [], added: [] });
    left = Number(m) + Number(k);
  }
  return files;
}

const addedIn = (files: FileDiff[]) => files.flatMap(({ blocks }) => blocks.flatMap(({ added }) => added));

type Asked = { from: string; first: string; commit: string; names: string[] };

/**
 * Tells whether a base could have had a commit's work, given its first commit since `from`: every line the work adds was
 * in those files at that one, or came in since. One without them all has no version worth trying, and trying each takes
 * a merge.
 */
export function mayHave(cwd: string, onto: string): (asked: Asked) => boolean {
  const seen = new Map<string, { files: string[]; lines: Set<string> }>();
  const everIn = (first: string, names: string[]) => {
    const key = [first, ...names].join("\0");
    const known = seen.get(key);
    if (known) return known;
    // `<name> merge <driver>` each. A file with a driver of its own can merge with none of the work's lines in it.
    const drivers = ask(["check-attr", "-z", "merge", "--", ...names], cwd).split("\0");
    const files = names.filter((_, i) => ["unspecified", "set"].includes(drivers[i * 3 + 2] ?? ""));
    const nothing = ask(["hash-object", "-t", "tree", "/dev/null"], cwd);
    const log = ["log", "--first-parent", "--diff-merges=first-parent", "--format=", "--no-renames", ...PATCH];
    const since = files.length ? ask([...log, `${first}..${onto}`, ...only(files)], cwd) : "";
    const lines = new Set(addedIn([...diffOf(cwd, nothing, first, names), ...filesIn(since)]));
    seen.set(key, { files, lines });
    return { files, lines };
  };
  return ({ from, first, commit, names }) => {
    if (isLong(names)) return true;
    const { files, lines } = everIn(first, names);
    return !files.length || addedIn(diffOf(cwd, from, commit, files)).every((line) => lines.has(line));
  };
}

/** One edit the work made: the lines it dropped there, which put back undo it. */
type Edit = Set<string>;
/** A file's lines that are the work's, whoever changed them since, and the places it only dropped lines from. */
type Held = { path: string; lines: Map<number, Edit>; gaps: { at: number; edit: Edit }[] };
/** Lines of the work's a commit dropped from one place, with nothing put in for them. */
type Dropped = { text: string; edit: Edit }[];

/** Whether a line says anything: a brace or a blank is in every file. */
const isWorded = (line: string) => /[\p{L}\p{N}]/u.test(line);

function heldBy(cwd: string, from: string, commit: string, paths: string[]): Held[] {
  return diffOf(cwd, from, commit, paths).flatMap(({ path, blocks }) => {
    if (!path) return [];
    const held: Held = { path, lines: new Map(), gaps: [] };
    for (const { now, removed, added } of blocks) {
      const edit = new Set(removed.filter((line) => isWorded(line) && !added.includes(line)));
      for (let i = 0; i < added.length; i++) held.lines.set(now + i, edit);
      if (!added.length) held.gaps.push({ at: now, edit });
    }
    return [held];
  });
}

/** Where the work's lines in a file are once a commit has changed it, whether that undid any, and which it dropped. */
function moved({ lines, gaps }: Held, { path, blocks }: FileDiff) {
  const held: Held = { path, lines: new Map(), gaps: [] };
  const dropped: Dropped[] = [];
  let isUndone = false;
  const endOf = ({ old, removed }: Block) => old + removed.length;
  const shifted = (at: number) =>
    blocks.reduce((to, block) => (endOf(block) <= at ? to + block.added.length - block.removed.length : to), at);
  const isIn = (at: number) => blocks.some((block) => at >= block.old && at < endOf(block));
  for (const [at, edit] of lines) if (!isIn(at)) held.lines.set(shifted(at), edit);
  const touches = (block: Block, at: number) => at >= block.old && at <= endOf(block);
  for (const { at, edit } of gaps) {
    const block = blocks.find((each) => touches(each, at));
    if (block?.added.some((line) => edit.has(line))) isUndone = true;
    held.gaps.push({ at: block ? block.now : shifted(at), edit });
  }

  for (const block of blocks) {
    const { old, now, removed, added } = block;
    const own = removed.flatMap((text, i) => {
      const edit = lines.get(old + i);
      return edit ? [{ text, edit }] : [];
    });
    const [before, after] = [lines.get(old - 1), lines.get(endOf(block))];
    const near = own.length ? own.map(({ edit }) => edit) : [before, after];
    if (added.some((line) => near.some((edit) => edit?.has(line)))) isUndone = true;
    // Lines put in place of the work's are its lines changed, and those put in the middle of an edit are part of it.
    const isWithin = own.length > 0 || (!removed.length && before !== undefined && before === after);
    if (added.length && isWithin) {
      const edit: Edit = new Set(near.flatMap((each) => [...(each ?? [])]));
      for (let i = 0; i < added.length; i++) held.lines.set(now + i, edit);
    }
    if (added.length) continue;
    const out = own.filter(({ text, edit }) => {
      const to = blocks.find((each) => each.added.includes(text));
      if (to) held.lines.set(to.now + to.added.indexOf(text), edit);
      return !to && isWorded(text);
    });
    if (out.length) dropped.push(out);
  }
  return { held, isUndone, dropped };
}

/** Where dropped lines went in another file: all together, and more than one, since any file can gain a like line. */
function movedTo(diffs: FileDiff[], dropped: Dropped): Held | undefined {
  if (dropped.length < 2) return undefined;
  for (const { path, blocks } of diffs)
    for (const { now, added } of blocks) {
      const put = added.flatMap((text, i) => (isWorded(text) ? [{ text, at: now + i }] : []));
      const first = put.findIndex((_, i) => dropped.every(({ text }, n) => put[i + n]?.text === text));
      if (first < 0) continue;
      const lines = new Map(
        dropped.flatMap(({ edit }, n) => put.slice(first + n, first + n + 1).map(({ at }) => [at, edit])),
      );
      return { path, lines, gaps: [] };
    }
  return undefined;
}

type Stay = { from: string; commit: string; version: string; onto: string };

/**
 * Whether any of a commit's work since `from` was taken out by a base that had all of it at `version`: dropped with
 * nothing in its place, or put back as it was. `names`: every name the work's files have had.
 */
export function wasTakenOut(cwd: string, { from, commit, version, onto }: Stay, names: string[]): boolean {
  let held = heldBy(cwd, from, commit, names);
  let paths = names;
  const goThrough = (was: string, is: string): boolean => {
    const diffs = diffOf(cwd, was, is, paths);
    let isOut = false;
    const dropped: Dropped[] = [];
    held = held.map((each) => {
      const diff = diffs.find((file) => file.was === each.path);
      if (!diff) return each;
      // A deleted file has no new name.
      const now = moved(each, { ...diff, path: diff.path || each.path });
      isOut ||= now.isUndone;
      dropped.push(...now.dropped);
      return now.held;
    });
    if (isOut || !dropped.length) return isOut;
    const whole = diffOf(cwd, was, is, []);
    for (const lines of dropped) {
      const to = movedTo(whole, lines);
      if (!to) return true;
      held.push(to);
      paths = [...new Set([...paths, ...namesSince(cwd, is, onto, [to.path])])];
    }
    return false;
  };
  const touching = (after: string) => {
    const log = ["log", "--first-parent", "--reverse", "--format=%H", `${after}..${onto}`, ...only(paths)];
    return ask(log, cwd).split("\n").filter(Boolean);
  };

  // What the base had beside the work already took none of it out.
  goThrough(commit, version);
  let since = touching(version);
  for (let each = since.shift(); each; each = since.shift()) {
    const before = paths;
    if (goThrough(`${each}^1`, each)) return true;
    // Lines that moved are followed in their new file too.
    if (paths !== before) since = touching(each);
  }
  return false;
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
