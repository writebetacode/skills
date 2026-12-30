import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

const root = join(import.meta.dirname, "../../..");
const temp = mkdtempSync(join(tmpdir(), "wbc-check-"));
after(() => rmSync(temp, { recursive: true, force: true }));

/** The repo's check, its wbc part only, on a copy of cli/ with one passing test and whatever `spoil` does to it. */
function check(name: string, spoil: (cli: string) => void) {
  const copy = join(temp, name);
  const cli = join(copy, "cli");
  for (const part of [
    "scripts/check.py",
    "cli/src",
    "cli/package.json",
    "cli/package-lock.json",
    "cli/tsconfig.json",
    "cli/biome.json",
    "cli/lint",
  ]) {
    cpSync(join(root, part), join(copy, part), { recursive: true });
  }
  symlinkSync(join(root, "cli/node_modules"), join(cli, "node_modules"));
  cpSync(join(root, "cli/test/usage.test.ts"), join(cli, "test/usage.test.ts"));
  spoil(cli);
  // What git lists is what's held to having no scripts.
  spawnSync("git", ["init", "-q", copy]);
  // gh, telling only what its help says of it.
  const tools = join(temp, `${name}-tools`);
  mkdirSync(tools);
  const help = "--hostname --web --repo --json\nJSON FIELDS\n  number, title\n";
  writeFileSync(join(tools, "gh"), `#!/bin/sh\ncat <<'EOF'\n${help}EOF\n`, { mode: 0o755 });
  const { status, stdout } = spawnSync("python3", [join(copy, "scripts/check.py"), "--cli"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${tools}:${process.env.PATH}` },
  });
  return { status, stdout };
}

const swap = (file: string, from: string, to: string) => {
  const text = readFileSync(file, "utf8");
  assert.ok(text.includes(from), `${file} has no ${from}`);
  writeFileSync(file, text.replace(from, to));
};

test("the repo's check passes on a sound cli/", () => {
  const { status, stdout } = check("sound", () => {});
  assert.equal(status, 0, stdout);
});

test("the repo's check fails when one of wbc's tests fails", () => {
  const { status, stdout } = check("test", (cli) =>
    writeFileSync(
      join(cli, "test/bad.test.ts"),
      'import { test } from "node:test";\n\ntest("bad", () => {\n  throw new Error("no");\n});\n',
    ),
  );
  assert.equal(status, 1);
  assert.match(stdout, /✗ cli: node --test/);
});

test("the repo's check fails when wbc's types are wrong", () => {
  const { status, stdout } = check("types", (cli) =>
    writeFileSync(join(cli, "src/bad.ts"), 'export const bad: number = "no";\n'),
  );
  assert.equal(status, 1);
  assert.match(stdout, /✗ cli: tsc/);
});

test("the repo's check fails when wbc's code isn't formatted", () => {
  const { status, stdout } = check("format", (cli) =>
    writeFileSync(join(cli, "src/bad.ts"), "export const bad = 'no'\n"),
  );
  assert.equal(status, 1);
  assert.match(stdout, /✗ cli: biome/);
});

test("the repo's check fails when a tool isn't pinned to an exact version", () => {
  const { status, stdout } = check("pin", (cli) =>
    swap(join(cli, "package.json"), '"typescript": "', '"typescript": "^'),
  );
  assert.equal(status, 1);
  assert.match(stdout, /✗ cli\/package\.json: typescript is \^/);
});

test("the repo's check fails when the lockfile has another version", () => {
  const { status, stdout } = check("lock", (cli) =>
    swap(join(cli, "package.json"), '"typescript": "7', '"typescript": "6'),
  );
  assert.equal(status, 1);
  assert.match(stdout, /✗ cli\/package-lock\.json: typescript/);
});

test("the repo's check fails when wbc gets a package it needs to run", () => {
  const { status, stdout } = check("runtime", (cli) =>
    swap(
      join(cli, "package.json"),
      '"devDependencies"',
      '"dependencies": { "left-pad": "1.3.0" },\n  "devDependencies"',
    ),
  );
  assert.equal(status, 1);
  assert.match(stdout, /✗ cli\/package\.json: .*left-pad/);
});

test("the repo's check fails when a host's tool drops an option or a field wbc gives it", () => {
  const calls = (...lines: string[]) =>
    `import { appendFileSync } from "node:fs";\nimport { test } from "node:test";\n\ntest("calls", () => {\n  appendFileSync(process.env.WBC_CALLS ?? "", ${JSON.stringify(`${lines.join("\n")}\n`)});\n});\n`;
  const { status, stdout } = check("calls", (cli) =>
    writeFileSync(
      join(cli, "test/calls.test.ts"),
      calls("gh pr view 7 --repo --json number,mood", "gh pr list --repo --stat"),
    ),
  );
  assert.equal(status, 1);
  assert.match(stdout, /✗ wbc calls `gh pr view` with mood, which its --help doesn't list/);
  assert.match(stdout, /✗ wbc calls `gh pr list` with --stat,/);
  assert.match(stdout, /^2 problem/m);
});

test("the repo's check fails on a shell script, or a skill's own file to run, anywhere but the launcher and evals/", () => {
  const { status, stdout } = check("scripts", (cli) => {
    const put = (path: string, text: string) => {
      const file = join(cli, "..", path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, text);
    };
    for (const path of ["bin/wbc", "evals/pr/repo.sh", "evals/lib/fake-cli"]) put(path, "#!/bin/sh\n");
    put("skills/pr/SKILL.md", "Run it with `sh`.\n");
    put(".claude/hooks/lint.mts", "#!/usr/bin/env node\n");
    put("skills/pr/body.sh", "echo\n");
    put(".claude/hooks/lint", "#!/usr/bin/env bash\n");
    put("bin/notes", "#!/bin/zsh -f\n");
    put("skills/pr/count.py", "print(1)\n");
  });
  assert.equal(status, 1);
  const named = [...stdout.matchAll(/^✗ (\S+): (a shell script|what a skill runs)/gm)].map(([, path]) => path);
  assert.deepEqual(named, [".claude/hooks/lint", "bin/notes", "skills/pr/body.sh", "skills/pr/count.py"]);
  assert.match(stdout, /^4 problem/m);
});

test("the repo's check leaves out Claude Code's own worktrees of this repo", () => {
  const { status, stdout } = check("worktrees", (cli) => {
    const put = (path: string, text: string) => {
      mkdirSync(dirname(join(cli, "..", path)), { recursive: true });
      writeFileSync(join(cli, "..", path), text);
    };
    put(".claude/hooks/lint.mts", 'console.log("fine");\n');
    put(".claude/worktrees/feat/cli/biome.json", readFileSync(join(cli, "biome.json"), "utf8"));
    put(".claude/worktrees/feat/.claude/hooks/lint.mts", "console.log('not here')\n");
  });
  assert.equal(status, 0, stdout);
});

test("the repo's check says how to install the tools when they're missing", () => {
  const { status, stdout } = check("tools", (cli) => rmSync(join(cli, "node_modules")));
  assert.equal(status, 1);
  assert.match(stdout, /npm ci --prefix cli/);
});

/** What an expression makes of the repo's check, loaded without running it. */
function asked(expression: string, input: unknown = null, env = process.env) {
  const code = `import json, sys\nsys.path.insert(0, sys.argv[1])\nimport check\ngiven = json.load(sys.stdin)\nprint(json.dumps(${expression}))`;
  const { status, stdout, stderr } = spawnSync("python3", ["-B", "-c", code, join(root, "scripts")], {
    encoding: "utf8",
    input: JSON.stringify(input),
    env,
  });
  assert.equal(status, 0, stderr);
  return JSON.parse(stdout);
}

test("a count of words or sentences is told from a name's shape and other counts", () => {
  const caps = [
    "- <what's left, ≤15 words>",
    "Each reply, under 120 words, only:",
    "Context: ≤4 short sentences the ask doesn't say",
    "Goal: <what it solves; 1–2 sentences>",
    "the problem and likely cause in two sentences",
    "a theme of at most eight words",
    "fewer than 40 words, plainly",
    "no more than two sentences",
    "a summary within 1,000 words",
    "40 words or fewer",
    "a 40-word summary",
    "its reply: max 60 words",
  ];
  const fine = [
    "`wbc vault new plan <2–4 kebab-case words>` prints",
    "`wbc vault new research <2–4 words>`",
    "its 2–3 telling words",
    "<problem, one sentence>",
    "≤5 bullets of ≤80 chars: why, never what",
    "in as many words as make it clear",
    "a two-word name",
    "over 500 words → split it",
  ];
  assert.deepEqual(asked("[bool(check.CAP.search(line)) for line in given]", [...caps, ...fine]), [
    ...caps.map(() => true),
    ...fine.map(() => false),
  ]);
});

test("no skill counts the words or sentences of what it writes for people", () => {
  assert.deepEqual(asked("check.check_caps() or check.errors"), []);
});

test("a vault line is one of the two, word for word, in a skill's every file, and asks for nothing vault says itself", () => {
  const folder = join(temp, "vault-lines/skills/pr");
  mkdirSync(folder, { recursive: true });
  const [save, whole] = asked("[check.VAULT_SAVE_LINE, check.VAULT_LINE]", []) as string[];
  assert.doesNotMatch(`${save}${whole}`, /wbc|skip|already in context/);
  writeFileSync(join(folder, "SKILL.md"), `${whole}\n\n5. Vault: not one\n`);
  writeFileSync(join(folder, "write.md"), `${save}\n`);
  writeFileSync(join(folder, "old.md"), "Vault (skip only when none is set): `vault` skill: save.\n");
  writeFileSync(join(folder, "other.md"), "Vault: `vault` skill: save it all.\n");
  const root = `setattr(check, "ROOT", check.Path(${JSON.stringify(join(temp, "vault-lines"))}))`;
  const said = asked(`${root} or check.check_vault_line() or check.errors`) as string[];
  assert.deepEqual(
    said.map((line) => line.split(":")[0]),
    ["skills/pr/old.md", "skills/pr/other.md"],
  );
});

test("a skill that starts a subagent is known by any way it says so", () => {
  const starts = [
    "a fresh plain subagent told to follow `checker.md`",
    "Start a new subagent with it",
    "hand it to a second subagent",
    "split by area among fresh subagents",
    "Spawn one subagent per area",
    "Start a subagent to check it",
  ];
  const none = [
    "A skill starting a subagent sizes it by the job",
    "the forked subagent's",
    "Each subagent you start: in",
  ];
  assert.deepEqual(asked("[bool(check.SUBAGENT_START.search(line)) for line in given]", [...starts, ...none]), [
    ...starts.map(() => true),
    ...none.map(() => false),
  ]);
});

test("a description's words are counted however it's laid out", () => {
  const said = [
    "description: One two three\nname: x",
    "description: >-\n  One two\n  three\nname: x",
    'name: x\ndescription: "One\n  two three"',
    "description: |\n\n  One two\n\n  three",
    "name: x",
  ];
  assert.deepEqual(asked("[check.description_words(text) for text in given]", said), [3, 3, 3, 3, 0]);
});

test("a link to a heading that isn't there is broken, in the file itself or another", () => {
  const doc = "# Run `wbc` (it's here)\n\n## Twice\n\n```sh\n# Not one\n```\n\n## Twice\n\n### Snake_case & more";
  const links = ["run-wbc-its-here", "twice", "twice-1", "snake_case--more", "not-one", "twice-2", "Twice"];
  assert.deepEqual(asked("[anchor in check.anchors_in(given[0]) for anchor in given[1]]", [doc, links]), [
    ...[true, true, true, true],
    ...[false, false, false],
  ]);
  const skill = join(temp, "links/skills/pr");
  mkdirSync(skill, { recursive: true });
  writeFileSync(join(skill, "merge.md"), "# Merge\n");
  const text =
    "[a](merge.md#merge) [b](merge.md#squash) [c](#here) [d](#gone) [e](no.md#x) [f](https://x.co/a#b)\n\n## Here\n";
  writeFileSync(join(skill, "SKILL.md"), text);
  const root = `setattr(check, "ROOT", check.Path(${JSON.stringify(join(temp, "links"))}))`;
  assert.deepEqual(asked(`${root} or check.check_skills() or check.errors`), [
    "skills/pr/SKILL.md: links to #squash, no heading of skills/pr/merge.md",
    "skills/pr/SKILL.md: links to #gone, no heading of skills/pr/SKILL.md",
    "skills/pr/SKILL.md: links to missing skills/pr/no.md",
  ]);
});

test("an agent of the plugin's own is refused, saying where a checker goes instead", () => {
  mkdirSync(join(temp, "agents/agents"), { recursive: true });
  writeFileSync(join(temp, "agents/agents/spec-checker.md"), "---\nname: spec-checker\n---\n\nCheck it.\n");
  const root = `setattr(check, "ROOT", check.Path(${JSON.stringify(join(temp, "agents"))}))`;
  const [said, ...rest] = asked(`${root} or check.check_skills() or check.errors`) as string[];
  assert.match(said ?? "", /^agents\/spec-checker\.md: .*skills\/<name>\/checker\.md/);
  assert.deepEqual(rest, []);
});

test("a skill file linked only from its own headings is said to never load", () => {
  const skill = join(temp, "orphan/skills/pr");
  mkdirSync(skill, { recursive: true });
  writeFileSync(join(skill, "SKILL.md"), "# Top\n");
  writeFileSync(join(skill, "orphan.md"), "# Top\n\n[back](#top)\n");
  const root = `setattr(check, "ROOT", check.Path(${JSON.stringify(join(temp, "orphan"))}))`;
  assert.deepEqual(asked(`${root} or check.check_skills() or check.errors`), [
    "skills/pr/orphan.md: no skill file links to it, so it never loads",
  ]);
});

test("an eval case is tagged with a skill, this repo's own included", () => {
  assert.deepEqual(asked("check.check_evals() or check.errors"), []);
});

test("an eval case the eval tool can't read fails, and so does a tool that doesn't say", () => {
  const says = (name: string, code: number, words: string) => {
    const tools = join(temp, name);
    mkdirSync(tools);
    const script = `#!/bin/sh\necho "$*" > "$0.asked"\ncat >&2 <<'EOF'\n${words}\nEOF\nexit ${code}\n`;
    writeFileSync(join(tools, "claude"), script, { mode: 0o755 });
    return asked("check.check_cases() or check.errors", null, { ...process.env, PATH: `${tools}:${process.env.PATH}` });
  };
  // Stopped by a cost cap of nothing, once it has read them all.
  assert.deepEqual(says("reads-all", 2, ""), []);
  assert.match(readFileSync(join(temp, "reads-all/claude.asked"), "utf8"), /--case \* .*--max-cost-usd 0 /);
  assert.deepEqual(
    says("one-bad", 1, `✗ ${root}/evals/voice: invalid case.yaml:   graders: Required\nCouldn't load 1 case file`),
    ["evals/voice: invalid case.yaml:   graders: Required"],
  );
  assert.match(says("no-word", 1, "Not logged in")[0], /^evals: can't tell whether .*: Not logged in$/);
});

test("a skill gives wbc's path once, in its SKILL.md, and none in the files beside it", () => {
  const put = (path: string, text: string) => {
    const file = join(temp, "wbc-path/skills", path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const path = `\`$\{CLAUDE_PLUGIN_ROOT}/bin/wbc\``;
  put("pr/SKILL.md", `\`wbc\`, here and in this skill's other files: ${path}.\n\nThen \`wbc pr view\`.\n`);
  put("pr/merge.md", "Run `wbc pr merge`.\n");
  put("plan/SKILL.md", `${path} prints it.\n\nThen ${path}.\n`);
  put("plan/tasks.md", "`wbc`: `<this skill's base directory>/../../bin/wbc`.\n");
  put("voice/SKILL.md", "Write plainly.\n");
  const root = `setattr(check, "ROOT", check.Path(${JSON.stringify(join(temp, "wbc-path"))}))`;
  const said = asked(`${root} or check.check_wbc_path() or check.errors`) as string[];
  assert.deepEqual(
    said.map((line) => line.split(": ")[0]),
    ["skills/plan/SKILL.md", "skills/plan/tasks.md"],
  );
});
