// A note's text: its properties between two --- lines, then its body. The one reader of both.

/** Each property's values: none for an empty one, one for a plain one, each of a list's. */
export type Properties = Record<string, string[]>;

export function parseNote(text: string): { properties: Properties; body: string[] } {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  const properties: Properties = {};
  const end = frontEnd(lines);
  let key = "";
  for (const line of lines.slice(1, end)) {
    const [, name, value = ""] = /^([A-Za-z_][\w-]*):(.*)$/.exec(line) ?? [];
    const [, item] = /^[ \t]*- (.*)$/.exec(line) ?? [];
    if (name) key = name;
    else if (item === undefined || !key) continue;
    const had = properties[key] ?? [];
    properties[key] = [...had, ...(name ? valuesOf(value) : [unquote(item ?? "")])].filter(Boolean);
  }
  return { properties, body: lines.slice(end ? end + 1 : 0) };
}

/** The line that closes the properties, or 0 in a note with none. Left open, they run to the end. */
export function frontEnd(lines: string[]): number {
  if (lines[0] !== "---") return 0;
  const end = lines.indexOf("---", 1);
  return end < 0 ? lines.length : end;
}

/** A property's values as written on its own line: a list in brackets, split outside quotes, or one value. */
export function valuesOf(text: string): string[] {
  const value = text.trim();
  if (!/^\[.*\]$/.test(value) || value.startsWith("[[")) return [unquote(value)].filter(Boolean);
  const items = value.slice(1, -1).matchAll(/\s*("(?:\\.|[^"\\])*"|'[^']*'|[^,]*?)\s*(?:,|$)/g);
  return [...items].map(([, item = ""]) => unquote(item)).filter(Boolean);
}

/** A value without its quotes. */
export function unquote(text: string): string {
  const value = text.trim();
  if (/^".*"$/.test(value)) return value.slice(1, -1).replaceAll(/\\(["\\])/g, "$1");
  return /^'.*'$/.test(value) ? value.slice(1, -1) : value;
}

/** A value as YAML takes it: quoted when it holds anything that could be read as more than text. */
export const quoted = (value: string): string =>
  /^[\w./+-](?:[\w ./@+-]*[\w./@+-])?$/.test(value) ? value : `"${value.replaceAll(/["\\]/g, "\\$&")}"`;
