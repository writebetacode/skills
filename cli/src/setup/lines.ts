import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { attemptAt, writeInPlace } from "../shell.ts";
import { inCode } from "../vault/edit.ts";
import { linesIn } from "../vault/text.ts";

/**
 * What a new file starts with: a CLAUDE.local.md beside an AGENTS.md and no CLAUDE.md imports it, or Claude Code would
 * stop reading AGENTS.md.
 */
function opening(file: string): string {
  const beside = (name: string) => existsSync(join(dirname(file), name));
  const imports = basename(file) === "CLAUDE.local.md" && beside("AGENTS.md") && !beside("CLAUDE.md");
  return imports ? "@AGENTS.md\n" : "";
}

/**
 * Adds each line that a file's `## <heading>` lacks, word for word, at that section's end; a heading it lacks goes at its
 * end. What's there is never reworded, moved or removed. Says each line it added; without `write`, only what it would
 * add, making nothing.
 */
export function addLines(cwd: string, given: string, heading: string, lines: string[], write: boolean): string {
  const wanted = [...new Set(lines.filter((line) => line.trim()))];
  if (!wanted.length) return "nothing to add: no lines were given";
  const file = resolve(cwd, given);
  let text = "";
  attemptAt(file, () => {
    text = existsSync(file) ? readFileSync(file, "utf8") : opening(file);
  });
  const { lines: now, brk } = linesIn(text);
  const code = inCode(now, now.length);
  const at = now.findIndex((line, i) => !code[i] && line === `## ${heading}`);
  const next = now.findIndex((line, i) => i > at && !code[i] && /^##? /.test(line));
  const end = next < 0 ? now.length : next;
  const have = new Set(at < 0 ? [] : now.slice(at + 1, end));
  const added = wanted.filter((line) => !have.has(line));
  if (!added.length) return `nothing to add: ${given} has it all under ## ${heading}`;
  if (!write) return `to add to ${given} under ## ${heading}, which --write does:\n${added.join("\n")}`;

  const gap = (needed: boolean) => (needed ? [""] : []);
  if (at < 0) now.push(...gap(Boolean(now.at(-1)?.trim())), `## ${heading}`, "", ...added);
  else {
    let last = end - 1;
    while (last > at && !now[last]?.trim()) last--;
    now.splice(last + 1, 0, ...gap(last === at), ...added, ...gap(last === end - 1 && end < now.length));
  }
  writeInPlace(file, now.map((line) => line + brk).join(""));
  return added.join("\n");
}
