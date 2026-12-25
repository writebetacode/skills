import { Refused } from "../shell.ts";
import { inCode } from "../vault/edit.ts";

// What a pull request's review file says to post, in the shape skills/review/file.md gives it: read once here, so what's
// shown before a post and what the post sends can't differ.

/** `at`: its heading's line in the file, and `end`, the line after its last. */
export type Entry = {
  number: string;
  heading: string;
  at: number;
  end: number;
  walked: boolean;
  doubt?: string;
  body: string;
} & ({ kind: "comment"; path: string; from: number; to: number } | { kind: "reply"; thread: string });

/** The line a comment opens with that ties it to its finding, hidden where it's posted. */
export const MARK = /^<!-- review:\d+ -->\r?\n/;

const KEYS =
  /^(proof|possibly withdraw|walked|reply to|linked|posted|resolve|Thread|The ask|Example|Reply draft|Nothing to add):(?: (.*)|\s*)$/;
type Key =
  | "proof"
  | "possibly withdraw"
  | "walked"
  | "reply to"
  | "linked"
  | "posted"
  | "resolve"
  | "Thread"
  | "The ask"
  | "Example"
  | "Reply draft"
  | "Nothing to add"
  | "context";

/** The link to its pull request on a review's title line. */
export function titleLink(lines: string[]): string | undefined {
  const title = lines.find((line) => line.startsWith("# ")) ?? "";
  return /^# \[.*?\]\(<?([^)>]+)>?\)/.exec(title)?.[1];
}

/** Where `## My notes` starts, everything below it the user's, whatever it looks like; none → -1. */
const mineAt = (lines: string[], code: boolean[]) =>
  lines.findIndex((line, i) => !code[i] && line.trim() === "## My notes");

/**
 * The lines that may hold a key of the file's own, any other blank: those of the user's notes, and those in a code
 * block, since a finding's test can hold one that reads as a key.
 */
export function plain(lines: string[]): string[] {
  const code = inCode(lines);
  const mine = mineAt(lines, code);
  return lines.map((line, i) => (code[i] || (mine >= 0 && i > mine) ? "" : line));
}

/** The entries that would post, in the file's order; refused, naming each, when one can't be read. */
export function entriesIn(lines: string[]): Entry[] {
  const code = inCode(lines);
  const mine = mineAt(lines, code);
  const heads = lines.flatMap((line, i) => (!code[i] && line.startsWith("## ") && (mine < 0 || i <= mine) ? [i] : []));
  const wrong: string[] = [];
  const entries = heads.flatMap((at, i): Entry[] => {
    const [, number, heading = ""] = /^## (\d+)\. (.*)$/.exec(lines[at] ?? "") ?? [];
    if (!number) return [];
    const end = heads[i + 1] ?? lines.length;
    const says = partsOf(lines.slice(at + 1, end), code.slice(at + 1, end));
    const read = (): Entry[] => {
      if (says.linked !== undefined || says["Nothing to add"] !== undefined) return [];
      const doubt = says["possibly withdraw"];
      const shared = { number, heading, at, end, walked: says.walked !== undefined, ...(doubt ? { doubt } : {}) };
      const mark = `<!-- review:${number} -->\n`;
      const draft = says["Reply draft"];
      const posted = says.posted?.replace(/^\S+\s*/, "");
      const thread = bare(says["reply to"] ?? posted ?? "");
      if (draft) {
        if (!thread) throw new Refused("its Reply draft needs `reply to: <thread url>`");
        return [{ ...shared, kind: "reply", thread, body: mark + draft }];
      }
      if (says["reply to"] !== undefined || posted !== undefined) return [];
      const [, label, path, from, to] =
        /^((?:issue|question) \((?:blocking|non-blocking)\)):?\s*`?(\S.*?):(\d+)(?:-(\d+))?`?\s*$/.exec(heading) ?? [];
      if (!label || !path)
        throw new Refused("its heading needs <issue|question> (<blocking|non-blocking>): <file>:<line>");
      if (!says["The ask"]) throw new Refused("no `The ask:` line");
      const ask = says["The ask"].replaceAll(/\s*\n\s*/g, " ");
      const body = [`${mark}${label}: ${ask}`, says.context, says.Example].filter(Boolean).join("\n\n");
      return [{ ...shared, kind: "comment", path, from: Number(from), to: Number(to ?? from), body }];
    };
    try {
      return read();
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      wrong.push(`${number}: ${error.message}`);
      return [];
    }
  });
  if (wrong.length) throw new Refused(`findings that can't be read, so nothing would post:\n${wrong.join("\n")}`);
  return entries;
}

/** A link as Markdown may wrap it. */
const bare = (url: string) => url.trim().replace(/^<(.*)>$/, "$1");

/** What a finding says under each of its keys, the small ones a line each; its context is what follows the ask. */
function partsOf(lines: string[], code: boolean[]): Partial<Record<Key, string>> {
  const parts: Partial<Record<Key, string[]>> = {};
  let key: Key | undefined;
  lines.forEach((line, i) => {
    const [, named, rest = ""] = (!code[i] && KEYS.exec(line)) || [];
    if (named && !(named === "Example" && rest)) {
      parts[named as Key] = [rest];
      key = /^[A-Z]/.test(named) ? (named as Key) : undefined;
      return;
    }
    const isBlank = !line.trim();
    if (key === "The ask" && (isBlank || code[i])) key = "context";
    // An example is one code block, and what comes after it is nobody's.
    else if (key === "Example" && !code[i] && !isBlank) key = undefined;
    else if (key === "Thread" && isBlank) key = undefined;
    if (key) parts[key] = [...(parts[key] ?? []), line];
  });
  return Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, text.join("\n").trim()]));
}
