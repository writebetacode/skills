import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const root = join(import.meta.dirname, "../..");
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
  ]) {
    cpSync(join(root, part), join(copy, part), { recursive: true });
  }
  symlinkSync(join(root, "cli/node_modules"), join(cli, "node_modules"));
  cpSync(join(root, "cli/test/usage.test.ts"), join(cli, "test/usage.test.ts"));
  spoil(cli);
  const { status, stdout } = spawnSync("python3", [join(copy, "scripts/check.py"), "--cli"], { encoding: "utf8" });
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

test("the repo's check says how to install the tools when they're missing", () => {
  const { status, stdout } = check("tools", (cli) => rmSync(join(cli, "node_modules")));
  assert.equal(status, 1);
  assert.match(stdout, /npm ci --prefix cli/);
});
