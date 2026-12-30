import assert from "node:assert/strict";
import { realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { obsidian } from "../../src/vault/obsidian.ts";
import { world } from "../world.ts";
import { vaultWorld } from "./vault.ts";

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

test("what you wrote under Your rules in the guide is printed after the vault, and nothing else in it is", () => {
  const w = vaultWorld();
  const root = realpathSync(w.root);
  const said = (guide: string) => {
    w.put("Vault guide.md", guide);
    return w.vault(["root"]).split("\n");
  };
  const rules = "Hubs in French.\n\n### Names\n\nPeople by first name.";
  const [path, , intro, , ...rest] = said(`Guide.\n\n## Tags\n\nFew.\n\n## Your rules\n\n${rules}\n\n`);
  assert.equal(path, root);
  assert.match(intro ?? "", /user's own.*over/);
  assert.equal(rest.join("\n"), rules);
  assert.deepEqual(said("Guide.\n\n## Your rules\n"), [root]);
  w.sh(`rm "${w.root}/Vault guide.md"`);
  assert.equal(w.vault(["root"]), root);
});

test("a guide from before Your rules is said to be one, with what brings it up to date", () => {
  const w = vaultWorld();
  w.put("Vault guide.md", "Guide.\n\n## Tags\n\nNo tags at all.\n");
  const said = w.vault(["root"]);
  assert.match(said, /older one.*\/wbc:setup/);
  assert.doesNotMatch(said, /No tags/);
});

test("no vault set sends you to setup, and one that can't be reached says which, so neither passes for the other", () => {
  const example = "```md\n## Vault\n- Knowledge: ~/my vault\n```\n";
  const later = "## Vault\n\n# Mine\n- Knowledge: ~/my vault\n";
  for (const text of ["", "## Vault\n", "## Other\n- Knowledge: ~/my vault\n", example, later])
    assert.deepEqual([named(text).status, named(text).err], [1, "no knowledge vault set: /wbc:setup makes one"], text);
  const gone = named("## Vault\n- Knowledge: ~/unplugged (Obsidian)\n");
  assert.equal(gone.status, 1);
  assert.equal(
    gone.err,
    `the knowledge vault ${gone.home}/unplugged, named in ${gone.home}/.claude/CLAUDE.md, isn't a folder that can be reached`,
  );
});

test("a vault that's off limits counts as out of reach, and stops nothing that doesn't need it", () => {
  const w = world();
  w.sh(`chmod 000 "${w.vault}"`);
  const { status, stderr } = w.wbc(["vault", "find"]);
  assert.deepEqual([status, /isn't a folder that can be reached/.test(stderr)], [1, true], stderr);
  assert.equal(w.wbc(["repo", "name"]).stdout, "origin\n");
  w.sh(
    `chmod 755 "${w.vault}"; mkdir "${w.home}/shut" && mv "${w.vault}" "${w.home}/shut/vault" && chmod 000 "${w.home}/shut"`,
  );
  writeFileSync(join(w.home, ".claude/CLAUDE.md"), "## Vault\n- Knowledge: ~/shut/vault\n");
  assert.match(w.wbc(["vault", "find"]).stderr, /^the knowledge vault .* isn't a folder that can be reached/);
  assert.equal(w.wbc(["repo", "name"]).stdout, "origin\n");
  w.sh(`chmod 755 "${w.home}/shut"`);
});

test("a vault opened through a link is the same vault, to Obsidian and to a repo's hub", () => {
  const w = vaultWorld("work");
  w.sh(`ln -s "${w.root}" "${w.home}/linked"`);
  w.git(["remote", "set-url", "origin", "git@github.com:acme/shop.git"]);
  // Obsidian says the path the vault was opened by.
  w.sh(`sed -i.bak 's|  vault) pwd ;;|  vault) echo "$HOME/linked" ;;|' "${w.top}/tools/obsidian"`);
  assert.equal(w.vault(["root", "--app", join(w.home, "linked")]), "tool: yes\nbases: on");
  assert.equal(w.vault(["repo", w.repo, join(w.home, "linked/repos")]), "repos/shop.md");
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
