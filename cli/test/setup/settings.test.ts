import assert from "node:assert/strict";
import { existsSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { vaultWorld } from "../vault/vault.ts";
import { type Running, snapshot } from "../world.ts";

/** Where each tool keeps its settings and has the plugin, Claude Code's by version. */
const PLACES = {
  claude: { own: ".claude/settings.json", plugin: ".claude/plugins/cache/market/wbc", bin: "1.2.3/bin/wbc" },
  agy: { own: ".gemini/antigravity-cli/settings.json", plugin: ".gemini/config/plugins/wbc", bin: "bin/wbc" },
};

/** Your settings, if any, and what `wbc setup settings` makes of them in a tool, the plugin installed there. */
function setting(settings?: string | ((home: string) => object), tool: Running = "claude") {
  const w = vaultWorld(undefined, [tool]);
  const place = PLACES[tool];
  const plugin = join(w.home, place.plugin);
  const file = join(w.home, place.own);
  const text = typeof settings === "function" ? JSON.stringify(settings(w.home), null, 2) : settings;
  if (text !== undefined) w.write(place.own, text, w.home);
  const run = (args: string[], cwd = w.repo) => {
    const { status, stdout, stderr } = w.wbc(["setup", ...args], cwd, join(plugin, place.bin));
    return status ? `${status}: ${stderr.trimEnd().split("\n")[0]}` : stdout.trimEnd();
  };
  /** What it says, and the settings it would write, as text. */
  const settle = (args: string[] = [], cwd?: string) => {
    const said = run(["settings", ...args], cwd);
    const [, whole] = /^once they've agreed: cp (\S+\/settings\.json) /m.exec(said) ?? [];
    const next = whole ? w.read(whole) : "";
    return { said, next, all: next ? JSON.parse(next) : undefined };
  };
  return { ...w, bin: `${plugin}/*/bin`, file, run, settle };
}

const NOT_ALLOWED = "merges and releases aren't allowed yet";
/** The rules that let the skills merge and release, `wbc` at a place. */
const merging = (bin: string) =>
  ["pr merge", "pr merge *", "branch prune *", "release ship *", "release tag *", "release publish *"].map(
    (rule) => `Bash(${bin}/wbc ${rule})`,
  );

test("fork mode is turned off, so a skill can wait for its helpers, and the change is shown whole", () => {
  const { settle, file } = setting('{\n  "model": "opus"\n}\n');
  const { said, all } = settle();
  assert.deepEqual(all, { model: "opus", env: { CLAUDE_CODE_FORK_SUBAGENT: "0" } });
  assert.match(
    said,
    /^no status line is set\nmerges and releases aren't allowed yet\nonce they've agreed: cp \S+ '?\S.*settings\.json'?\n\n--- /,
  );
  assert.ok(said.includes(`--- ${file}\n`), said);
  assert.ok(said.includes('+  "env": {\n+    "CLAUDE_CODE_FORK_SUBAGENT": "0"\n+  }'), said);
});

test("no settings yet, or an empty file, starts from nothing", () => {
  for (const settings of [undefined, ""]) {
    const { said, next } = setting(settings).settle();
    assert.equal(next, '{\n  "env": {\n    "CLAUDE_CODE_FORK_SUBAGENT": "0"\n  }\n}\n');
    assert.match(said, /^\+ {2}"env": \{$/m);
  }
});

test("a value the user set stays, and with nothing to change it says so", () => {
  const { settle } = setting('{"env":{"CLAUDE_CODE_FORK_SUBAGENT":"1"},"statusLine":{"type":"command","command":"x"}}');
  const { said } = settle(["--status-line"]);
  assert.match(said, /^merges and releases aren't allowed yet\nnothing to change in \S.*settings\.json$/);
});

test("the file's own indent is kept, so the change shown is only the change", () => {
  const { settle } = setting('{\n\t"model": "opus",\n\t"env": {\n\t\t"A": "1"\n\t}\n}');
  const { next } = settle();
  assert.equal(
    next,
    '{\n\t"model": "opus",\n\t"env": {\n\t\t"A": "1",\n\t\t"CLAUDE_CODE_FORK_SUBAGENT": "0"\n\t}\n}\n',
  );
});

test("settings that aren't JSON are refused, and left as they are", () => {
  for (const broken of ["{ // mine\n}", "[]", "null"]) {
    const { settle, read, file } = setting(broken);
    assert.match(settle().said, /^1: \S.*settings\.json isn't a JSON object, so nothing can be added to it/);
    assert.equal(read(file), broken);
  }
});

test("the plugin's status line is added only when asked for and none is set, run from a copy of its own", () => {
  const { settle, run, home, read } = setting();
  const copy = join(home, ".claude/wbc-statusline.mts");
  const { said, all } = settle(["--status-line"]);
  assert.match(said, /^new file: .*wbc-statusline\.mts, the plugin's status line$/m);
  assert.deepEqual(all.statusLine, {
    type: "command",
    // The world's folder has a space in its name.
    command: `node '${copy}'`,
    padding: 0,
    refreshInterval: 60,
  });
  assert.equal(run(["status-line"]), `add ${copy}: --write adds it`);
  assert.ok(!existsSync(copy));
  assert.equal(run(["status-line", "--write"]), `made ${copy}`);
  assert.equal(read(copy), read(join(import.meta.dirname, "../../src/setup/statusline.mts")));
  assert.doesNotMatch(settle(["--status-line"]).said, /new file/);
});

test("a copy of the status line that's there is the user's, and stays", () => {
  const { run, write, home, read } = setting();
  write(".claude/wbc-statusline.mts", "mine\n", home);
  const copy = join(home, ".claude/wbc-statusline.mts");
  for (const args of [["status-line"], ["status-line", "--write"]])
    assert.equal(run(args), `${copy} is there already, and stays as it is`);
  assert.equal(read(copy), "mine\n");
});

test("the vault's folder, edits in it and its commands are allowed, and no other wbc command", () => {
  const { settle, bin, root } = setting();
  assert.deepEqual(settle(["--vault", root]).all.permissions, {
    additionalDirectories: [root],
    allow: [`Edit(/${root}/**)`, `Bash(${bin}/wbc vault *)`],
  });
});

test("merges and releases are allowed only when asked for, those commands alone, and what isn't allowed yet is said", () => {
  const { settle, bin } = setting();
  const unasked = settle();
  assert.ok(unasked.said.split("\n").includes(NOT_ALLOWED), unasked.said);
  assert.equal(unasked.all.permissions, undefined);
  const { said, all } = settle(["--merges"]);
  assert.ok(!said.includes(NOT_ALLOWED), said);
  assert.deepEqual(all.permissions, { allow: merging(bin) });
});

test("merges and releases already allowed aren't asked about, or allowed twice", () => {
  const { settle, bin, write, home } = setting();
  write(".claude/settings.json", settle(["--merges"]).next, home);
  assert.match(settle().said, /^no status line is set\nnothing to change in /);
  assert.match(settle(["--merges"]).said, /^no status line is set\nnothing to change in /);
  const [first = "", ...rest] = merging(bin);
  write(".claude/settings.json", JSON.stringify({ permissions: { allow: rest } }), home);
  assert.ok(settle().said.split("\n").includes(NOT_ALLOWED));
  assert.deepEqual(settle(["--merges"]).all.permissions.allow, [...rest, first]);
});

test("allowing merges and releases keeps the user's rules, the vault's among them, and their order", () => {
  const own = ["Bash(gh pr merge *)", "Bash(glab mr merge *)", "Bash(acli *)", "Bash(git push *)"];
  const { settle, bin, root } = setting(JSON.stringify({ permissions: { ask: ["Bash(git reset *)"], allow: own } }));
  assert.deepEqual(settle(["--vault", root, "--merges"]).all.permissions, {
    ask: ["Bash(git reset *)"],
    allow: [...own, `Edit(/${root}/**)`, `Bash(${bin}/wbc vault *)`, ...merging(bin)],
    additionalDirectories: [root],
  });
});

test("the rules older versions wrote go, and the user's own stay as they are", () => {
  const own = (bin: string) => ["Bash(ls *)", "Bash(/other/bin/vault-note.sh *)", `Bash(${bin}/vault-mine *)`, "Read"];
  const at = (home: string) => `${home}/.claude/plugins/cache/market/wbc/*/bin`;
  const { settle, root, bin, home, write } = setting((home) => {
    const old = ["vault-note.sh", "vault-plan-specs.sh", "record-dir.sh", "repo-name.sh"].flatMap((script) => [
      `Bash(${at(home)}/${script})`,
      `Bash(${at(home)}/${script} *)`,
    ]);
    const [first = "", ...rest] = own(at(home));
    return { model: "opus", permissions: { deny: ["Read(~/.ssh/**)"], allow: [first, ...old, ...rest] } };
  });
  const { next, all } = settle(["--vault", root]);
  assert.deepEqual(all, {
    model: "opus",
    permissions: {
      deny: ["Read(~/.ssh/**)"],
      allow: [...own(at(home)), `Edit(/${root}/**)`, `Bash(${bin}/wbc vault *)`],
      additionalDirectories: [root],
    },
    env: { CLAUDE_CODE_FORK_SUBAGENT: "0" },
  });
  write(".claude/settings.json", next, home);
  assert.match(settle(["--vault", root]).said, /nothing to change in /);
});

test("a vault not made yet gets the path it will have, however it's named", () => {
  const { settle, home, top, repo, root } = setting();
  const folders = (given: string, cwd?: string) =>
    settle(["--vault", given], cwd).all.permissions.additionalDirectories[0];
  symlinkSync(join(home, "my vault"), join(top, "linked"));
  assert.equal(folders("~/my vault/"), root);
  assert.equal(folders(join(top, "linked/new/deep")), `${root}/new/deep`);
  assert.equal(folders("../notes", repo), join(repo, "../notes"));
});

test("a plugin that isn't an installed one is allowed by the path it's called by", () => {
  const w = vaultWorld();
  const { stdout } = w.wbc(["setup", "settings", "--vault", w.root, "--merges"]);
  for (const rule of [`Bash(${w.top}/bin/wbc vault *)`, ...merging(`${w.top}/bin`)])
    assert.ok(stdout.includes(`+      "${rule}"`), stdout);
});

test("Claude Code's settings folder is followed where it's been moved", () => {
  const { sh, bin, top } = vaultWorld();
  mkdirSync(join(top, "conf"));
  const { stdout } = sh(`CLAUDE_CONFIG_DIR='${top}/conf' '${bin}' setup status-line --write`);
  assert.equal(stdout, `made ${top}/conf/wbc-statusline.mts\n`);
  assert.ok(existsSync(join(top, "conf/wbc-statusline.mts")));
});

test("in the Antigravity CLI, its own settings let it write in the vault and run the vault's commands, and no other's change", () => {
  const { settle, file, root, home, write } = setting('{\n  "model": "x"\n}\n', "agy");
  write(".claude/settings.json", "{}", home);
  const { said, all } = settle(["--vault", root]);
  const wbc = join(home, ".gemini/config/plugins/wbc/bin/wbc");
  assert.deepEqual(all, {
    model: "x",
    permissions: { allow: [`write_file(${root})`, `command(${wbc} vault)`] },
  });
  assert.match(said, /^merges and releases aren't allowed yet\nonce they've agreed: cp /);
  assert.ok(said.includes(`--- ${file}\n`), said);
  assert.doesNotMatch(said, /\.claude/);
});

test("in the Antigravity CLI, merges and releases are allowed each once, and the old scripts' rules go", () => {
  const at = (home: string) => `${home}/.gemini/config/plugins/wbc/bin`;
  const { settle, root, home, write } = setting((home) => {
    const old = ["vault-root.sh", "record-dir.sh", "repo-name.sh"].map((script) => `command(${at(home)}/${script})`);
    return { permissions: { allow: ["command(gh)", ...old, "command(bin/vault-note.sh)"], deny: ["command(rm -rf)"] } };
  }, "agy");
  const { next, all } = settle(["--vault", root, "--merges"]);
  const merging = ["pr merge", "branch prune", "release ship", "release tag", "release publish"];
  assert.deepEqual(all, {
    permissions: {
      allow: [
        ...["command(gh)", "command(bin/vault-note.sh)", `write_file(${root})`, `command(${at(home)}/wbc vault)`],
        ...merging.map((words) => `command(${at(home)}/wbc ${words})`),
      ],
      deny: ["command(rm -rf)"],
    },
  });
  write(PLACES.agy.own, next, home);
  assert.match(settle(["--vault", root, "--merges"]).said, /^nothing to change in /);
});

test("characters the tool writes as escapes stay so, and only the change is shown", () => {
  const { settle } = setting(
    '{\n  "permissions": {\n    "allow": [\n      "command(a \\u0026\\u0026 b \\u003e c)"\n    ]\n  }\n}\n',
    "agy",
  );
  const { said, next } = settle(["--merges"]);
  assert.ok(next.includes('"command(a \\u0026\\u0026 b \\u003e c)"'), next);
  assert.equal(said.split("\n").filter((line) => /^-(?!--)/.test(line)).length, 1, said);
});

test("the status line is Claude Code's alone: asked for in another tool, it's refused and nothing is written", () => {
  const { settle, run, home } = setting("{}", "agy");
  const before = snapshot(home);
  const why = "1: the status line reads what only Claude Code hands it, so there's none for Antigravity CLI";
  assert.equal(settle(["--status-line"]).said, why);
  assert.equal(run(["status-line"]), why);
  assert.equal(run(["status-line", "--write"]), why);
  assert.deepEqual(snapshot(home), before);
});
