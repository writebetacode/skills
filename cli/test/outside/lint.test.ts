import assert from "node:assert/strict";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { inTemp, PLUGIN, run } from "../../src/shell.ts";

const CLI = join(PLUGIN, "cli");

/** What Biome says of files, in a folder that holds only them and wbc's own rules: each one's path and the rule. */
const lint = (files: Record<string, string>): string[] =>
  inTemp((folder) => {
    for (const path of ["biome.json", "lint"]) cpSync(join(CLI, path), join(folder, path), { recursive: true });
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), text);
    }
    const { out, err } = run(join(CLI, "node_modules/.bin/biome"), ["lint", "--reporter=github", "."], folder);
    const found = [...`${out}${err}`.matchAll(/^::error title=([^,]+),file=([^,]+),.*?::(.*)$/gm)];
    return found.map(([, rule = "", file = "", said = ""]) => {
      const at = file.slice(file.lastIndexOf("src/"));
      return `${at} ${rule === "plugin" ? said.split(/[ ,]/, 3).join(" ") : rule.replace(/^.*\//, "")}`;
    });
  });

test("a way of asking git that has gone wrong before fails the lint, but for the one file that asks it", () => {
  const asks = (args: string) =>
    `import { git } from "./git.ts";\nexport const said = (cwd: string, name: string) => git([${args}], cwd, name);\n`;
  const files = {
    "src/git.ts": `export const git = (args: string[], cwd: string, name: string) => ["refs/heads/", ...args, cwd, name];\n`,
    "src/a.ts": asks("'show-ref', `refs/heads/$" + "{name}`"),
    "src/b.ts": asks('"log", "refs/remotes/origin/main"'),
    "src/c.ts": asks('"for-each-ref", "--format=%(refname:short)"'),
    "src/d.ts": asks('"diff", "--name-only", "HEAD"'),
    "src/e.ts": asks('"ls-files", "--others"'),
    "src/f.ts": 'import { run } from "./run.ts";\nexport const said = run("git", ["status"], "/");\n',
    "src/run.ts": "export const run = (...words: unknown[]) => words;\n",
    "src/fine.ts": asks('"diff", "--name-only", "-z", "HEAD"'),
  };
  assert.deepEqual(lint(files).sort(), [
    "src/a.ts A branch's whole",
    "src/b.ts A branch's whole",
    "src/c.ts A branch's whole",
    "src/d.ts A list of",
    "src/e.ts A list of",
    "src/f.ts git is asked",
  ]);
});

test("a circle of imports, a type claimed with no reason given, and a command run past the one way fail it too", () => {
  const files = {
    "src/a.ts": 'import { b } from "./b.ts";\nexport const a = (): number => b();\n',
    "src/b.ts": 'import { a } from "./a.ts";\nexport const b = (): number => a();\n',
    "src/c.ts": "export const read = (text: string) => JSON.parse(text) as { name: string };\n",
    "src/d.ts": 'import { spawnSync } from "node:child_process";\nexport const said = spawnSync("ls");\n',
    "src/fine.ts":
      "// biome-ignore lint/nursery/noUnsafeTypeAssertion: said why.\nexport const read = (text: string) => JSON.parse(text) as { name: string };\n",
  };
  assert.deepEqual(lint(files).sort(), [
    "src/a.ts noImportCycles",
    "src/b.ts noImportCycles",
    "src/c.ts noUnsafeTypeAssertion",
    "src/d.ts noRestrictedImports",
  ]);
});

test("a file in the vault or a plan read without waiting for a synced folder fails it too", () => {
  const reads = (file: string) =>
    `import { readFileSync } from "node:fs";\nexport const text = readFileSync(${file}, "utf8");\n`;
  const files = {
    "src/vault/a.ts": reads('"hub.md"'),
    "src/build/b.ts": reads('"status.md"'),
    "src/reviews/c.ts": reads('"shop-7.md"'),
    "src/vault/stdin.ts": reads("0"),
    "src/release/fine.ts": reads('"CHANGELOG.md"'),
  };
  assert.deepEqual(lint(files).sort(), [
    "src/build/b.ts A file in",
    "src/reviews/c.ts A file in",
    "src/vault/a.ts A file in",
  ]);
});
