import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { world } from "./world.ts";

const bin = join(import.meta.dirname, "../../bin");

/** A vault with ideas on, a repo's hub and an idea, and the vault scripts to run in it. */
function vaultWithIdea() {
  const made = world();
  const w = { ...made, vault: realpathSync(made.vault) };
  const note = (path: string, type: string, links = "") =>
    w.write(path, `---\ntype: ${type}\n${links}---\n\nSome text.\n`, w.vault);
  const linked = 'repos:\n  - "[[farm-game]]"\nabout:\n  - "[[farm]]"\n';
  w.write("Vault guide.md", "Guide.\n", w.vault);
  note("templates/idea.md", "idea");
  note("repos/farm-game.md", "repo");
  note("ideas/farm/farm.md", "idea");
  const run = (script: string, path: string) => {
    const { status, stdout, stderr } = w.sh(`"${bin}/${script}" "${join(w.vault, path)}"`);
    return { status, out: stdout.trimEnd(), err: stderr.trimEnd() };
  };
  return { ...w, note, linked, check: (path: string) => run("vault-check.sh", path), run };
}

for (const path of ["ideas/farm/sound.md", "ideas/farm/feel/feel.md", "ideas/farm/first/first.md"]) {
  const type = path.includes("first") ? "plan" : "research";
  test(`${type} at ${path} that links its repo's hub is clean`, () => {
    const v = vaultWithIdea();
    v.note(path, type, v.linked);
    assert.deepEqual(v.check(path), { status: 0, out: "", err: "" });
  });

  test(`${type} at ${path} that links nothing has no hub`, () => {
    const v = vaultWithIdea();
    v.note(path, type);
    assert.equal(v.check(path).out, "no-hub");
  });
}

test("a research folder in an idea's folder is a record: its own note, and working files beside it", () => {
  const v = vaultWithIdea();
  v.note("ideas/farm/feel/feel.md", "research", v.linked);
  v.write("ideas/farm/feel/research/looks.md", "# Looks\n", v.vault);
  const kind = (path: string) => v.run("vault-files.sh", path).out.split("\t")[0];
  assert.equal(kind("ideas/farm/feel/feel.md"), "note");
  assert.equal(kind("ideas/farm/feel/research/looks.md"), "work");
});

test("an idea's own docs stay the user's, whatever folder they sit in", () => {
  const v = vaultWithIdea();
  v.write("ideas/farm/story.md", "# Story\n\nThe type: research of crops.\n", v.vault);
  v.write("ideas/farm/art/art.md", "# Art\n", v.vault);
  for (const path of ["ideas/farm/story.md", "ideas/farm/art/art.md"])
    assert.equal(v.run("vault-files.sh", path).out.split("\t")[0], "doc");
});

test("a file that isn't a note is said to be one that's never checked, not one with no hub", () => {
  const v = vaultWithIdea();
  v.write("ideas/farm/story.md", "# Story\n", v.vault);
  v.write("plans/shop/shop.md", `---\ntype: plan\n${v.linked}---\n`, v.vault);
  v.write("plans/shop/status.md", "ticket: none\n", v.vault);
  const kinds = {
    "ideas/farm/story.md": "one of an idea's docs",
    "plans/shop/status.md": "a record's working file",
    "templates/idea.md": "a template",
  };
  for (const [path, kind] of Object.entries(kinds)) {
    const { status, out, err } = v.check(path);
    assert.deepEqual({ status, out }, { status: 1, out: "" }, path);
    assert.equal(err, `${path} is ${kind}, not a note: nothing to check`);
  }
});
