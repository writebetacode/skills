// Jira keeps a ticket's text in Atlassian's own document format, so Markdown is turned into it on the way there, where it
// would show as bare marks, and back into Markdown to be read.
// https://developer.atlassian.com/cloud/jira/platform/apis/document/structure/

type Mark = { type: string; attrs?: { href?: string } };
export type Node = { type: string; text?: string; attrs?: Record<string, unknown>; marks?: Mark[]; content?: Node[] };
export type Doc = Node & { type: "doc"; version: 1; content: Node[] };

/** What opens a block of code: its mark, then its language. */
const FENCE = /^\s*(`{3,}(?!.*`)|~{3,})\s*(\S*)/;
/** What closes one: the same mark, at least as long, alone on its line. */
const isClosed = (line: string, mark: string) => /^\s*(`{3,}|~{3,})\s*$/.exec(line)?.[1]?.startsWith(mark) === true;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*$/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const ITEM = /^(\s*)(?:[-*+]|(\d+)[.)])\s+(.*)$/;
const QUOTE = /^\s*>\s?/;

export const paragraph = (text: string): Node => ({ type: "paragraph", content: inline(text) });

export const toAdf = (markdown: string): Doc => ({
  type: "doc",
  version: 1,
  content: blocks(markdown.replaceAll("\r\n", "\n").split("\n")),
});

function blocks(lines: string[]): Node[] {
  const made: Node[] = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i] ?? "";
    /** The lines from here on that go on being the same thing. */
    const take = (goesOn: (line: string, next: string) => boolean) => {
      const from = i++;
      while (i < lines.length && goesOn(lines[i] ?? "", lines[i + 1] ?? "")) i++;
      return lines.slice(from, i);
    };
    const [, hashes, title = ""] = HEADING.exec(line) ?? [];
    const [, mark, language] = FENCE.exec(line) ?? [];
    if (!line.trim()) i++;
    else if (mark) {
      const text = take((each) => !isClosed(each, mark)).slice(1);
      i++;
      const code = text.join("\n");
      made.push({
        type: "codeBlock",
        ...(language ? { attrs: { language } } : {}),
        ...(code ? { content: [{ type: "text", text: code }] } : {}),
      });
    } else if (hashes) {
      made.push({ type: "heading", attrs: { level: hashes.length }, content: inline(title) });
      i++;
    } else if (RULE.test(line)) {
      made.push({ type: "rule" });
      i++;
    } else if (QUOTE.test(line)) {
      const inside = blocks(take((each) => QUOTE.test(each)).map((each) => each.replace(QUOTE, "")));
      if (inside.length) made.push({ type: "blockquote", content: inside.flatMap(plainBlock) });
    } else if (ITEM.test(line)) {
      const isIn = (each: string) => /^\s+\S/.test(each);
      const isCode = codeIn();
      isCode(line);
      const goesOn = (each: string, next: string) => {
        // Any number of blank lines, in code.
        const inCode = isCode(each);
        return ITEM.test(each) || isIn(each) || (!each.trim() && (inCode || isIn(next)));
      };
      made.push(...lists(take(goesOn)));
    } else made.push(paragraph(take((each) => isText(each)).join("\n")));
  }
  return made;
}

/** Says of each line of a list, given in turn, whether a block of code in it is open there. */
function codeIn(): (line: string) => boolean {
  let open: string | undefined;
  return (line) => {
    const was = open;
    if (!was) open = FENCE.exec(ITEM.exec(line)?.[3] ?? line)?.[1];
    else if (isClosed(line, was)) open = undefined;
    return was !== undefined;
  };
}

const isText = (line: string) =>
  line.trim() !== "" && ![FENCE, HEADING, RULE, ITEM, QUOTE].some((other) => other.test(line));

/** A quote or a list's item holds no heading, rule or quote. */
function plainBlock(node: Node): Node | Node[] {
  if (node.type === "blockquote") return node.content ?? [];
  if (node.type === "heading") return { type: "paragraph", ...(node.content ? { content: node.content } : {}) };
  return node.type === "rule" ? paragraph("---") : node;
}

/** The lines of a list and of the lists in its items, each made of the ones set further in than its first. */
function lists(lines: string[]): Node[] {
  const made: Node[] = [];
  const setIn = (line = "") => (line.trim() ? line.length - line.trimStart().length : Number.POSITIVE_INFINITY);
  const indent = setIn(lines[0]);
  for (let i = 0; i < lines.length; ) {
    const [, , number, text = ""] = ITEM.exec(lines[i] ?? "") ?? [];
    const from = ++i;
    while (i < lines.length && setIn(lines[i]) > indent) i++;
    const deeper = Math.min(...lines.slice(from, i).map(setIn));
    const inside = lines.slice(from, i).map((line) => line.slice(deeper));
    // It may open with code. Else its text goes on until a blank line, or another block.
    if (FENCE.test(text)) inside.unshift(text);
    const end = inside.findIndex((line) => !isText(line));
    const more = inside.splice(0, end < 0 ? inside.length : end);
    const nested = blocks(inside).flatMap(plainBlock);
    // A box to tick shows as bare brackets there.
    const own = FENCE.test(text) ? [] : [paragraph([text.replace(/^\[ \]\s+/, ""), ...more].join("\n"))];
    const type = number === undefined ? "bulletList" : "orderedList";
    const last = made.at(-1);
    const list: Node = last?.type === type ? last : { type, content: [] };
    if (list !== last) {
      if (number !== undefined && number !== "1") list.attrs = { order: Number(number) };
      made.push(list);
    }
    list.content?.push({ type: "listItem", content: [...own, ...nested] });
  }
  return made;
}

const raw = String.raw;
/** Brackets inside a link's words or address, in pairs. */
const PAIR = raw`\([^\s<>()]*\)`;
const URL = raw`https?:\/\/(?:[^\s<>()\]]|${PAIR})*(?:[^\s<>()\].,;:!?'"]|${PAIR})`;
const PLAIN = raw`(?:[^\s<>()]|${PAIR})+`;
const INLINE = new RegExp(
  [
    "`([^`\\n]+)`",
    raw`\[((?:[^[\]\n]|\[[^[\]\n]*\])+)\]\((?:<([^<>\n]+)>|(${PLAIN}))\)`,
    raw`\*\*([^*\n]+)\*\*|~~([^~\n]+)~~`,
    raw`(?<![\w*])\*([^*\s][^*\n]*)\*(?![\w*])|(?<!\w)_([^_\s][^_\n]*)_(?!\w)`,
    raw`(${URL})|(\n)`,
  ].join("|"),
  "g",
);
const IS_URL = new RegExp(`^${URL}$`);
const IS_PLAIN = new RegExp(`^${PLAIN}$`);

function inline(text: string, marks: Mark[] = []): Node[] {
  const made: Node[] = [];
  const say = (words: string, with_: Mark[] = marks) => {
    const last = made.at(-1);
    if (!words) return;
    if (last?.type === "text" && JSON.stringify(last.marks ?? []) === JSON.stringify(with_)) last.text += words;
    else made.push({ type: "text", text: words, ...(with_.length ? { marks: with_ } : {}) });
  };
  const link = (href: string): Mark => ({ type: "link", attrs: { href } });
  let at = 0;
  for (const found of text.matchAll(INLINE)) {
    const [whole, code, label, odd, href = odd ?? "", strong, strike, star, bar, url, brk] = found;
    say(text.slice(at, found.index));
    at = found.index + whole.length;
    // Code goes with a link and with no other mark.
    if (code !== undefined) say(code, [...marks.filter(({ type }) => type === "link"), { type: "code" }]);
    else if (label !== undefined) made.push(...inline(label, [...marks, link(href)]));
    else if (strong !== undefined) made.push(...inline(strong, [...marks, { type: "strong" }]));
    else if (strike !== undefined) made.push(...inline(strike, [...marks, { type: "strike" }]));
    else if ((star ?? bar) !== undefined) made.push(...inline(star ?? bar ?? "", [...marks, { type: "em" }]));
    else if (url !== undefined) say(url, marks.some(({ type }) => type === "link") ? marks : [...marks, link(url)]);
    else if (brk) made.push({ type: "hardBreak" });
  }
  say(text.slice(at));
  return made;
}

/** A document as Markdown; one that's plain text already stays so. */
export function fromAdf(doc: Node | string | null | undefined): string {
  if (!doc || typeof doc === "string") return doc ?? "";
  return (doc.content ?? []).map(shown).filter(Boolean).join("\n\n");
}

const attr = ({ attrs = {} }: Node, name: string) => `${attrs[name] ?? ""}`;
const inset = (text: string, by: string) => text.replaceAll(/\n(?=.)/g, `\n${by}`);

function shown(node: Node): string {
  const { type, content = [] } = node;
  const inside = () => content.map(shown).join("");
  const under = (between = "\n\n") => content.map(shown).filter(Boolean).join(between);
  const items = (mark: (i: number) => string) =>
    content.map((item, i) => mark(i) + inset(shown(item), " ".repeat(mark(i).length))).join("\n");
  switch (type) {
    case "text":
      return marked(node);
    case "hardBreak":
      return "\n";
    case "heading":
      return `${"#".repeat(Number(attr(node, "level")) || 1)} ${inside()}`;
    case "bulletList":
      return items(() => "- ");
    case "orderedList":
      return items((i) => `${(Number(attr(node, "order")) || 1) + i}. `);
    case "listItem":
      // Two paragraphs with no line between them would be one.
      return content
        .filter((each) => shown(each))
        .map((each, i) => `${i && each.type === "paragraph" ? "\n" : ""}${shown(each)}`)
        .join("\n");
    case "taskList":
      return content.map((item) => `- [${attr(item, "state") === "DONE" ? "x" : " "}] ${shown(item)}`).join("\n");
    case "codeBlock": {
      // Longer than any line of its own that would close it.
      const text = inside();
      const marks = [...text.matchAll(/^\s*(`{3,})/gm)].map(([, mark = ""]) => mark.length + 1);
      const fence = "`".repeat(Math.max(3, ...marks));
      return `${fence}${attr(node, "language")}\n${text}\n${fence}`;
    }
    case "blockquote":
      return under().replaceAll(/^/gm, "> ");
    case "rule":
      return "---";
    case "mention":
      return attr(node, "text") || `@${attr(node, "id")}`;
    case "emoji":
      return attr(node, "text") || attr(node, "shortName");
    case "status":
      return attr(node, "text");
    case "inlineCard":
    case "blockCard":
    case "embedCard":
      return attr(node, "url");
    case "date": {
      const day = new Date(Number(attr(node, "timestamp")));
      return Number.isNaN(day.getTime()) ? "" : day.toISOString().slice(0, 10);
    }
    case "media":
    case "mediaInline":
      return "(a file, on the ticket)";
    case "table":
      return under("\n");
    case "tableRow":
      return `| ${content.map((cell) => shown(cell).replaceAll("\n", " ")).join(" | ")} |`;
    case "expand":
    case "nestedExpand":
      return [attr(node, "title"), under()].filter(Boolean).join("\n\n");
    default:
      // Text holds its own; any other holds blocks, or inline text when a block's.
      return content.some(({ type: kind }) => kind === "paragraph" || kind.endsWith("List")) ? under() : inside();
  }
}

/** Words with their marks around them, the same way out whichever order Jira has the marks in. */
function marked({ text = "", marks = [] }: Node): string {
  const has = (type: string) => marks.find((mark) => mark.type === type);
  // Stars inside stars would be read as neither.
  const around = { code: "`", em: has("strong") ? "_" : "*", strike: "~~", strong: "**" };
  const said = Object.entries(around).reduce((all, [type, sign]) => (has(type) ? sign + all + sign : all), text);
  const link = has("link");
  const href = link?.attrs?.href ?? "";
  if (!link || (href === said && IS_URL.test(href))) return said;
  return `[${said}](${IS_PLAIN.test(href) ? href : `<${href}>`})`;
}

const KEPT =
  "doc paragraph heading bulletList orderedList listItem codeBlock blockquote rule text hardBreak inlineCard";
const KEPT_MARKS = "link code em strike strong";
const MISREAD = "words Markdown would read another way";

/**
 * What a document holds that wouldn't come back from Markdown as it was, by its names, so nothing is written over what
 * would be lost.
 */
export function beyondMarkdown(doc: Node | string | null | undefined): string[] {
  if (!doc || typeof doc === "string") return [];
  const unknown = [...new Set(unknownIn(doc))];
  const isSame = () => JSON.stringify(bare(doc)) === JSON.stringify(bare(toAdf(fromAdf(doc))));
  return unknown.length || isSame() ? unknown : [MISREAD];
}

function unknownIn({ type, marks = [], content = [] }: Node): string[] {
  // A row in a table isn't one more thing.
  if (!KEPT.split(" ").includes(type)) return [type];
  const others = marks.map((mark) => mark.type).filter((mark) => !KEPT_MARKS.split(" ").includes(mark));
  return [...others, ...content.flatMap(unknownIn)];
}

/** A document without what makes no difference to a reader: Jira's own ids, how text is cut up, blanks at the ends. */
function bare(node: Node): unknown {
  const { type, attrs = {}, content = [] } = node;
  if (!content.some((each) => /^(?:text|hardBreak|inlineCard)$/.test(each.type))) {
    const inside = content.map(bare).filter(Boolean);
    if (type === "paragraph") return undefined;
    return [type, attrs.level, attrs.order === 1 ? undefined : attrs.order, inside];
  }
  const words: { text: string; marks: string }[] = [];
  for (const each of content) {
    const text = each.type === "hardBreak" ? "\n" : each.type === "text" ? (each.text ?? "") : attr(each, "url");
    // A bare address is a link either way.
    const marks = (each.type === "text" ? (each.marks ?? []) : [])
      .filter((mark) => mark.type !== "link" || mark.attrs?.href !== text)
      .map((mark) => `${mark.type} ${mark.attrs?.href ?? ""}`)
      .sort()
      .join();
    const last = words.at(-1);
    if (last?.marks === marks) last.text += text;
    else words.push({ text, marks });
  }
  const [first, last] = [words[0], words.at(-1)];
  if (first) first.text = first.text.trimStart();
  if (last) last.text = last.text.trimEnd();
  const said = words.filter(({ text }) => text);
  return said.length || type !== "paragraph" ? [type, attrs.level, attrs.language || undefined, said] : undefined;
}
