import assert from "node:assert/strict";
import { chmodSync, lstatSync, mkdirSync, readdirSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Refused, run, runCheck, textIn, writeWhole } from "../src/shell.ts";
import { world } from "./world.ts";

test("a check that can't even be started says so, and is never taken for one that failed", () => {
  assert.throws(
    () => runCheck("true", join(import.meta.dirname, "no such folder")),
    (error) => error instanceof Refused && /couldn't run true.*ENOENT/.test(error.message),
  );
});

test("a command that can't be started says so", () => {
  assert.throws(
    () => run("git", ["--version"], join(import.meta.dirname, "no such folder")),
    (error) => error instanceof Refused && /couldn't run git.*ENOENT/.test(error.message),
  );
});

test("arguments reach a command as they are", () => {
  const words = ["a b", "$HOME", "it's", "*", ""];
  assert.equal(run("printf", ["[%s]", ...words], import.meta.dirname).out, "[a b][$HOME][it's][*][]");
});

test("a file written whole keeps its mode and a link to it, and one that can't be leaves nothing beside it", () => {
  const w = world();
  const [file, link] = [join(w.repo, "run.sh"), join(w.top, "link.sh")];
  writeFileSync(file, "old\n", { mode: 0o750 });
  symlinkSync(file, link);
  writeWhole(link, "new\n");
  assert.equal(w.read(file), "new\n");
  assert.equal(statSync(file).mode & 0o777, 0o750);
  assert.ok(lstatSync(link).isSymbolicLink());
  const folder = join(w.repo, "folder");
  mkdirSync(join(folder, "full"), { recursive: true });
  assert.throws(() => writeWhole(folder, "new\n"));
  assert.deepEqual(
    readdirSync(w.repo).filter((name) => name.startsWith(".wbc-")),
    [],
  );
});

test("a file that's there but can't be read isn't said to be missing", () => {
  const w = world();
  w.write("body.md", "Words.\n");
  chmodSync(join(w.repo, "body.md"), 0);
  assert.throws(() => textIn(w.repo, "body.md"), new Refused("couldn't read body.md: EACCES: permission denied"));
  assert.throws(() => textIn(w.repo, "gone.md"), new Refused("no such file: gone.md"));
});
