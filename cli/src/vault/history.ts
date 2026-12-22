import { readFileSync } from "node:fs";
import { locked, Refused } from "../shell.ts";
import { localDay } from "./check.ts";
import { withBlocks, withListed, withParagraph, withProperty } from "./edit.ts";
import { notesIn, readNote } from "./files.ts";
import { nameOf } from "./find.ts";
import { type Change, dayLines, lostLines } from "./lines.ts";
import { findName, linesOf, newNote, write } from "./note.ts";
import { vaultOrRefuse } from "./root.ts";

// A hub stays short because lines leave it, and nothing is lost because each goes word for word to the hub's history, a
// note of its own that only gains lines.

/** What a hub is to say, and the lines that leave it for its history. */
export type Edit = { lines: string[]; moved: string[] };

/**
 * The note keeping what a hub used to say, found by what it's about, since either may be renamed. One about nothing yet
 * was cut off as it was made, and is its own by name.
 */
export function historyOf(hub: string): string | undefined {
  const name = nameOf(hub).toLowerCase();
  return notesIn(vaultOrRefuse()).find((path) => {
    const { type, about = [] } = readNote(path).properties;
    if (type?.[0] !== "history") return false;
    if (!about.length) return nameOf(path).toLowerCase() === historyName(hub).toLowerCase();
    return about.some((link) => /^\[\[([^\]|#]+)/.exec(link)?.[1]?.toLowerCase() === name);
  });
}

const historyName = (hub: string) => `${nameOf(hub)} history`;

/** Refuses when a hub's history couldn't be made: another note has its name. */
export function refuseTakenHistory(hub: string): void {
  const taken = findName(vaultOrRefuse(), historyName(hub));
  // Looked for in this order, since another session can make the hub's history between the two.
  if (taken && !historyOf(hub))
    throw new Refused(
      `${taken} is another note, and the name is the one [[${nameOf(hub)}]]'s history would get: ask the user for a new name for it, then \`wbc vault rename\``,
    );
}

/**
 * Changes a hub, each line that leaves it kept. It's worked out in memory and compared line by line first, so one that
 * would lose anything touches neither note. The history is written and read back before the hub, so a stop between the
 * two leaves a line in both and never in neither; done again, it isn't added twice. A hub changed meanwhile, in Obsidian
 * say, starts it over.
 */
export function changeHub<T extends Edit>(cwd: string, hub: string, edit: (lines: string[], past: string[]) => T): T {
  const today = localDay();
  return locked(hub, () => {
    for (let tries = 0; tries < 5; tries++) {
      const before = linesOf(hub);
      const there = historyOf(hub);
      const past = there ? linesOf(there) : [];
      const made = edit(before, past);
      if (same(made.lines, before) && !made.moved.length) return made;

      const after = withProperty(made.lines, "updated", [today]);
      const plainly = there ? past : ["## Lines"];
      refuseLoss(hub, { before, after }, { before: plainly, after: withPast(plainly, made.moved, today) }, today);
      if (made.moved.length) refuseTakenHistory(hub);
      const history = made.moved.length ? (there ?? newNote(cwd, "history", historyName(hub))) : undefined;
      const linked = history ? withParagraph(after, "Records", `What it used to say: [[${nameOf(history)}]]`) : after;
      if (history) keep(hub, history, { before, after: linked }, made.moved, today);
      if (!same(linesOf(hub), before)) continue;
      write(hub, textOf(linked));
      return made;
    }
    throw new Refused(`${hub} keeps changing while it's saved: close it where it's open, then the same command again`);
  });
}

function keep(hub: string, history: string, change: Change, moved: string[], today: string): void {
  locked(history, () => {
    const past = linesOf(history);
    const kept = withPast(past, moved, today);
    const isNew = !readNote(history).properties.about?.length;
    const now = isNew ? withListed(kept, "about", `[[${nameOf(hub)}]]`) : kept;
    const text = textOf(withProperty(now, "updated", [today]));
    write(history, text);
    const read = readFileSync(history, "utf8");
    if (read !== text) throw new Refused(`${history} didn't take the lines leaving ${hub}, which is as it was`);
    refuseLoss(hub, change, { before: past, after: linesOf(history) }, today);
  });
}

/** A history with the lines that left on a day under it, those a try cut off had put there already left as they are. */
function withPast(lines: string[], moved: string[], day: string): string[] {
  const had = dayLines(lines, day);
  const waiting = [...had];
  const news = moved.filter((line) => {
    const at = waiting.indexOf(line);
    if (at >= 0) waiting.splice(at, 1);
    return at < 0;
  });
  return news.length ? withBlocks(lines, "Lines", [[`### ${day}`, "", ...had, ...news]]) : lines;
}

function refuseLoss(hub: string, change: Change, history: Change, day: string): void {
  const lost = lostLines(change, history, day);
  if (lost.length)
    throw new Refused(
      `Nothing saved on [[${nameOf(hub)}]]: this would lose what it or its history holds, a fault in wbc to tell the user about:\n${lost.join("\n")}`,
    );
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((line, i) => line === b[i]);
const textOf = (lines: string[]) => `${lines.join("\n")}\n`;
