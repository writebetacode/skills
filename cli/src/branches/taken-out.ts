import { ask } from "../shell.ts";

// Whether a base took a branch's work out again once it had it. Merging the branch can't tell where the same lines
// changed too, so this follows the work's lines, by where they are, through each commit that touched its files since.

/** What a file's name is as a path git takes as it stands. */
export const literal = (path: string) => `:(literal)${path}`;

/** Lines a commit takes out of a file, those it puts in their place, and where: the first's number on each side. */
type Block = { old: number; now: number; removed: string[]; added: string[] };
type FileDiff = { was: string; path: string; blocks: Block[] };

function diffOf(cwd: string, from: string, to: string, paths: string[]): FileDiff[] {
  const plain = ["--no-color", "--no-ext-diff", "--src-prefix=a/", "--dst-prefix=b/", "-M", "-z"];
  const near = ["--patch", "--unified=0", "--inter-hunk-context=0"];
  const files: FileDiff[] = [];
  let left = 0;
  for (const line of ask(["diff", ...plain, ...near, from, to, "--", ...paths.map(literal)], cwd).split("\n")) {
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

/** One edit the work made: the lines it dropped there, which put back undo it. */
type Edit = Set<string>;
/** A file's lines that are the work's, whoever changed them since, and the places it only dropped lines from. */
type Held = { path: string; lines: Map<number, Edit>; gaps: { at: number; edit: Edit }[] };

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

/** Where the work's lines in a file are once a commit has changed it, and whether that took any of them out. */
function moved({ lines, gaps }: Held, { path, blocks }: FileDiff): { held: Held; isOut: boolean } {
  const held: Held = { path, lines: new Map(), gaps: [] };
  let isOut = false;
  const endOf = ({ old, removed }: Block) => old + removed.length;
  const shifted = (at: number) =>
    blocks.reduce((to, block) => (endOf(block) <= at ? to + block.added.length - block.removed.length : to), at);
  const isIn = (at: number) => blocks.some((block) => at >= block.old && at < endOf(block));
  for (const [at, edit] of lines) if (!isIn(at)) held.lines.set(shifted(at), edit);
  const touches = (block: Block, at: number) => at >= block.old && at <= endOf(block);
  for (const { at, edit } of gaps) {
    const block = blocks.find((each) => touches(each, at));
    if (block?.added.some((line) => edit.has(line))) isOut = true;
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
    if (added.some((line) => near.some((edit) => edit?.has(line)))) isOut = true;
    // Lines put in place of the work's are its lines changed, and those put in the middle of an edit are part of it.
    const isWithin = own.length > 0 || (!removed.length && before !== undefined && before === after);
    if (added.length && isWithin) {
      const edit: Edit = new Set(near.flatMap((each) => [...(each ?? [])]));
      for (let i = 0; i < added.length; i++) held.lines.set(now + i, edit);
    }
    if (added.length) continue;
    for (const { text, edit } of own.filter((line) => isWorded(line.text))) {
      const to = blocks.find((each) => each.added.includes(text));
      if (to) held.lines.set(to.now + to.added.indexOf(text), edit);
      else isOut = true;
    }
  }
  return { held, isOut };
}

type Stay = { from: string; commit: string; version: string; since: string[] };

/**
 * Whether any of a commit's work since `from` was taken out by a base that had all of it at `version`: dropped with
 * nothing in its place, or put back as it was. `since`: the base's commits after that one that touched its files, oldest
 * first; `names`: every name those files have had.
 */
export function wasTakenOut(cwd: string, { from, commit, version, since }: Stay, names: string[]): boolean {
  let held = heldBy(cwd, from, commit, names);
  const goThrough = (was: string, is: string): boolean => {
    const diffs = diffOf(cwd, was, is, names);
    const all = held.map((each) => {
      const diff = diffs.find((file) => file.was === each.path);
      return diff?.path ? moved(each, diff) : { held: each, isOut: diff !== undefined };
    });
    held = all.map((each) => each.held);
    return all.some(({ isOut }) => isOut);
  };
  // What the base had beside the work already took none of it out.
  goThrough(commit, version);
  return since.some((each) => goThrough(`${each}^1`, each));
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
