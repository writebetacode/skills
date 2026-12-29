import { inOrder } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { sectionAt } from "../vault/edit.ts";
import { findNotes, nameOf } from "../vault/find.ts";
import { linesOf } from "../vault/note.ts";
import { vaultIfSet } from "../vault/root.ts";

// How long someone has waited for the user's reply, from the standups that listed it.

/** What a standup does with a reply owed: lists it with its day, names it once more in the reply, or leaves it out. */
export type Wait = { do: "list" | "name" | "drop"; since: string };

/** Weekdays after which one ages out: the user wasn't going to answer, and whoever asked has moved on. */
const AGES_OUT = 21;
const DAY = /^\d{4}-\d\d-\d\d$/;

/** The days' standups up to one, by their lines, oldest first; those with nothing in them left out. */
function standups(until: string): { day: string; lines: string[] }[] {
  const vault = vaultIfSet();
  if (!vault) return [];
  return findNotes(vault, { names: [], type: "day" })
    .map(({ path }) => ({ day: nameOf(path), path }))
    .filter(({ day }) => DAY.test(day) && day <= until)
    .sort((a, b) => inOrder(a.day, b.day))
    .flatMap(({ day, path }) => {
      const all = linesOf(path);
      const own = sectionAt(all, "Standup");
      const lines = own ? all.slice(own.at + 1, own.end).filter((line) => line.trim()) : [];
      return lines.length ? [{ day, lines }] : [];
    });
}

function weekdaysAfter(from: string, until: string): number {
  let count = 0;
  for (let at = Date.parse(from) + 86_400_000; at <= Date.parse(until); at += 86_400_000)
    if (new Date(at).getUTCDay() % 6) count++;
  return count;
}

/**
 * Reads the standups once, then says of each reply owed, by its link, since when. Only a line that says `(since` counts:
 * a PR's link listed as a review, or as one of the user's own, starts no reply's clock. `asked`, the day it was, where
 * it's known: asked again since a standup that no longer listed it, it's a new wait, and the ones before don't count.
 */
export function waitsOn(today: string): (link: string, asked?: string) => Wait {
  const all = standups(today);
  const before = all.findLast(({ day }) => day < today)?.day;
  return (link, asked = "") => {
    const lists = ({ lines }: { lines: string[] }) =>
      lines.some((line) => line.includes(`(${link})`) && line.includes("(since "));
    const quiet = all.findLast((standup) => standup.day <= asked && !lists(standup))?.day ?? "";
    const held = all.filter((standup) => standup.day > quiet && lists(standup)).map(({ day }) => day);
    const [first = today] = held;
    const since = new Date(first).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    if (weekdaysAfter(first, today) < AGES_OUT) return { do: "list", since };
    return { do: before !== undefined && held.includes(before) ? "name" : "drop", since };
  };
}

export const sinceSaid = ({ since }: Wait): string => `(since ${since})`;

/** The same for replies a skill read itself: each a link, then the day it was asked where that's known. */
export function owedSince(given: string[], today: string): string {
  const asks: { link: string; asked?: string }[] = [];
  for (const word of given) {
    const last = asks.at(-1);
    if (!DAY.test(word)) asks.push({ link: word });
    else if (last) last.asked = word;
    else throw new UsageError(`${word}: a day goes after the link it's of`);
  }
  const waitOn = waitsOn(today);
  const said = (wait: Wait) =>
    ({
      list: sinceSaid(wait),
      name: "aged out: named once in the reply, not listed",
      drop: "left out: aged out before today",
    })[wait.do];
  return asks.map(({ link, asked }) => `${link}\t${said(waitOn(link, asked))}`).join("\n");
}
