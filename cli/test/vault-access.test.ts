import assert from "node:assert/strict";
import { cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { vaultWorld } from "./vault.ts";

/** The settings `setup` would write, from those there now, with the plugin installed at a version. */
function access(settings: string) {
  const w = vaultWorld();
  const plugin = join(w.home, ".claude/plugins/cache/market/wbc");
  mkdirSync(join(plugin, "1.2.3/skills/setup"), { recursive: true });
  const script = "skills/setup/vault-access.sh";
  cpSync(join(import.meta.dirname, "../..", script), join(plugin, "1.2.3", script));
  if (settings) w.write(".claude/settings.json", settings, w.home);
  const { status, stdout, stderr } = w.sh(`sh "${plugin}/1.2.3/${script}" "${w.root}"`);
  assert.equal(status, 0, stderr);
  return { ...w, bin: `${plugin}/*/bin`, permissions: JSON.parse(stdout).permissions, all: JSON.parse(stdout) };
}

test("the vault's folder, edits in it and its commands are allowed, and no other wbc command", () => {
  const w = access("");
  assert.deepEqual(w.permissions, {
    additionalDirectories: [w.root],
    allow: [`Edit(/${w.root}/**)`, `Bash(${w.bin}/wbc vault *)`],
  });
});

test("the rules older versions wrote go, the user's own staying as they are", () => {
  const { bin } = access("");
  const old = ["vault-note.sh", "vault-plan-specs.sh", "record-dir.sh", "repo-name.sh"].flatMap((script) => [
    `Bash(${bin}/${script})`,
    `Bash(${bin}/${script} *)`,
  ]);
  const own = ["Bash(ls *)", "Bash(/other/bin/vault-note.sh *)", `Bash(${bin}/vault-layout-of-mine *)`, "Read"];
  const settings = (home: string) =>
    JSON.stringify({
      model: "opus",
      permissions: { deny: ["Read(~/.ssh/**)"], allow: [own[0], ...old, ...own.slice(1)] },
    }).replaceAll(bin, `${home}/.claude/plugins/cache/market/wbc/*/bin`);
  // The world's home is made with it, so the rules name a placeholder until it's known.
  const w = vaultWorld();
  const plugin = join(w.home, ".claude/plugins/cache/market/wbc/9.9.9");
  cpSync(join(import.meta.dirname, "../../skills/setup"), join(plugin, "skills/setup"), { recursive: true });
  w.write(".claude/settings.json", settings(w.home), w.home);
  const run = () => JSON.parse(w.sh(`sh "${plugin}/skills/setup/vault-access.sh" "${w.root}"`).stdout);
  const mine = `${w.home}/.claude/plugins/cache/market/wbc/*/bin`;
  const after = run();
  assert.deepEqual(after, {
    model: "opus",
    permissions: {
      deny: ["Read(~/.ssh/**)"],
      allow: [...own.map((rule) => rule.replaceAll(bin, mine)), `Edit(/${w.root}/**)`, `Bash(${mine}/wbc vault *)`],
      additionalDirectories: [w.root],
    },
  });
  w.write(".claude/settings.json", JSON.stringify(after), w.home);
  assert.deepEqual(run(), after);
});
