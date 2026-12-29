// A note's text: its properties between two --- lines, then its body. The one reader of both.

/** Each property's values: none for an empty one, one for a plain one, each of a list's. */
export type Properties = Record<string, string[]>;

/** A text's lines, and what ends each: a note made on Windows ends them in two characters, and keeps them. */
export function linesIn(text: string): { lines: string[]; brk: string } {
  const isWindows = /^[^\n]*\r\n/.test(text);
  const lines = text.split(isWindows ? /\r?\n/ : "\n");
  if (lines.at(-1) === "") lines.pop();
  return { lines, brk: isWindows ? "\r\n" : "\n" };
}

/** The text those lines make again. */
export const textOf = ({ lines, brk }: { lines: string[]; brk: string }): string => `${lines.join(brk)}${brk}`;

export function parseNote(text: string): { properties: Properties; body: string[] } {
  const { lines } = linesIn(text);
  const properties: Properties = {};
  for (const { name, values } of propertiesIn(lines)) properties[name] = [...(properties[name] ?? []), ...values];
  const end = frontEnd(lines);
  return { properties, body: lines.slice(end ? end + 1 : 0) };
}

// A name ends at the first colon with a space or nothing after it, so one can hold a colon of its own.
const KEY = /^("[^"]*"|'[^']*'|[^\s#-](?:[^:]|:(?=\S))*):(?=\s|$)(.*)$/;
const ITEM = /^[ \t]*- (.*)$/;
/**
 * A line's value, and the comment after it with the space before that: from a # after a space, outside quotes, which open
 * only where a value or an item in brackets starts. One left open runs to the line's end.
 */
const VALUE = /^((?:(?:^|[[,])\s*(?:"(?:\\.|[^"\\])*(?:"|$)|'(?:''|[^'])*(?:'|$))|(?!\s+#).)*)(.*)$/;
const valueIn = (line: string): string => VALUE.exec(line)?.[1] ?? line;

/** `comment`: the one on its own line. `others`: those further down its list. */
type Property = {
  name: string;
  at: number;
  end: number;
  values: string[];
  isList: boolean;
  comment: string;
  others: string[];
};

/** Each property a note has: its name, the lines it takes, and what it holds, a list in brackets or a line each. */
export function propertiesIn(lines: string[]): Property[] {
  const close = frontEnd(lines);
  const keys = lines.slice(0, close).flatMap((line, at) => {
    const [, name = "", rest = ""] = KEY.exec(line) ?? [];
    const [, own = "", comment = ""] = VALUE.exec(rest) ?? [];
    return at && name ? [{ name: unquote(name), at, own, comment }] : [];
  });
  return keys.map(({ name, at, own, comment }, i) => {
    let end = keys[i + 1]?.at ?? close;
    // A blank line or a comment before the next one isn't this one's.
    while (end > at + 1 && /^\s*(?:#.*)?$/.test(lines[end - 1] ?? "")) end--;
    const inside = lines.slice(at + 1, end);
    const whole = [own, ...inside.map(valueIn)].join(" ").trim();
    const isBracketed = /^\[(?!\[).*\]$/.test(whole);
    const items = inside.flatMap((line) => ITEM.exec(line)?.[1] ?? []).map(valueIn);
    const values = isBracketed ? itemsIn(whole) : [own, ...items];
    const isList = isBracketed || (!own.trim() && inside.some((line) => ITEM.test(line)));
    const others = inside.flatMap((line) => VALUE.exec(ITEM.exec(line)?.[1] ?? line)?.[2]?.trim() || []);
    return {
      name,
      at,
      end,
      values: values.map(unquote).filter(Boolean),
      isList,
      comment,
      others: isList ? others : [],
    };
  });
}

/** The items of a list in brackets, split outside quotes. */
const itemsIn = (list: string): string[] =>
  [...list.slice(1, -1).matchAll(/\s*("(?:\\.|[^"\\])*"|'[^']*'|[^,]*?)\s*(?:,|$)/g)].map(([, item = ""]) => item);

/** The line that closes the properties, or 0 in a note with none. Left open, they run to the end. */
export function frontEnd(lines: string[]): number {
  if (lines[0] !== "---") return 0;
  const end = lines.indexOf("---", 1);
  return end < 0 ? lines.length : end;
}

/** A value without its quotes. */
function unquote(text: string): string {
  const value = text.trim();
  if (/^".*"$/.test(value)) return value.slice(1, -1).replaceAll(/\\(["\\])/g, "$1");
  return /^'.*'$/.test(value) ? value.slice(1, -1) : value;
}

/** A value as YAML takes it: quoted when it holds anything that could be read as more than text. */
export const quoted = (value: string): string =>
  /^[\w./+-](?:[\w ./@+-]*[\w./@+-])?$/.test(value) ? value : `"${value.replaceAll(/["\\]/g, "\\$&")}"`;

/** A path as the address of a [text](path) link, one that survives spaces and brackets in it. */
export const addressed = (path: string): string =>
  path.replaceAll(/[% ()#[\]?]/g, (each) => `%${each.charCodeAt(0).toString(16).toUpperCase()}`);
