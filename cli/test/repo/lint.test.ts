import assert from "node:assert/strict";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { whileHeld } from "../held.ts";
import { world } from "../world.ts";

/** A world where a file is linted, and where the linter ran for it: the repo's top, or a folder of the plugin's own. */
function linting() {
  const w = world();
  const lint = (files: string[], cwd = w.repo) => {
    const { status, stdout, stderr } = w.wbc(["lint", ...files], cwd);
    return status ? `${status}: ${stderr.trimEnd()}` : stdout;
  };
  const linted = () => (existsSync(join(w.home, "linted")) ? w.read(join(w.home, "linted")).trimEnd().split("\n") : []);
  return { ...w, repo: realpathSync(w.repo), vault: realpathSync(w.vault), lint, linted };
}

test("a file is fixed in place, and what's left is listed by its full path", () => {
  const w = linting();
  w.write("docs/a file.md", "# One FIXABLE\n\nBAD line\n");
  w.write("fine.md", "# Fine\n");
  assert.equal(w.lint(["docs/a file.md", "fine.md"]), `1: ${w.repo}/docs/a file.md:3 BAD line`);
  assert.equal(w.read(join(w.repo, "docs/a file.md")), "# One\n\nBAD line\n");
  assert.equal(w.lint(["fine.md"]), "");
  assert.equal(w.lint(["fine.md", "gone.md"]), "1: no such file: gone.md");
});

test("a repo's own setup is followed for the files it can commit, wherever above them it sits", () => {
  const w = linting();
  w.write("docs/.markdownlint.yaml", "MD013: false\n");
  w.write("docs/deep/a.md", "# A\n");
  w.write("b.md", "# B\n");
  w.lint(["a.md"], join(w.repo, "docs/deep"));
  assert.deepEqual(w.linted(), [`${w.repo} docs/deep/a.md`]);
  w.lint(["b.md"]);
  assert.doesNotMatch(w.linted()[1] ?? "", /shop /);
  w.write("package.json", '{ "devDependencies": { "markdownlint-cli": "1.0.0" } }\n');
  w.lint(["b.md"]);
  assert.equal(w.linted()[2], `${w.repo} b.md`);
});

test("a file git ignores and one outside a repo follow the plugin's rules, whatever setup is near", () => {
  const w = linting();
  w.write(".markdownlint.json", "{}\n");
  w.write(".gitignore", "CLAUDE.local.md\n");
  w.write("CLAUDE.local.md", "# Local FIXABLE\nBAD\n");
  w.write("notes/.markdownlint.json", "{}\n", w.top);
  w.write("notes/a.md", "# A\n", w.top);
  assert.equal(w.lint(["CLAUDE.local.md", join(w.top, "notes/a.md")]), `1: ${w.repo}/CLAUDE.local.md:2 BAD`);
  assert.equal(w.read(join(w.repo, "CLAUDE.local.md")), "# Local\nBAD\n");
  for (const line of w.linted()) assert.doesNotMatch(line, /shop|notes/);
});

test("in the vault a note, a template and an idea's doc are left alone, and a record's working files aren't", () => {
  const w = linting();
  const text = "# One FIXABLE\n\nBAD\n";
  const files = [
    "repos/shop.md",
    "templates/idea.md",
    "ideas/till/sketch.md",
    "plans/cart/cart.md",
    "plans/cart/status.md",
  ];
  for (const file of files) w.write(file, text, w.vault);
  assert.equal(w.lint(files, w.vault), `1: ${w.vault}/plans/cart/status.md:3 BAD`);
  for (const file of files.slice(0, 4)) assert.equal(w.read(join(w.vault, file)), text, file);
  assert.equal(w.read(join(w.vault, "plans/cart/status.md")), "# One\n\nBAD\n");
});

test("a plan's file that a synced folder holds for a moment is still linted", () => {
  const w = linting();
  w.write("plans/cart/tasks/01-cart.md", "# One FIXABLE\n", w.vault);
  const file = join(w.vault, "plans/cart/tasks/01-cart.md");
  assert.equal(
    whileHeld(
      (path) => path === file,
      3,
      () => w.lint([file]),
    ),
    "",
  );
  assert.equal(w.read(file), "# One\n");
});
