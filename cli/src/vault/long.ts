import { localDay } from "./check.ts";
import { notesIn, readNote } from "./files.ts";
import { nameOf } from "./find.ts";
import { daysIn, nowLines } from "./lines.ts";
import { linesOf } from "./note.ts";
import { type Facts, readyToLeave, sharing } from "./plan-hub.ts";

// When a hub has grown too long to read at the start of work, and what on it looks ready to leave.

const LONG = { lines: 30, words: 1000, newer: 10 };

type Plans = Pick<Facts, "isFinished">;

/** Whether each plan in the vault is finished, by name; `finishing`: one a save is about to finish. */
export function plansIn(vault: string, finishing?: string): Plans {
  const plans = new Map<string, boolean>();
  for (const path of notesIn(vault)) {
    const { type, status } = readNote(path).properties;
    if (type?.[0] === "plan") plans.set(nameOf(path).toLowerCase(), status?.[0] === "completed" || path === finishing);
  }
  return { isFinished: (name) => plans.get(name.toLowerCase()) };
}

/** How long a hub is, once it's too long and has gained enough since it was last condensed. */
export function longBy(path: string): { lines: number; words: number } | undefined {
  const now = nowLines(linesOf(path)).map(({ text }) => text);
  const words = now.join(" ").split(/\s+/).length;
  if (now.length <= LONG.lines && words <= LONG.words) return undefined;
  const [since] = readNote(path).properties.condensed ?? [];
  // The lines of the day itself can't be told from those already there, so they count for nothing.
  const newer = now.filter((line) => since === undefined || daysIn(line).some((day) => day > since));
  return since !== undefined && newer.length < LONG.newer ? undefined : { lines: now.length, words };
}

/** What to do about a hub grown long: the marks that send what's ready to its history. */
export function longSaid(path: string, plans: Plans): string[] {
  const by = longBy(path);
  if (!by) return [];
  const lines = linesOf(path);
  const ready = readyToLeave(lines, plans);
  const shared = sharing(lines);
  return [
    `[[${nameOf(path)}]] has grown long: ${by.lines} lines, ${by.words} words. Condense it now, with no go from the user, since each line that leaves is kept word for word in its history: one more \`wbc vault save -\`, with`,
    ...(ready.length ? [`## ${nameOf(path)}`, ...ready] : []),
    ...(ready.some((mark) => mark.endsWith("=> event"))
      ? ["An event's claim that's still true → a `- ` line of its own in that save too."]
      : []),
    ...(shared.length
      ? [
          "Lines from one record, where a newer may replace an older (`> <how the older opens> => <how the newer opens>`):",
          ...shared,
        ]
      : []),
    `Leave out a line that's still true and said nowhere else: a decision, cause or gotcha stays unless a newer line replaces it. Nothing left to move → \`wbc vault set '${nameOf(path)}' condensed ${localDay()}\`.`,
  ];
}
