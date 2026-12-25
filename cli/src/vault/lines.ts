import { inCode, sectionAt } from "./edit.ts";
import { frontEnd } from "./text.ts";

// What each line of a hub's "## Now" is, and whether a change to one loses any.

const LINK = /\[\[[^\]\n]+\]\]|<?https?:\/\/[^\s<>)\]]+>?/g;
const DAY = /\b\d{4}-\d{2}-\d{2}\b/g;
/** A pull request's title in quotes, as commits are named: `"feat(#12): Add tills"`. */
const TITLE = /"[a-z]+(?:\([^()"]*\))?!?: .+?"(?=[\s,.:;(]|$)/;
const VERSION = /\bv?\d+\.\d+\.\d+(?:-[\w.]+)?\b/;
const HAPPENED = /\b(?:opened|merged|closed|released)\b/i;
const PR = /\b(?:pr|mr|pull request|merge request)\b\s*[#!]?\d*/i;
const PR_LINK = /<?https?:\/\/[^\s<>)\]]+\/(?:pull|merge_requests|releases\/tag)\/[^\s<>)\],]+>?/;
const SMALL = /\b(?:was|were|got|is|are|and|in|on|as|by|then|with|today|it)\b/gi;
const all = (pattern: RegExp) => new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`);
const isBlank = (line = "") => !line.trim();

/**
 * A line of `## Now`; `isAgents`: a one-line bullet with a link and a date, as agents write one. Anything else is the
 * user's, and so is every line of a note with no `## My notes`, which no agent made.
 */
export type NowLine = { at: number; text: string; isAgents: boolean };

