// The strings a JSON or TOML file holds, found where they are, so one can change and the rest of the file stay as it is.

/** One of them: the keys that lead to it, a list's by number, what it says as written, and where that starts. */
export type Held = { keys: string[]; value: string; at: number };

const JSON_PARTS = /"(?:\\.|[^"\\\n])*"|\/\/.*|\/\*[\s\S]*?\*\/|[{}[\],:]/g;
const TOML_PARTS = /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'[^'\n]*'|#.*|[\w+-]+|[{}[\],=\n]/g;
/** A comment, or a text over several lines, which is nothing to read. */
const PASSED = /^(?:\/[/*]|#|"""|''')/;

/** Comments and commas at a list's end are fine in either. */
export function stringsIn(text: string, isToml: boolean): Held[] {
  const found: Held[] = [];
  let section: string[] = [];
  let heading: string[] | undefined;
  /** What each part is inside of, the file itself first: the key it's at, and whether that key's value comes next. */
  const inside: { isList: boolean; keys: string[]; isValue: boolean }[] = [
    { isList: false, keys: [], isValue: !isToml },
  ];
  for (const { 0: part, index } of text.matchAll(isToml ? TOML_PARTS : JSON_PARTS)) {
    const here = inside.at(-1);
    if (!here || PASSED.test(part)) continue;
    const isOuter = inside.length === 1;
    const name = part.replace(/^(["'])(.*)\1$/, "$2");
    if (part === "\n") {
      if (isOuter) Object.assign(here, { keys: [], isValue: false });
    } else if (part === "[" && isOuter && isToml && !here.isValue) heading = [];
    else if (part === "]" && heading) [section, heading] = [heading, undefined];
    else if (heading) heading.push(name);
    else if (part === "{") inside.push({ isList: false, keys: [], isValue: false });
    else if (part === "[") inside.push({ isList: true, keys: ["0"], isValue: true });
    else if (part === "}" || part === "]") inside.splice(Math.max(1, inside.length - 1));
    else if (part === ":" || part === "=") here.isValue = true;
    else if (part === ",") {
      if (here.isList) here.keys = [`${Number(here.keys[0]) + 1}`];
      else if (!isOuter) Object.assign(here, { keys: [], isValue: false });
    } else if (!here.isValue) here.keys.push(name);
    else if (name !== part)
      found.push({ keys: [...section, ...inside.flatMap(({ keys }) => keys)], value: name, at: index + 1 });
  }
  return found;
}

/** The text with each string that `to` gives another for changed. */
export function withStrings(
  text: string,
  isToml: boolean,
  to: (held: Held, all: Held[]) => string | undefined,
): string {
  const all = stringsIn(text, isToml);
  let anew = "";
  let done = 0;
  for (const held of all) {
    const other = to(held, all);
    if (other === undefined) continue;
    anew += text.slice(done, held.at) + other;
    done = held.at + held.value.length;
  }
  return anew + text.slice(done);
}
