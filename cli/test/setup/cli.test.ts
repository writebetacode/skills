import assert from "node:assert/strict";
import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { vaultWorld } from "../vault/vault.ts";
import { type Running, snapshot } from "../world.ts";

/** What `wbc setup cli` says in a tool, the home folder as `~`. */
function told(running: Running[], ready: (w: ReturnType<typeof vaultWorld>) => void = () => {}) {
  const w = vaultWorld(undefined, running);
  ready(w);
  const { status, stdout, stderr } = w.wbc(["setup", "cli"]);
  const home = (text: string) => text.replaceAll(realpathSync(w.home), "~").replaceAll(w.home, "~").trimEnd();
  return status ? `${status}: ${home(stderr)}` : home(stdout).split("\n");
}

test("setup is told the files of the tool it runs in, and what another's instructions have already", () => {
  assert.deepEqual(told(["claude"]), [
    "cli: claude",
    "instructions: ~/.claude/CLAUDE.md",
    "settings: ~/.claude/settings.json",
    "entry: none",
  ]);
  const more = "## Vault\n- Knowledge: ~/my vault\n\n## Mine\n\n- Mine alone\n\n## Tools\n- Logs\n";
  assert.deepEqual(
    told(["agy"], (w) => {
      writeFileSync(join(w.home, ".claude/CLAUDE.md"), more);
      w.note("topics/Antigravity CLI.md", "topic", "cli: agy\n");
    }),
    [
      "cli: agy",
      "instructions: ~/.gemini/config/AGENTS.md",
      "settings: ~/.gemini/antigravity-cli/settings.json",
      "entry: ~/my vault/topics/Antigravity CLI.md",
      "other: claude ~/.claude/CLAUDE.md has ## Vault, ## Tools",
      "",
      "They settled these there, so never ask them:",
      "- where their notes are kept, or whether they use Obsidian",
      "- which other tools they use",
      "",
      "To add to ~/.gemini/config/AGENTS.md, word for word:",
      "",
      "## Vault",
      "- Knowledge: ~/my vault",
      "",
      "## Tools",
      "- Logs",
    ],
  );
});

test("only the lines the tool's own instructions lack are to add, and never a second vault", () => {
  const said = told(["claude"], (w) => {
    w.write(
      ".claude/CLAUDE.md",
      "## Vault\n- Knowledge: ~/my vault\n- Look there first\n\n## Daily\n- GitHub\n",
      w.home,
    );
    const other = "## Vault\n- Knowledge: ~/another\n- Look there first\n\n## Daily\n\n- GitHub\n- Slack: #shop\n";
    w.write(".gemini/config/AGENTS.md", other, w.home);
  });
  assert.deepEqual(said.slice(-7), [
    "They settled these there, so never ask them:",
    "- what daily reads",
    "",
    "To add to ~/.claude/CLAUDE.md, word for word:",
    "",
    "## Daily",
    "- Slack: #shop",
  ]);
});

test("only a section's own lines are to add: not what's under the next heading of any size, nor an example in a code block", () => {
  const said = told(["agy"], (w) => {
    const code = "# Mine\n\n```md\n## Vault\n- Knowledge: ~/example\n```\n\n";
    const rest = "## Daily\n- GitHub\n\n```sh\n# a comment\n```\n\n# House rules\n\n- Never use tabs\n";
    w.write(".claude/CLAUDE.md", `${code}${rest}`, w.home);
  });
  assert.ok(said.includes("other: claude ~/.claude/CLAUDE.md has ## Daily"), `${said}`);
  assert.deepEqual(said.slice(-5), ["## Daily", "- GitHub", "```sh", "# a comment", "```"]);
});

test("an instructions file that's a link says whose it is, from either side, with nothing to add", () => {
  const link = (w: ReturnType<typeof vaultWorld>) => {
    const file = join(w.home, ".gemini/config/AGENTS.md");
    mkdirSync(dirname(file), { recursive: true });
    symlinkSync(join(w.home, ".claude/CLAUDE.md"), file);
  };
  const shared = "~/.gemini/config/AGENTS.md -> ~/.claude/CLAUDE.md";
  assert.ok(told(["agy"], link).includes(`instructions: ${shared}`));
  assert.equal(told(["claude"], link).at(-1), `other: agy ${shared} has ## Vault`);
});

test("a vault that can't be reached doesn't stop it, since setup says so itself", () => {
  const said = told(["claude"], (w) =>
    writeFileSync(join(w.home, ".claude/CLAUDE.md"), "## Vault\n- Knowledge: ~/unplugged\n"),
  );
  assert.equal(said[3], "entry: none");
});

test("in a tool the plugin doesn't know, setup says so, names those it does, and changes nothing", () => {
  const why =
    "setup works in Claude Code and Antigravity CLI, and this is neither that wbc can tell, so nothing was changed";
  assert.equal(told([]), `1: ${why}`);
  const w = vaultWorld(undefined, []);
  const before = snapshot(w.home);
  for (const args of [
    ["settings", "--vault", w.root, "--merges"],
    ["status-line", "--write"],
  ]) {
    const { status, stderr } = w.wbc(["setup", ...args]);
    assert.deepEqual([status, stderr], [1, `${why}\n`], args.join(" "));
  }
  assert.deepEqual(snapshot(w.home), before);
});
