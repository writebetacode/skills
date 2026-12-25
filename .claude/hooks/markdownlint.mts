#!/usr/bin/env node
// PostToolUse hook: fixes the Markdown Claude just changed in this repo, as `bin/wbc lint` does. After an edit, the file
// edited; after a shell command, the .md files touched since this hook last ran that aren't in the last commit as they
// are, or that were committed since, like a CHANGELOG.md a command wrote. What it can't fix goes back to Claude (exit 2),
// and so does one it fixed that was committed already.
import { createHash } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lintFiles } from "../../cli/src/repo/lint.ts";
import { git } from "../../cli/src/shell.ts";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const changedAt = (file: string) => statSync(file, { throwIfNoEntry: false })?.mtimeMs;

const listed = (...args: string[]): string[] => {
  const { out } = git([...args, "--", "*.md"], root);
  return [...new Set(out.split("\0").filter(Boolean))].map((path) => join(root, path));
};
/** Staged or not, what isn't as the last commit has it. */
const uncommitted = () => listed("diff", "--name-only", "--relative", "-z", "HEAD");

function changedSince(): string[] {
  const stamp = join(tmpdir(), `markdownlint-${createHash("sha1").update(root).digest("hex").slice(0, 12)}.stamp`);
  const last = changedAt(stamp) ?? 0;
  const files = [...uncommitted(), ...listed("ls-files", "-z", "-m", "-o", "--exclude-standard")];
  // With no last time to go by, every commit there is would count.
  const from = `--since=${new Date(last).toISOString()}`;
  if (last) files.push(...listed("log", from, "--format=", "--name-only", "--relative", "-z"));
  const since = [...new Set(files)].filter((file) => (changedAt(file) ?? 0) > last).sort();
  writeFileSync(stamp, "");
  return since;
}

const { tool_name: tool, tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
const edited = `${input?.file_path ?? ""}`;
const isOurs = edited.startsWith(`${root}/`) && edited.endsWith(".md") && changedAt(edited) !== undefined;
const files = tool === "Bash" ? changedSince() : isOurs ? [edited] : [];
const open = files.length ? uncommitted() : [];
const left = files.length ? lintFiles(root, files) : [];
if (tool === "Bash" && files.length)
  for (const file of uncommitted())
    if (files.includes(file) && !open.includes(file)) left.push(`${file}: committed, then fixed here: commit it again`);
if (left.length) {
  console.error(left.join("\n"));
  process.exitCode = 2;
}
