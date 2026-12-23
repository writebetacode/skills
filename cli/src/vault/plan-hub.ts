import { withLine, withProperty } from "./edit.ts";
import type { Edit } from "./history.ts";
import {
  asLine,
  claimIn,
  claimOf,
  daysIn,
  isAbout,
  isBareEvent,
  isSameClaim,
  linkedOnce,
  linksIn,
  type NowLine,
  nowLines,
  openingOf,
  opensLikeEvent,
  opensWith,
} from "./lines.ts";

// What a save asks of one hub, worked out on its lines: which are added, corrected and leaving, or why not.

export type Mark =
  | { kind: "add"; claim: string }
  | { kind: "correct"; words: string; claim: string }
  | { kind: "leave"; words: string; why: string };

export type Facts = {
  hub: string;
  record: string | undefined;
  today: string;
  /** Whether a name is a finished plan's: undefined when it's no plan's. */
  isFinished: (name: string) => boolean | undefined;
};
export type HubEdit = Edit & {
  /** The lines that are new, corrected ones among them. */
  news: string[];
  added: number;
  corrected: number;
  /** Claims the hub made already. */
  known: number;
  events: number;
  left: number;
  problems: string[];
};

export function planHub(before: string[], past: string[], marks: Mark[], facts: Facts): HubEdit {
  const { hub, record, today } = facts;
  const problems: string[] = [];
  const now = nowLines(before);
  const texts = now.map(({ text }) => text);
  const swaps = new Map<number, string>();
  const leaving = new Set<number>();
  const news: string[] = [];
  let known = 0;

  /** The line that opens with these words, its repeats too; nothing, with why, when none does or several do. */
  const lineAt = (words: string, isDone: () => boolean): NowLine[] => {
    const found = now.filter(({ text }) => opensWith(text, words));
    const [first] = found;
    const different = [...new Set(found.map(({ text }) => text))];
    if (!first) {
      // Said again after a save cut off, or twice: its line left already.
      if (!isDone()) problems.push(`[[${hub}]] has no line that opens with "${words}"`);
      return [];
    }
    if (different.length > 1) {
      const openings = different.map((text) => `  - ${openingOf(text, texts)}`).join("\n");
      problems.push(`"${words}" opens ${different.length} lines on [[${hub}]], so more of the one meant:\n${openings}`);
      return [];
    }
    if (found.some(({ isAgents }) => !isAgents)) {
      problems.push(
        `"${words}" on [[${hub}]] is the user's own line, which stays as it is: what's true now goes on a \`- \` line of its own`,
      );
      return [];
    }
    return found;
  };
  const twice = (words: string) => `"${words}" on [[${hub}]] is changed twice in this save: one \`~\` or \`>\` a line`;
  const hasLeft = (words: string) => past.some((line) => opensWith(line, words));
  const isKnown = (line: string) => [...texts, ...news].some((text) => isSameClaim(linkedOnce(text), line));

  for (const mark of marks) {
    if (mark.kind === "leave") continue;
    const line = asLine(mark.claim, record, today);
    if (isBareEvent(line)) {
      problems.push(
        `"${claimOf(mark.claim)}" is only an event, which git and the host keep: what's true on [[${hub}]] because of it, or nothing`,
      );
      continue;
    }
    if (mark.kind === "correct") {
      const [first, ...repeats] = lineAt(mark.words, () => hasLeft(mark.words));
      if (first && isSameClaim(first.text, line)) {
        known++;
        continue;
      }
      if (first && swaps.has(first.at)) problems.push(twice(mark.words));
      else if (first) {
        swaps.set(first.at, line);
        for (const { at } of repeats) leaving.add(at);
        news.push(line);
      }
      if (first || !hasLeft(mark.words)) continue;
    }
    if (isKnown(line)) known++;
    else news.push(line);
  }
  const added = news.filter((line) => ![...swaps.values()].includes(line));

  const staying = () => [...now.flatMap(({ at, text }) => (leaving.has(at) ? [] : (swaps.get(at) ?? text))), ...added];
  const chosen: { found: NowLine[]; why: string; words: string }[] = [];
  for (const mark of marks) {
    if (mark.kind !== "leave") continue;
    const found = lineAt(mark.words, () => hasLeft(mark.words));
    if (!found.length) continue;
    // Said again: what the words find is the newer line, the older one gone already.
    if (opensWith(found[0]?.text ?? "", mark.why) && hasLeft(mark.words)) continue;
    if (found.some(({ at }) => swaps.has(at))) {
      problems.push(twice(mark.words));
      continue;
    }
    for (const { at } of found) leaving.add(at);
    chosen.push({ found, why: mark.why, words: mark.words });
  }
  const claims = marks.flatMap((mark) => (mark.kind === "leave" ? [] : mark.claim));
  for (const { found, why, words } of chosen) {
    const text = found[0]?.text ?? "";
    const problem = whyNot(text, why, { ...facts, staying: staying(), claims });
    if (problem) problems.push(`"${words}" on [[${hub}]] ${problem}`);
  }

  const events = now.filter(
    ({ at, text, isAgents }) => isAgents && !leaving.has(at) && !swaps.has(at) && isBareEvent(text),
  );
  const left = leaving.size;
  for (const { at } of events) leaving.add(at);
  const moved = now.flatMap(({ at, text }) => (leaving.has(at) || swaps.has(at) ? text : []));
  const kept = before.flatMap((line, at) => (leaving.has(at) ? [] : (swaps.get(at) ?? line)));
  let lines = added.reduce((all, line) => withLine(all, "Now", line), kept);
  // Condensed: what could be told to be ready has gone.
  if (chosen.length && !readyToLeave(lines, facts).length) lines = withProperty(lines, "condensed", [today]);
  return {
    lines,
    moved,
    news,
    added: added.length,
    corrected: swaps.size,
    known,
    events: events.length,
    left,
    problems,
  };
}

