import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { utimesSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { world } from "../world.ts";

const hook = join(import.meta.dirname, "../../../.claude/hooks/markdownlint.mts");

/** A repo, and what the hook says of a tool call in it. The stand-in linter takes out FIXABLE and reports BAD. */
function hooked() {
  const w = world();
  const after = (tool_name: string, tool_input: object = {}) => {
    const { status, stdout, stderr } = spawnSync(hook, {
      cwd: w.home,
      env: { ...w.env, CLAUDE_PROJECT_DIR: w.repo, TMPDIR: w.top },
      input: JSON.stringify({ tool_name, tool_input }),
      encoding: "utf8",
    });
    assert.equal(stdout, "");
    return status ? `${status}: ${stderr.trimEnd()}` : stderr;
  };
  const edited = (path: string) => after("Edit", { file_path: join(w.repo, path) });
  return { ...w, after, edited, text: (path: string) => w.read(join(w.repo, path)) };
}

test("a Markdown file just edited is fixed, and what's left goes back to Claude", () => {
  const { edited, write, text } = hooked();
  write("notes.md", "One FIXABLE\n");
  assert.equal(edited("notes.md"), "");
  assert.equal(text("notes.md"), "One\n");
  write("notes.md", "One\nBAD\n");
  assert.match(edited("notes.md"), /^2: \S.*\/notes\.md:2 BAD$/);
});

test("another kind of file, one outside the repo, or one that's gone is left alone", () => {
  const { edited, after, write, home, read } = hooked();
  write("shop.py", "BAD FIXABLE\n");
  write("mine.md", "BAD FIXABLE\n", home);
  assert.equal(edited("shop.py"), "");
  assert.equal(edited("gone.md"), "");
  assert.equal(after("Write", { file_path: join(home, "mine.md") }), "");
  assert.equal(after("Edit"), "");
  assert.equal(read(join(home, "mine.md")), "BAD FIXABLE\n");
});

test("after a shell command, only Markdown changed since the hook last ran is linted", () => {
  const { after, write, repo, text, commit } = hooked();
  write("kept.md", "BAD\n");
  commit("docs: Keep it");
  write("a new one.md", "BAD\n");
  assert.match(after("Bash"), /^2: \S.*\/a new one\.md:1 BAD$/);
  assert.equal(after("Bash"), "");
  write("later.md", "Two FIXABLE\n");
  const soon = new Date(Date.now() + 5000);
  utimesSync(join(repo, "later.md"), soon, soon);
  assert.equal(after("Bash"), "");
  assert.equal(text("later.md"), "Two\n");
});
