import assert from "node:assert/strict";
import { chmodSync, existsSync, lstatSync, mkdirSync, statSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { addLines } from "../../src/setup/lines.ts";
import { Refused } from "../../src/shell.ts";
import { world } from "../world.ts";

/** A repo with a file of yours in it, if any, and what `wbc setup lines` makes of it. */
function filed(text?: string, name = "CLAUDE.local.md") {
  const w = world();
  if (text !== undefined) w.write(name, text);
  const add = (heading: string, ...lines: string[]) => addLines(w.repo, name, heading, lines, true);
  return { ...w, add, now: () => w.read(join(w.repo, name)) };
}

test("each line a section lacks goes at its end, in order, with what's there left as it is", () => {
  const { add, now } = filed(
    "# Mine\n\n## Related repos\n\n- acme/web (../web): imports it\n\n## Debug tools\n\n- Logs: x\n",
  );
  assert.equal(
    add("Related repos", "- acme/api (../api): calls it", "- acme/web (../web): imports it", "", "- acme/docs: b"),
    "- acme/api (../api): calls it\n- acme/docs: b",
  );
  assert.equal(
    now(),
    "# Mine\n\n## Related repos\n\n- acme/web (../web): imports it\n- acme/api (../api): calls it\n- acme/docs: b\n\n" +
      "## Debug tools\n\n- Logs: x\n",
  );
});

test("a line there under another heading, or worded another way, isn't that line", () => {
  const { add, now } = filed("## Daily\n- GitHub\n\n## Tools\n- GitHub: `gh`\n");
  assert.equal(add("Tools", "- GitHub"), "- GitHub");
  assert.equal(now(), "## Daily\n- GitHub\n\n## Tools\n- GitHub: `gh`\n- GitHub\n");
});

test("until it's told to write, it only shows what it would add, and makes no file", () => {
  const { sh, bin, repo, now } = filed("## Vault\n- Knowledge: ~/vault\n");
  const lines = (rest: string) =>
    sh(`printf '%s\\n' '- Knowledge: ~/vault' '- Plans: x' | '${bin}' setup lines ${rest}`).stdout;
  assert.equal(
    lines("CLAUDE.local.md Vault"),
    "to add to CLAUDE.local.md under ## Vault, which --write does:\n- Plans: x\n",
  );
  assert.equal(now(), "## Vault\n- Knowledge: ~/vault\n");
  assert.match(lines("new.md Vault"), /^to add to new\.md under ## Vault, which --write does:\n/);
  assert.equal(existsSync(join(repo, "new.md")), false);
  assert.equal(lines("CLAUDE.local.md Vault --write"), "- Plans: x\n");
  assert.equal(now(), "## Vault\n- Knowledge: ~/vault\n- Plans: x\n");
});

test("nothing new leaves the file untouched, and makes none", () => {
  const { add, repo, now } = filed("## Daily\n- GitHub");
  assert.equal(add("Daily", "- GitHub", "- GitHub"), "nothing to add: CLAUDE.local.md has it all under ## Daily");
  assert.equal(now(), "## Daily\n- GitHub");
  assert.equal(addLines(repo, "none.md", "Daily", [" "], true), "nothing to add: no lines were given");
  assert.equal(existsSync(join(repo, "none.md")), false);
});

test("a heading that isn't there goes at the end, and an empty section is filled", () => {
  const missing = filed("Mine, with no last line break");
  missing.add("Daily", "- GitHub", "- Jira");
  assert.equal(missing.now(), "Mine, with no last line break\n\n## Daily\n\n- GitHub\n- Jira\n");
  const empty = filed("## Daily\n## Vault\n- Knowledge: ~/vault\n");
  empty.add("Daily", "- GitHub");
  assert.equal(empty.now(), "## Daily\n\n- GitHub\n\n## Vault\n- Knowledge: ~/vault\n");
});

test("a file with Windows line endings gets only what it lacks, under the heading it has, and keeps them", () => {
  const { add, now } = filed("## Daily\r\n\r\n- GitHub\r\n\r\n## Vault\r\n\r\n- Mine\r\n");
  assert.equal(add("Daily", "- GitHub", "- Jira"), "- Jira");
  assert.equal(now(), "## Daily\r\n\r\n- GitHub\r\n- Jira\r\n\r\n## Vault\r\n\r\n- Mine\r\n");
  assert.equal(add("Tools", "- gh"), "- gh");
  assert.match(now(), /- Mine\r\n\r\n## Tools\r\n\r\n- gh\r\n$/);
});

test("a comment in a code block doesn't end the section", () => {
  const { add, now } = filed("## Debug tools\n\n```sh\n# the logs\nlogs tail\n```\n\n## Daily\n- GitHub\n");
  add("Debug tools", "- Traces: y");
  assert.equal(now(), "## Debug tools\n\n```sh\n# the logs\nlogs tail\n```\n- Traces: y\n\n## Daily\n- GitHub\n");
});

test("a code block that's never closed, or holds the other kind's marks, doesn't take in the next section", () => {
  for (const block of ["```sh\nlogs tail", "```md\n~~~\n```"]) {
    const { add, now } = filed(`## Debug tools\n\n${block}\n\n## Daily\n- GitHub\n`);
    add("Debug tools", "- Traces: y");
    assert.equal(now(), `## Debug tools\n\n${block}\n- Traces: y\n\n## Daily\n- GitHub\n`);
  }
});

test("a heading shown in a code block isn't the section, wherever the block sits", () => {
  const shown = "## My notes\n\n```md\n## Daily\n```\n";
  const { add, now } = filed(shown);
  add("Daily", "- GitHub");
  assert.equal(now(), `${shown}\n## Daily\n\n- GitHub\n`);
});

test("a new CLAUDE.local.md beside only an AGENTS.md imports it, or Claude Code would stop reading it", () => {
  const only = filed();
  only.write("AGENTS.md", "Rules.\n");
  only.add("Related repos", "- a");
  assert.equal(only.now(), "@AGENTS.md\n\n## Related repos\n\n- a\n");
  const both = filed();
  for (const name of ["AGENTS.md", "CLAUDE.md"]) both.write(name, "Rules.\n");
  both.add("Related repos", "- a");
  assert.equal(both.now(), "## Related repos\n\n- a\n");
  const other = filed(undefined, "NOTES.md");
  other.write("AGENTS.md", "Rules.\n");
  other.add("Related repos", "- a");
  assert.equal(other.now(), "## Related repos\n\n- a\n");
});

test("the file keeps its mode, and a link to it is written through", () => {
  const { add, repo, write } = filed();
  write("dotfiles/local.md", "## Daily\n- GitHub\n");
  const real = join(repo, "dotfiles/local.md");
  chmodSync(real, 0o600);
  symlinkSync(real, join(repo, "CLAUDE.local.md"));
  add("Daily", "- Jira");
  assert.equal(lstatSync(join(repo, "CLAUDE.local.md")).isSymbolicLink(), true);
  assert.equal(statSync(real).mode & 0o777, 0o600);
});

test("the lines come from stdin, and a file that can't be written is refused, with why", () => {
  const { sh, bin, repo, now } = filed();
  const { stdout, stderr } = sh(`'${bin}' setup lines CLAUDE.local.md 'Vault' --write <<'EOF'
- never touch a note's \`## My notes\`, or $HOME
EOF`);
  assert.equal(stdout, "- never touch a note's `## My notes`, or $HOME\n", stderr);
  assert.equal(now(), "## Vault\n\n- never touch a note's `## My notes`, or $HOME\n");
  mkdirSync(join(repo, "folder"));
  assert.throws(() => addLines(repo, "gone/x.md", "Daily", ["- a"], true), {
    message: /^couldn't write \S.*gone\/x\.md: ENOENT: no such file or directory$/,
  });
  assert.throws(() => addLines(repo, "folder", "Daily", ["- a"], true), Refused);
});
