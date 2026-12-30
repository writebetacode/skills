import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { LEAST, NO_TEST, READ_BACK } from "../../src/build/steps.ts";
import { COMMANDS, find } from "../../src/commands.ts";

const root = join(import.meta.dirname, "../../..");

/** What's wrong with each `wbc …` a skill's text names, in a code span or a fence: a command or an option it lacks. */
function wrongIn(text: string): string[] {
  const code = [...text.matchAll(/^ *```[^\n]*\n(.*?)^ *```/gms), ...text.matchAll(/`([^`\n]+)`/g)];
  return code
    .flatMap(([, span = ""]) => [...span.matchAll(/(?:^|[\s/"(])wbc"? +([^\n|;&)]+)/gm)])
    .flatMap(([, line = ""]) => {
      const args = line.trim().split(/\s+/);
      // A whole group, as in `wbc repo …`.
      if (/^[…*]/.test(args[1] ?? "") && Object.keys(COMMANDS).some((name) => name.startsWith(`${args[0]} `)))
        return [];
      const found = find(args);
      if (!found) return [`wbc ${args.slice(0, 2).join(" ")}`];
      const files = found.rest.indexOf("--");
      const own = files < 0 ? found.rest : found.rest.slice(0, files);
      const flags = own.join(" ").matchAll(/(?<![\w-])--([a-z][\w-]*)/g);
      const known = found.command.options;
      return [...flags]
        .filter(([, name = ""]) => !Object.hasOwn(known, name))
        .map(([flag]) => `${flag} in wbc ${line}`);
    });
}

test("every command and option a skill or an agent names is one wbc has", () => {
  const files = globSync(["skills/**/*.md", "agents/*.md", ".claude/skills/**/*.md"], { cwd: root });
  assert.ok(files.length > 30, `${files.length} files`);
  const wrong = files.flatMap((file) =>
    wrongIn(readFileSync(join(root, file), "utf8")).map((what) => `${file}: ${what}`),
  );
  assert.deepEqual(wrong, []);
});

test("a command or an option wbc lacks is told from one it has", () => {
  const span = (command: string) => `Run \`$\{CLAUDE_PLUGIN_ROOT}/bin/wbc ${command}\` there.`;
  for (const fine of [
    "repo main",
    "repo main <path>",
    "repo related --origin <url>",
    "next",
    "repo …",
    "done 'a' -- --odd",
  ])
    assert.deepEqual(wrongIn(span(fine)), [], fine);
  assert.deepEqual(wrongIn(span("repo mian <path>")), ["wbc repo mian"]);
  assert.deepEqual(wrongIn(span("repo main --all")), ["--all in wbc repo main --all"]);
  assert.deepEqual(wrongIn("```sh\nx=$(bin/wbc nope)\n```\n"), ["wbc nope"]);
  assert.deepEqual(wrongIn("The `wbc:pr` skill, `wbc` and wbc nope"), []);
});

test("a fix is asked for in the words a build step asks for code in, wherever a skill has one made", () => {
  for (const file of ["skills/review/fix.md", "skills/build/land.md"]) {
    const text = readFileSync(join(root, file), "utf8");
    for (const words of [LEAST, NO_TEST, READ_BACK]) assert.ok(text.includes(words), `${file}: ${words}`);
  }
});

test("only setup names the vault's guide: every other skill gets the user's rules from `wbc vault root`", () => {
  const files = globSync("skills/**/*.md", { cwd: root });
  const naming = files.filter((file) => /vault guide\b|\bvault's guide/i.test(readFileSync(join(root, file), "utf8")));
  assert.deepEqual(
    naming.filter((file) => !file.startsWith("skills/setup/")),
    [],
  );
  assert.match(readFileSync(join(root, "skills/vault/SKILL.md"), "utf8"), /`wbc vault root` prints .*rules/);
});

test("no skill or agent names a host's own command", () => {
  const files = globSync(["skills/**/*.{md,sh}", "agents/*.md"], { cwd: root });
  assert.deepEqual(
    files.filter((file) => /\b(?:gh|glab|acli) [a-z]/.test(readFileSync(join(root, file), "utf8"))),
    [],
  );
});
