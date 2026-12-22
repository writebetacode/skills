import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { attemptAt, writeInPlace } from "../shell.ts";

/**
 * What a new file starts with: a CLAUDE.local.md beside an AGENTS.md and no CLAUDE.md imports it, or Claude Code would
 * stop reading AGENTS.md.
 */
function opening(file: string): string {
  const beside = (name: string) => existsSync(join(dirname(file), name));
  const imports = basename(file) === "CLAUDE.local.md" && beside("AGENTS.md") && !beside("CLAUDE.md");
  return imports ? "@AGENTS.md\n" : "";
}

/** Where a section ends: at the next heading as big as its own, or bigger, that isn't in a code block. */
function endOf(lines: string[], heading: number): number {
  let inCode = false;
  for (let i = heading + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^\s*(?:```|~~~)/.test(line)) inCode = !inCode;
    else if (!inCode && /^##? /.test(line)) return i;
  }
  return lines.length;
}

/**
 * Adds each line that a file's `## <heading>` lacks, word for word, at that section's end; a heading it lacks goes at its
 * end. What's there is never reworded, moved or removed. Says each line it added.
 */
export function addLines(cwd: string, given: string, heading: string, lines: string[]): string {
  const wanted = [...new Set(lines.filter((line) => line.trim()))];
  if (!wanted.length) return "nothing to add: no lines were given";
  const file = resolve(cwd, given);
  let text = "";
  attemptAt(file, () => {
    text = existsSync(file) ? readFileSync(file, "utf8") : opening(file);
  });
  const now = text.replace(/\n$/, "").split("\n");
  if (!text) now.pop();
  const at = now.indexOf(`## ${heading}`);
  const end = at < 0 ? now.length : endOf(now, at);
  const have = new Set(at < 0 ? [] : now.slice(at + 1, end));
  const added = wanted.filter((line) => !have.has(line));
  if (!added.length) return `nothing to add: ${given} has it all under ## ${heading}`;

  const gap = (needed: boolean) => (needed ? [""] : []);
  if (at < 0) now.push(...gap(Boolean(now.at(-1)?.trim())), `## ${heading}`, "", ...added);
  else {
    let last = end - 1;
    while (last > at && !now[last]?.trim()) last--;
    now.splice(last + 1, 0, ...gap(last === at), ...added, ...gap(last === end - 1 && end < now.length));
  }
  writeInPlace(file, `${now.join("\n")}\n`);
  return added.join("\n");
}
