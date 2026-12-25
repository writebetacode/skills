import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

const root = join(import.meta.dirname, "../../..");
const temp = mkdtempSync(join(tmpdir(), "wbc-launcher-"));
after(() => rmSync(temp, { recursive: true, force: true }));

/** Where it's told to keep caches, never the user's own. */
const XDG_CACHE_HOME = join(temp, "cache");
function run(bin: string, args: string[], path?: string, more: Record<string, string> = {}, cwd?: string) {
  const { NODE_COMPILE_CACHE: _, ...own } = process.env;
  const { status, stdout, stderr } = spawnSync(bin, args, {
    encoding: "utf8",
    env: { ...own, XDG_CACHE_HOME, ...(path === undefined ? {} : { PATH: path }), ...more },
    cwd,
  });
  return { status, stdout, stderr };
}

/** A folder holding a `node` that only says its version, and notes anything else it's asked to run. */
function fakeNode(version: string): { path: string; ran: string } {
  const dir = join(temp, `node-${version}`);
  const ran = join(dir, "ran");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "node"),
    `#!/bin/sh\n[ "$1" = --version ] && { echo v${version}; exit; }\necho "$@" >> "${ran}"\n`,
  );
  chmodSync(join(dir, "node"), 0o755);
  return { path: `${dir}:/usr/bin:/bin`, ran };
}

const bin = join(root, "bin/wbc");
const version: string = JSON.parse(readFileSync(join(root, ".claude-plugin/plugin.json"), "utf8")).version;

for (const old of ["22.17.1", "18.20.0", "23.5.0"]) {
  test(`on Node ${old} it says which version it needs and does nothing else`, () => {
    const node = fakeNode(old);
    const { status, stdout, stderr } = run(bin, ["next"], node.path);
    assert.equal(status, 3);
    assert.equal(stdout, "");
    assert.match(stderr, /needs Node 22\.18/);
    assert.ok(stderr.includes(`v${old}`), stderr);
    assert.match(stderr, /Update it with .*nodejs\.org/);
    assert.equal(existsSync(node.ran), false);
  });
}

for (const fine of ["22.18.0", "23.6.0", "24.0.0", "100.1.0"]) {
  test(`Node ${fine} is new enough`, () => {
    const node = fakeNode(fine);
    assert.equal(run(bin, ["next"], node.path).status, 0);
    assert.match(readFileSync(node.ran, "utf8"), /cli\/src\/main\.ts/);
  });
}

test("with no Node at all it says so", () => {
  const { status, stderr } = run(bin, ["next"], "/usr/bin:/bin");
  assert.equal(status, 3);
  assert.match(stderr, /needs Node 22\.18.*found none/s);
});

test("it says its version, the plugin's", () => {
  const { status, stdout } = run(bin, ["--version"]);
  assert.equal(status, 0);
  assert.equal(stdout, `wbc ${version} (Node ${process.version})\n`);
});

test("it runs through a link, from any folder", () => {
  const link = join(temp, "links", "wbc");
  mkdirSync(dirname(link), { recursive: true });
  symlinkSync(bin, link);
  assert.equal(run(link, ["--version"]).status, 0);
});

test("by a relative path it runs whatever CDPATH holds", () => {
  mkdirSync(join(temp, "elsewhere/bin"), { recursive: true });
  const { status, stdout, stderr } = run(
    "bin/wbc",
    ["--version"],
    undefined,
    { CDPATH: join(temp, "elsewhere") },
    root,
  );
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^wbc /);
});

test("what Node makes of its code is kept for the next run, in the cache folder", () => {
  const home = join(temp, "cached");
  assert.equal(run(bin, ["--version"], undefined, { XDG_CACHE_HOME: home }).status, 0);
  assert.ok(globSync("wbc/node/*/*", { cwd: home }).length > 0);
  const unset = join(temp, "no XDG");
  assert.equal(run(bin, ["--version"], undefined, { XDG_CACHE_HOME: "", HOME: unset }).status, 0);
  assert.ok(globSync(".cache/wbc/node/*/*", { cwd: unset }).length > 0);
});

test("a cache folder set for Node already is used as it is", () => {
  const [home, own] = [join(temp, "not used"), join(temp, "the user's")];
  assert.equal(run(bin, ["--version"], undefined, { XDG_CACHE_HOME: home, NODE_COMPILE_CACHE: own }).status, 0);
  assert.equal(existsSync(home), false);
  assert.ok(globSync("*/*", { cwd: own }).length > 0);
});

test("where the cache can't be written it runs all the same, and says nothing of it", () => {
  const file = join(temp, "a file");
  writeFileSync(file, "");
  const { status, stdout, stderr } = run(bin, ["--version"], undefined, { XDG_CACHE_HOME: file });
  assert.deepEqual([status, stderr], [0, ""]);
  assert.match(stdout, /^wbc /);
});

test("what it starts isn't given its cache, only one the user set", () => {
  const tools = join(temp, "tools");
  mkdirSync(tools);
  const log = join(tools, "log");
  const git = `#!/bin/sh\necho "\${NODE_COMPILE_CACHE-none}" >> "${log}"\nexit 1\n`;
  writeFileSync(join(tools, "git"), git, { mode: 0o755 });
  const given = (more: Record<string, string>) => {
    rmSync(log, { force: true });
    run(bin, ["repo", "main"], `${tools}:${process.env.PATH}`, more);
    return [...new Set(readFileSync(log, "utf8").trim().split("\n"))];
  };
  assert.deepEqual(given({}), ["none"]);
  assert.deepEqual(given({ NODE_COMPILE_CACHE: join(temp, "own") }), [join(temp, "own")]);
});

test("it runs with no package installed", () => {
  const copy = join(temp, "a copy");
  for (const part of ["bin/wbc", "cli/src", "cli/package.json", ".claude-plugin/plugin.json"]) {
    cpSync(join(root, part), join(copy, part), { recursive: true });
  }
  const { status, stdout, stderr } = run(join(copy, "bin/wbc"), ["--version"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^wbc /);
});

for (const args of [[], ["nope"], ["next", "--nope"], ["--nope"]]) {
  test(`wrong usage (${args.join(" ") || "nothing"}) exits 2 and shows how it's used`, () => {
    const { status, stderr } = run(bin, args);
    assert.equal(status, 2);
    assert.match(stderr, /usage: wbc/);
  });
}

test("from a folder that's gone it says so in a line", () => {
  const gone = mkdtempSync(join(temp, "gone-"));
  const { status, stderr } = spawnSync("sh", ["-c", 'rmdir "$PWD" && "$0" --version', bin], {
    cwd: gone,
    encoding: "utf8",
  });
  assert.equal(status, 1);
  // The shell itself may grumble first.
  assert.match(stderr, /^the folder this runs in is gone: cd to one that's there, then the same command\n$/m);
  assert.doesNotMatch(stderr, /node:internal/);
});
