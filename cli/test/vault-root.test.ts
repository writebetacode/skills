import assert from "node:assert/strict";
import { realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { obsidian } from "../src/vault/obsidian.ts";
import { vaultWorld } from "./vault.ts";
import { world } from "./world.ts";

const named = (line: string) => {
  const w = world();
  writeFileSync(join(w.home, ".claude/CLAUDE.md"), line);
  const { status, stdout, stderr } = w.wbc(["vault", "root"]);
  return { ...w, status, out: stdout.trimEnd(), err: stderr.trimEnd() };
};

test("the vault is the folder its line names, up to a trailing (…), from the home folder", () => {
  for (const line of ["~/my vault", "my vault", "~/my vault (Obsidian)", "~/my vault (plain Markdown)  "]) {
    const w = named(`# Mine\n\n## Vault\n- Knowledge: ${line}\n`);
    assert.equal(w.out, realpathSync(w.vault), line);
  }
});

test("no vault set sends you to setup, and one that can't be reached says which, so neither passes for the other", () => {
  for (const text of ["", "## Vault\n", "## Other\n- Knowledge: ~/my vault\n"])
    assert.deepEqual([named(text).status, named(text).err], [1, "no knowledge vault set: /wbc:setup makes one"], text);
  const gone = named("## Vault\n- Knowledge: ~/unplugged (Obsidian)\n");
  assert.equal(gone.status, 1);
  assert.equal(
    gone.err,
    `the knowledge vault ${gone.home}/unplugged, named in ${gone.home}/.claude/CLAUDE.md, isn't a folder that can be reached`,
  );
});

test("every vault command refuses with no vault set, making nothing", () => {
  const w = world({ vault: false });
  for (const args of [
    ["find"],
    ["check"],
    ["new", "topic", "x"],
    ["days"],
    ["path", "x"],
    ["records", "--write", "plan"],
  ]) {
    const { status, stderr } = w.wbc(["vault", ...args]);
    assert.deepEqual([status, stderr], [1, "no knowledge vault set: /wbc:setup makes one\n"], args.join(" "));
  }
});

test("--cli says yes only when the vault's line turns the tool on and it's installed", () => {
  assert.equal(vaultWorld("work").vault(["root", "--cli"]), "");
  const off = vaultWorld().vault(["root", "--cli"]);
  assert.equal(off, "1: Obsidian's command-line tool isn't installed, or your vault's line doesn't say it's on");
});

test("--app says whether Obsidian answers for a folder and has Bases on, vault or not", () => {
  const w = vaultWorld("work");
  assert.equal(w.vault(["root", "--app", w.root]), "tool: yes\nbases: on");
  assert.equal(w.vault(["root", "--app", join(w.root, "gone")]), "tool: no\nbases: unknown");
  writeFileSync(join(w.home, "obsidian"), "fail");
  assert.equal(w.vault(["root", "--app", w.root]), "tool: no\nbases: unknown");
  w.put(".obsidian/core-plugins.json", '{ "bases": false }');
  assert.equal(w.vault(["root", "--app", w.root]), "tool: no\nbases: off");
  w.put(".obsidian/core-plugins.json", '[ "bases" ]');
  assert.equal(w.vault(["root", "--app", w.root]), "tool: no\nbases: on");
});

test("a tool that hangs and ignores a plain stop is ended, and counts as failing", () => {
  const w = vaultWorld("hang");
  w.vault(["root"]);
  const from = Date.now();
  assert.equal(obsidian(w.root, ["vault"], 0.3), undefined);
  assert.ok(Date.now() - from < 5000);
});
