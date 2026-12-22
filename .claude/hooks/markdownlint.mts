#!/usr/bin/env node
// PostToolUse hook: fixes the Markdown Claude just changed in this repo, as `bin/wbc lint` does. After an edit, the file
// edited; after a shell command, the changed and new .md files touched since this hook last ran, like a CHANGELOG.md a
// command wrote. What it can't fix goes back to Claude (exit 2).
import { createHash } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lintFiles } from "../../cli/src/repo/lint.ts";
import { git } from "../../cli/src/shell.ts";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const changedAt = (file: string) => statSync(file, { throwIfNoEntry: false })?.mtimeMs;

function changedSince(): string[] {
  const stamp = join(tmpdir(), `markdownlint-${createHash("sha1").update(root).digest("hex").slice(0, 12)}.stamp`);
  const last = changedAt(stamp) ?? 0;
  const { out } = git(["ls-files", "-z", "-m", "-o", "--exclude-standard", "--", "*.md"], root);
  const files = [...new Set(out.split("\0").filter(Boolean))].map((path) => join(root, path));
  const since = files.filter((file) => (changedAt(file) ?? 0) > last);
  writeFileSync(stamp, "");
  return since;
}

const { tool_name: tool, tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
const edited = `${input?.file_path ?? ""}`;
const isOurs = edited.startsWith(`${root}/`) && edited.endsWith(".md") && changedAt(edited) !== undefined;
const files = tool === "Bash" ? changedSince() : isOurs ? [edited] : [];
const left = files.length ? lintFiles(root, files) : [];
if (left.length) {
  console.error(left.join("\n"));
  process.exitCode = 2;
}