export function nowLines(lines: string[]): NowLine[] {
  const { at, end } = sectionAt(lines, "Now") ?? { at: 0, end: 0 };
  const code = inCode(lines);
  const hasMine = lines.includes("## My notes");
  const found: NowLine[] = [];
  for (let i = at + 1; i < end; i++) {
    const text = lines[i] ?? "";
    if (isBlank(text) || (!code[i] && /^#/.test(text))) continue;
    const isOne = /^- \S/.test(text) && !code[i] && !goesOn(lines.slice(i + 1, end));
    const isAgents = hasMine && isOne && daysIn(text).length > 0 && linksIn(text).length > 0;
    found.push({ at: i, text, isAgents });
  }
  return found;
}

/** Whether what's below a bullet is still part of it, as Markdown reads it, which no agent writes. */
function goesOn(below: string[]): boolean {
  const [next = ""] = below;
  if (!isBlank(next)) return !/^(?:[-*+] |#)/.test(next);
  return /^[ \t]/.test(below.find((line) => !isBlank(line)) ?? "");
}

export const daysIn = (text: string): string[] => text.match(DAY) ?? [];
/** The links in a line, each as it stands: a note's name alone. */
export const linksIn = (text: string): string[] =>
  (text.match(LINK) ?? []).map((link) => link.replace(/^\[\[([^\]|#]+).*$/, "$1").replace(/^<|>$/g, ""));
/** A line without its bullet. */
export const claimOf = (line: string): string => line.replace(/^- /, "").trim();

/** Whether a claim says nothing but that a pull request opened, merged or closed, or a version came out. */
export function isBareEvent(line: string): boolean {
  if (!opensLikeEvent(line)) return false;
  const claim = claimOf(line).replaceAll(LINK, " ").replaceAll(all(TITLE), " ").replaceAll(DAY, " ");
  const rest = claim.replaceAll(all(VERSION), " ").replaceAll(all(PR), " ");
  return !/[\p{L}\p{N}]/u.test(rest.replaceAll(all(HAPPENED), " ").replaceAll(SMALL, " "));
}

/** Whether a line opens by saying one of those happened, whatever it goes on to say. */
export function opensLikeEvent(line: string): boolean {
  const what = `(?:${TITLE.source}|${VERSION.source}|${PR.source}|${PR_LINK.source})`;
  const aside = String.raw`\s*(?:\([^)]*\)\s*)?(?:was |were |got |is )?`;
  return (
    new RegExp(`^${what}${aside}${HAPPENED.source}`, "i").test(claimOf(line)) ||
    new RegExp(`^${HAPPENED.source}\\s+(?:the )?${what}`, "i").test(claimOf(line))
  );
}

/** What an event's line says past the event itself. */
export const claimIn = (line: string): string =>
  claimOf(line)
    .replace(all(TITLE), "")
    .replace(HAPPENED, "")
    .replaceAll(LINK, "")
    .replaceAll(DAY, "")
    .replace(/^[\s,.:;()]+|[\s,.:;()]+$/g, "")
    .replaceAll(/\s*,(?:\s*,)+/g, ",");

/** How a line is matched by the words it opens with: case, spacing and the marks around them aside. */
const plain = (text: string) =>
  text
    .replace(/^[-~>] /, "")
    .replace(/(?:\.\.\.|…)$/, "")
    .trim()
    .replaceAll(/\s+/g, " ")
    .toLowerCase();
export const opensWith = (line: string, words: string): boolean =>
  plain(words) !== "" && plain(line).startsWith(plain(words));

/** The fewest words that tell a line from the others, for a command to name it by. */
export function openingOf(line: string, others: string[]): string {
  const words = claimOf(line).split(" ");
  const isOnly = (words: string) => !others.some((other) => other !== line && opensWith(other, words));
  for (let count = Math.min(6, words.length); count < words.length; count++) {
    const opening = words.slice(0, count).join(" ");
    if (isOnly(opening)) return opening;
  }
  return claimOf(line);
}

/** What a save ends a line in: the record it came from and the day, or the day's link. */
const ENDING = /,\s*(?:\[\[[^\]\n]+\]\],\s*\d{4}-\d{2}-\d{2}|\[\[\d{4}-\d{2}-\d{2}\]\])\.?$/;
/** Only the day, where the claim's own words end in the record's link: "see [[old-cents]], 2026-11-02". */
const DAY_ENDING = /(?<=\[\[([^\]\n]+)\]\]),\s*\d{4}-\d{2}-\d{2}\.?$/;
/** A line that ends in its record's link more than once, with it once. */
export const linkedOnce = (line: string): string =>
  line.replace(/(\[\[[^\]\n]+\]\])(?:,\s*\1)+(?=,\s*\d{4}-\d{2}-\d{2}\.?$)/, "$1");
/** A claim as a hub's line: ending in the record it came from and the day, or the day's link when there's no record. */
export function asLine(claim: string, record: string | undefined, today: string): string {
  const text = claimOf(claim);
  const isWhole = ENDING.test(text) || (record !== undefined && DAY_ENDING.exec(text)?.[1] === record);
  if (isWhole) return linkedOnce(`- ${text}`);
  const own = text.replace(/(?<!\.)\.$/, "");
  return record ? linkedOnce(`- ${own}, [[${record}]], ${today}`) : `- ${own}, [[${today}]]`;
}

/** Whether two lines make one claim, whatever record and day a save ended each in. */
export const isSameClaim = (a: string, b: string): boolean => bare(a) === bare(b);
const bare = (line: string) => {
  const text = claimOf(line);
  return plain(text.replace(ENDING.test(text) ? ENDING : DAY_ENDING, "").replace(/(?<!\.)\.$/, ""));
};

const COMMON_WORDS = new Set(
  "a an and are as at be by do for from go has have in into is it its make new no not of on once or so that the then they this to use was were when with".split(
    " ",
  ),
);
/** The words of a text that say what it's about, each without its ending, so "retries" and "retry" are one. */
export function wordsOf(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const stems = words.filter((word) => !COMMON_WORDS.has(word)).map((word) => word.replace(/ies$/, "y"));
  return new Set(stems.map((word) => (word.length > 3 ? word.replace(/(?:ing|ed|es|s|e)$/, "") : word)));
}
/** Whether a line says what an event's does: half the words or more of whichever says less are the other's too. */
export const isAbout = (claim: string, event: string): boolean => {
  const least = Math.min(wordsOf(claim).size, wordsOf(event).size);
  return least > 0 && sharedWords(claim, event) / least >= 0.5;
};
export const sharedWords = (a: string, b: string): number =>
  [...wordsOf(a)].filter((word) => wordsOf(b).has(word)).length;

/** What a line names that could tie it to another: its records and links, and the code it quotes. */
const names = (line: string): string[] => [
  ...linksIn(line).filter((link) => !/^\d{4}-\d{2}-\d{2}$/.test(link)),
  ...(line.match(/`[^`]+`/g) ?? []),
];
/** The lines that share a name with one of these, those sharing the most first. A name on many lines ties none of them. */
export function relatedTo(news: string[], lines: string[]): string[] {
  const COMMON = 4;
  const MOST = 5;
  const wanted = new Set(news.flatMap(names));
  const uses = (name: string) => lines.filter((line) => names(line).includes(name)).length;
  const telling = new Set([...wanted].filter((name) => uses(name) <= COMMON));
  return lines
    .map((line) => ({ line, shared: names(line).filter((name) => telling.has(name)).length }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, MOST)
    .map(({ line }) => line);
}

export type Change = { before: string[]; after: string[] };

/**
 * The lines a change to a hub would lose, or nothing. Each line gone from the hub has to be in its history under the day
 * it left, as often as it's gone; the history keeps all it had; what stays on the hub keeps its order; and nothing
 * outside `## Now` changes but the two dates and the link to the history.
 */
export function lostLines(hub: Change, history: Change, day: string): string[] {
  const count = (lines: string[], text: string) => lines.filter((line) => line === text).length;
  const held = (lines: string[]) => [...new Set(lines)].filter((line) => !isBlank(line));
  const less = ({ before, after }: Change) => held(before).filter((line) => count(after, line) < count(before, line));

  const now = { before: nowText(hub.before), after: nowText(hub.after) };
  const left = dayLines(history.after, day);
  const gone = held(now.before).filter((line) => count(now.before, line) - count(now.after, line) > count(left, line));
  const rest = { before: outside(hub.before), after: outside(hub.after) };
  const past = { before: undatedLines(history.before), after: undatedLines(history.after) };
  const lost = [...gone, ...less(rest), ...less(past)];
  if (lost.length) return lost;
  return [...outOfOrder(now), ...outOfOrder(rest), ...outOfOrder(past)];
}

const nowText = (lines: string[]): string[] => {
  const section = sectionAt(lines, "Now");
  return section ? lines.slice(section.at + 1, section.end) : [];
};
const outside = (lines: string[]): string[] => {
  const section = sectionAt(lines, "Now");
  return undatedLines(section ? lines.toSpliced(section.at + 1, section.end - section.at - 1) : lines);
};
/** A note without what a save sets in its properties: two dates, and what a new history is about. */
function undatedLines(lines: string[]): string[] {
  const end = frontEnd(lines);
  return lines.filter((line, i) => i >= end || !/^(?:(?:updated|condensed):|about: \[\]$)/.test(line));
}

/** The lines of a history that left on a day. */
export function dayLines(lines: string[], day: string): string[] {
  const { at, end } = sectionAt(lines, "Lines") ?? { at: 0, end: 0 };
  const start = lines.indexOf(`### ${day}`, at);
  if (start < 0 || start >= end) return [];
  const next = lines.findIndex((line, i) => i > start && (i >= end || line.startsWith("### ")));
  return lines.slice(start + 1, next < 0 ? end : next).filter((line) => !isBlank(line));
}

/**
 * A line that no longer comes where it did among the others, those gone and those new left out. Of a line there more than
 * once, any may be the one that's gone, so it's counted how many lines can be kept in their order at most.
 */
function outOfOrder({ before, after }: Change): string[] {
  const [olds, news] = [
    before.filter((line) => after.includes(line)),
    after.filter((line) => before.includes(line)),
  ].map((lines) => lines.filter((line) => !isBlank(line))) as [string[], string[]];
  if (olds.join("\n") === news.join("\n")) return [];
  const count = (lines: string[], text: string) => lines.filter((line) => line === text).length;
  const least = [...new Set(olds)].reduce((sum, line) => sum + Math.min(count(olds, line), count(news, line)), 0);
  let most = [0, ...news.map(() => 0)];
  for (const old of olds) {
    const next = [0];
    for (const [i, line] of news.entries())
      next.push(line === old ? (most[i] ?? 0) + 1 : Math.max(most[i + 1] ?? 0, next[i] ?? 0));
    most = next;
  }
  if (most.at(-1) === least) return [];
  return news.filter((line, i) => line !== olds[i]).slice(0, 1);
}