/** Why a line may not leave for the reason given, or nothing when it may. */
function whyNot(
  text: string,
  why: string,
  { hub, isFinished, staying, claims }: Facts & { staying: string[]; claims: string[] },
): string | undefined {
  if (why === "event") {
    if (!opensLikeEvent(text)) return "doesn't open like an event, so it leaves only for a newer line that replaces it";
    if (isBareEvent(text) || claims.some((claim) => isAbout(claim, claimIn(text)))) return undefined;
    return `also says "${claimIn(text)}": still true → that on a \`- \` line of its own in this save; on the hub already → \`=> <how that line opens>\``;
  }
  if (why === "done") {
    if (!isPlans(text)) return "isn't a plan's line, so it leaves only for a newer line that replaces it";
    const plans = plansOf(text, isFinished);
    const open = plans.filter((name) => !isFinished(name));
    if (open.length) return `is about ${open.map((name) => `[[${name}]]`).join(", ")}, which isn't completed`;
    return plans.length ? undefined : "links no plan";
  }
  if (opensWith(text, why)) return "can't be replaced by itself: how the newer line opens";
  const found = [...new Set(staying.filter((line) => opensWith(line, why)))];
  const [newer] = found;
  if (!newer || found.length > 1)
    return `leaves for one newer line that stays on [[${hub}]], and ${found.length ? "several open" : "none there opens"} with "${why}"`;
  const day = (line: string) => daysIn(line).toSorted().at(-1) ?? "";
  if (day(newer) < day(text))
    return `can't be replaced by an older line: "${openingOf(newer, staying)}", ${day(newer)}`;
  return undefined;
}

const isPlans = (text: string) => /^(?:planned|planning)\b/i.test(claimOf(text));
const plansOf = (text: string, isFinished: Facts["isFinished"]) =>
  linksIn(text).filter((name) => isFinished(name) !== undefined);

/** The lines a command could tell are ready to leave, each as the mark that sends it: events, and finished plans. */
export function readyToLeave(lines: string[], { isFinished }: Pick<Facts, "isFinished">): string[] {
  const now = nowLines(lines).filter(({ isAgents }) => isAgents);
  const texts = nowLines(lines).map(({ text }) => text);
  const isDone = (text: string) => {
    const plans = plansOf(text, isFinished);
    return isPlans(text) && plans.length > 0 && plans.every(isFinished);
  };
  return now.flatMap(({ text }) => {
    const why = opensLikeEvent(text) ? "event" : isDone(text) ? "done" : undefined;
    return why ? `> ${openingOf(text, texts)} => ${why}` : [];
  });
}

/** The records several lines of a hub came from, so one may replace another, each with how its lines open. */
export function sharing(lines: string[]): string[] {
  const now = nowLines(lines).filter(({ isAgents, text }) => isAgents && !opensLikeEvent(text));
  const texts = now.map(({ text }) => text);
  const by = new Map<string, string[]>();
  for (const text of texts)
    for (const link of new Set(linksIn(text)))
      if (!/^(?:\d{4}-\d{2}-\d{2}$|https?:)/.test(link)) by.set(link, [...(by.get(link) ?? []), text]);
  return [...by].flatMap(([link, of]) =>
    of.length > 1 ? `- [[${link}]]: ${of.map((text) => openingOf(text, texts)).join(" / ")}` : [],
  );
}
