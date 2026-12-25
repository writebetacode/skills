import { frontEnd, quoted, unquote, valuesOf } from "./text.ts";

// Changes to a note's lines, one property, line or section at a time. None reaches below "## My notes", which is the
// user's.

const MINE = "## My notes";
const LISTS = ["aliases", "tags", "repos", "tickets", "about", "day"];
const isBlank = (line = "") => !line.trim();
const mineAt = (lines: string[]): number => {
  const at = lines.indexOf(MINE);
  return at < 0 ? lines.length : at;
};
/**
 * Which lines are inside a code block, where a # is no heading. A block that's never closed is taken for none, so one
 * can't hide what's below it, and the user's own part of a note is never looked at.
 */
export function inCode(lines: string[], mine = mineAt(lines)): boolean[] {
  const code = lines.map(() => false);
  const fence = (line = "") => /^[ \t]*(`{3,}|~{3,})(.*)$/.exec(line);
  for (let start = 0; start < mine; start++) {
    const [, open] = fence(lines[start]) ?? [];
    if (!open) continue;
    const closes = (line: string) => {
      const [, marks = "", rest = ""] = fence(line) ?? [];
      return marks.startsWith(open) && !rest.trim();
    };
    const end = lines.findIndex((line, i) => i > start && i < mine && closes(line));
    if (end < 0) continue;
    code.fill(true, start, end + 1);
    start = end;
  }
  return code;
}

/** The end of a stretch of lines once its blank ones at the end are left off. */
const textEnd = (lines: string[], start: number, end: number): number => {
  let last = end;
  while (last > start && isBlank(lines[last - 1])) last--;
  return last;
};

/** A new section, at the end of what agents write. */
function appendSection(lines: string[], section: string[]): string[] {
  const mine = mineAt(lines);
  const gap = mine > 0 && !isBlank(lines[mine - 1]) ? [""] : [];
  const rest = lines.slice(mine);
  return [...lines.slice(0, mine), ...gap, ...section, ...(rest.length ? ["", ...rest] : [])];
}

/** Where a property's lines start and end; both where a new one goes when it isn't there. */
function propertyAt(lines: string[], name: string): { start: number; end: number; close: number } {
  const close = frontEnd(lines);
  let start = 1;
  while (start < close && !lines[start]?.startsWith(`${name}:`)) start++;
  let end = start;
  if (start < close) for (end++; end < close && /^([ \t]|-)/.test(lines[end] ?? ""); end++);
  return { start, end, close };
}

/** Whether a property holds a list, or is one that notes keep as a list. */
export function holdsList(lines: string[], name: string): boolean {
  const { start, end } = propertyAt(lines, name);
  const value = lines[start]?.slice(name.length + 1).trim() ?? "";
  const held = end > start && (/^\[.*\]$/.test(value) || (!value && /^[ \t]*- /.test(lines[start + 1] ?? "")));
  return LISTS.includes(name) || held;
}

/** The note with a property set: several values make a list, and so does one where the property holds a list. */
export const withProperty = (lines: string[], name: string, values: string[]): string[] =>
  putProperty(lines, name, values, values.length > 1 || holdsList(lines, name));

/** The note with a value added to a property's list, unless it's there. */
export function withListed(lines: string[], name: string, value: string): string[] {
  const { start, end } = propertyAt(lines, name);
  const own = end > start ? valuesOf(lines[start]?.slice(name.length + 1) ?? "") : [];
  const items = lines.slice(start + 1, end).flatMap((line) => /^[ \t]*- (.*)$/.exec(line)?.[1] ?? []);
  return putProperty(lines, name, [...new Set([...own, ...items.map(unquote), value])], true);
}

function putProperty(lines: string[], name: string, values: string[], isList: boolean): string[] {
  const one = `${name}: ${quoted(values[0] ?? "")}`;
  const entry = !values.length
    ? [`${name}: []`]
    : isList
      ? [`${name}:`, ...values.map((v) => `  - ${quoted(v)}`)]
      : [one];
  const { start, end, close } = propertyAt(lines, name);
  if (!close) return ["---", ...entry, "---", ...(lines.length ? ["", ...lines] : [])];
  return [...lines.slice(0, start), ...entry, ...lines.slice(end)];
}

/** The note with a line at the end of a heading's section, the heading made when missing. */
export function withLine(lines: string[], heading: string, line: string): string[] {
  const mine = mineAt(lines);
  const code = inCode(lines);
  const level = (at: number) => (code[at] ? undefined : /^(#+) /.exec(lines[at] ?? "")?.[1]?.length);
  let at = 0;
  while (at < mine && !(level(at) && lines[at]?.replace(/^#+ /, "") === heading)) at++;
  if (at === mine) return appendSection(lines, [`## ${heading}`, "", line]);
  let end = at + 1;
  while (end < mine && (level(end) ?? Number.POSITIVE_INFINITY) > (level(at) ?? 0)) end++;
  const last = textEnd(lines, at + 1, end);
  const rest = lines.slice(end);
  const gap = last === at + 1 ? [""] : [];
  return [...lines.slice(0, last), ...gap, line, ...(rest.length ? ["", ...rest] : [])];
}

/** A "## " section's heading and end, or nothing when agents have none of that name. */
export function sectionAt(lines: string[], heading: string): { at: number; end: number } | undefined {
  const mine = mineAt(lines);
  const code = inCode(lines);
  const at = lines.findIndex((line, i) => i < mine && !code[i] && line === `## ${heading}`);
  if (at < 0) return undefined;
  let end = at + 1;
  while (end < mine && (code[end] || !/^##? /.test(lines[end] ?? ""))) end++;
  return { at, end };
}

/** What the user wrote in a note, under "## My notes": each line that isn't blank. */
export const mineIn = (lines: string[]): string[] => lines.slice(mineAt(lines) + 1).filter((line) => !isBlank(line));

/** The "### " blocks of a text, each without its blank lines at the end; nothing when it isn't only those. */
export function blocksOf(text: string): string[][] | undefined {
  const lines = text.split("\n");
  if (!/^### ./.test(lines.find((line) => !isBlank(line)) ?? "") || lines.some((line) => /^##? /.test(line)))
    return undefined;
  const starts = lines.flatMap((line, i) => (line.startsWith("### ") ? i : []));
  return starts.map((start, i) => lines.slice(start, textEnd(lines, start, starts[i + 1] ?? lines.length)));
}

/** The note with each block in place of its namesake under a heading, else at that section's end. */
export function withBlocks(lines: string[], heading: string, blocks: string[][]): string[] {
  const section = sectionAt(lines, heading);
  if (!section) return appendSection(lines, [`## ${heading}`, ...blocks.flatMap((block) => ["", ...block])]);
  const { at, end } = section;
  const code = inCode(lines);
  const waiting = [...blocks];
  const kept: string[] = [];
  for (let i = at + 1; i < end; ) {
    const line = lines[i] ?? "";
    const [block] = !code[i] && line.startsWith("### ") ? waiting.filter(([title]) => title === line) : [];
    if (!block) {
      kept.push(line);
      i++;
      continue;
    }
    waiting.splice(waiting.indexOf(block), 1);
    let next = i + 1;
    while (next < end && (code[next] || !/^#{1,3} /.test(lines[next] ?? ""))) next++;
    kept.push(...block, ...lines.slice(textEnd(lines, i + 1, next), next));
    i = next;
  }
  const added = waiting.flatMap((block) => ["", ...block]);
  const last = textEnd(kept, 0, kept.length);
  const tail = kept.slice(last);
  const gap = added.length && !tail.length && end < lines.length ? [""] : tail;
  return [...lines.slice(0, at + 1), ...kept.slice(0, last), ...added, ...gap, ...lines.slice(end)];
}

/** The note with only these lines under a "## " heading, in place of what's there. */
export function withSection(lines: string[], heading: string, body: string[]): string[] {
  const section = sectionAt(lines, heading);
  if (!section) return appendSection(lines, [`## ${heading}`, "", ...body]);
  const rest = lines.slice(section.end);
  return [...lines.slice(0, section.at + 1), "", ...body, ...(rest.length ? ["", ...rest] : [])];
}

/** The note with a text of its own at the end of a "## " section, unless the note says it already. */
export function withParagraph(lines: string[], heading: string, text: string): string[] {
  if (lines.slice(0, mineAt(lines)).includes(text)) return lines;
  const section = sectionAt(lines, heading);
  if (!section) return appendSection(lines, [`## ${heading}`, "", text]);
  const last = textEnd(lines, section.at + 1, section.end);
  const rest = lines.slice(section.end);
  return [...lines.slice(0, last), "", text, ...(rest.length ? ["", ...rest] : [])];
}

/** The note with a text before anything else it says, unless it's there. */
export function withOpening(lines: string[], text: string): string[] {
  const close = frontEnd(lines);
  const start = close ? close + 1 : 0;
  const body = lines.slice(start);
  const first = body.findIndex((line) => !isBlank(line));
  if (first >= 0 && body[first] === text.split("\n")[0]) return lines;
  return [...lines.slice(0, start), ...(start ? [""] : []), ...text.split("\n"), "", ...body.slice(Math.max(first, 0))];
}

/** A file's place in a folder record's list: a link that survives spaces and brackets in its name. */
const listed = (file: string): string => {
  const codes: Record<string, string> = {
    "%": "%25",
    " ": "%20",
    "(": "%28",
    ")": "%29",
    "#": "%23",
    "[": "%5B",
    "]": "%5D",
  };
  return `- [${file.replaceAll(/[[\]]/g, "\\$&")}](${file.replaceAll(/[% ()#[\]]/g, (c) => codes[c] ?? c)})`;
};

/** Whether the list made a line: a relative link into the folder. A URL, a path elsewhere or an anchor was put there. */
function isListed(line: string): boolean {
  const [, to] = /^- \[(?:[^\]\\]|\\.)*\]\(([^)]*)\)[ \t]*$/.exec(line) ?? [];
  return to !== undefined && !/^([A-Za-z][A-Za-z0-9+.-]*:|[/#]|\.\.\/)/.test(to);
}

/** The note with its "## Files" listing these, every other line there kept above them. */
export function withFiles(lines: string[], files: string[]): string[] {
  const list = files.length ? ["", ...files.map(listed)] : [];
  const section = sectionAt(lines, "Files");
  if (!section) return appendSection(lines, ["## Files", ...list]);
  const kept = lines.slice(section.at + 1, section.end).filter((line) => !isListed(line));
  const start = kept.findIndex((line) => !isBlank(line));
  const own = start < 0 ? [] : ["", ...kept.slice(start, textEnd(kept, start, kept.length))];
  const rest = lines.slice(section.end);
  return [...lines.slice(0, section.at + 1), ...own, ...list, ...(rest.length ? ["", ...rest] : [])];
}

/** The text with each [[link]] to a note, whatever folder and case it's written with, leading to its new name. */
export const relinked = (text: string, old: string, name: string): string =>
  text.replaceAll(/\[\[([^\]|#\n]*)(?=[\]|#])/g, (link, to: string) =>
    to.replace(/.*\//, "").replace(/\.md$/, "").toLowerCase() === old.toLowerCase() ? `[[${name}` : link,
  );
