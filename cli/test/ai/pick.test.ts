import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runningIn } from "../../src/ai/pick.ts";
import { type Running, world } from "../world.ts";

const FILES = { claude: ".claude/CLAUDE.md", agy: ".gemini/config/AGENTS.md" };
const SECTIONS = "## Vault\n- Knowledge: ~/my vault\n\n## Daily\n- Slack: the `slack` command\n";

test("the vault and daily's sources are found in either tool, whichever one they were set up in", () => {
  const runs: Running[][] = [["claude"], ["agy"], ["claude", "agy"], []];
  for (const running of runs)
    for (const file of Object.values(FILES)) {
      const w = world({ vault: false, running });
      w.write(file, SECTIONS, w.home);
      const said = `${running.join(" and ") || "neither"} running, set up in ${file}`;
      assert.equal(w.wbc(["vault", "root"]).stdout, `${realpathSync(w.vault)}\n`, said);
      assert.match(w.wbc(["day", "inbox"]).stdout, /# Read these yourself\n\n- Slack: the `slack` command\n/, said);
    }
});

test("set up in both, the one that's running goes by its own", () => {
  for (const running of ["claude", "agy"] as const) {
    const w = world({ vault: false, running: [running] });
    for (const [tool, file] of Object.entries(FILES)) {
      w.write(`${tool} vault/Vault guide.md`, "Guide.\n", w.home);
      w.write(file, `## Vault\n- Knowledge: ~/${tool} vault\n`, w.home);
    }
    assert.equal(w.wbc(["vault", "root"]).stdout, `${realpathSync(join(w.home, `${running} vault`))}\n`);
  }
});

test("a vault that can't be reached is said to be named in the file that names it", () => {
  const w = world({ vault: false });
  w.write(FILES.agy, "## Vault\n- Knowledge: ~/unplugged\n", w.home);
  assert.match(w.wbc(["vault", "root"]).stderr, /unplugged, named in .*\/\.gemini\/config\/AGENTS\.md, isn't a folder/);
});

test("which tool it runs in goes by its variable, and with both set by whose copy of the plugin was called", () => {
  const installed = { claude: ".claude/plugins/cache/a/wbc/1.0.0", agy: ".gemini/config/plugins/wbc" };
  const told = (running: Running[], plugin: string) => {
    const w = world({ running });
    w.wbc(["--version"]);
    return runningIn({ wbc: join(w.home, plugin, "bin/wbc") })?.command;
  };
  for (const tool of ["claude", "agy"] as const) {
    assert.equal(told([tool], "a checkout"), tool);
    assert.equal(told(["claude", "agy"], installed[tool]), tool);
  }
  assert.equal(told(["claude", "agy"], "a checkout"), undefined);
  assert.equal(told([], installed.claude), undefined);
});
