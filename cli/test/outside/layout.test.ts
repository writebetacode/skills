import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { COMMANDS } from "../../src/commands.ts";

// The map in cli/AGENTS.md is how anyone finds their way around, so it's held to what's there.

const cli = join(import.meta.dirname, "../..");
const inside = (folder: string) => readdirSync(join(cli, folder), { withFileTypes: true });
const folders = (folder: string) =>
  inside(folder)
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .sort();
const loose = (folder: string) =>
  inside(folder)
    .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
    .map(({ name }) => name)
    .sort();
const map = readFileSync(join(cli, "AGENTS.md"), "utf8");
/** The map's rows: what each names, and the commands it says are there. */
const rows = [...map.matchAll(/^\| `([^`]+)` \| ([^|]+) \|/gm)].map(([, name = "", commands = ""]) => ({
  name,
  commands: [...commands.matchAll(/`([^`]+)`/g)].map(([, word = ""]) => word),
}));

test("the map names each folder and loose file in src, and none that's gone", () => {
  const there = [...folders("src").map((name) => `${name}/`), ...loose("src")];
  assert.deepEqual(rows.map(({ name }) => name).sort(), there.sort());
});

test("CLAUDE.md only brings in AGENTS.md, which Claude Code leaves unread beside one that doesn't", () => {
  assert.equal(readFileSync(join(cli, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
});

test("each command is in the row of the folder whose code it runs", async () => {
  const first = (names: string[]) => names.map((name) => name.split(" ")[0] ?? "");
  const runs = new Map<string, Set<string>>([["commands.ts", new Set()]]);
  const add = (row: string, words: string[]) => runs.set(row, new Set([...(runs.get(row) ?? []), ...words]));
  const tabled = new Set<string>();
  for (const folder of folders("src").filter((name) => existsSync(join(cli, "src", name, "commands.ts")))) {
    const tables: Record<string, Record<string, unknown>> = await import(`../../src/${folder}/commands.ts`);
    const names = Object.values(tables).flatMap((table) => Object.keys(table));
    for (const name of names) tabled.add(name);
    add(`${folder}/`, first(names));
  }
  // The rest are rows of src/commands.ts itself: each runs what it imports from a folder, or nothing but its own.
  const source = readFileSync(join(cli, "src/commands.ts"), "utf8");
  const from = new Map(
    [...source.matchAll(/^import \{ ([^}]+) \} from "\.\/(\w+)\/\w+\.ts";$/gm)].flatMap(([, names = "", folder = ""]) =>
      names.split(", ").map((name) => [name, `${folder}/`] as const),
    ),
  );
  const own = [...source.matchAll(/^ {2}"?([^\s":][^":]*)"?: command\(\{([\s\S]*?)\}\),$/gm)];
  assert.deepEqual(
    own.map(([, name = ""]) => name).sort(),
    Object.keys(COMMANDS)
      .filter((name) => !tabled.has(name))
      .sort(),
  );
  for (const [, name = "", body = ""] of own) {
    const called = [...from].find(([imported]) =>
      new RegExp(`\\b${imported}\\(caller|\\b${imported}\\(cwd`).test(body),
    );
    add(called?.[1] ?? "commands.ts", first([name]));
  }
  const said = rows.filter(({ commands }) => commands.length).map(({ name, commands }) => [name, commands.sort()]);
  assert.deepEqual(
    Object.fromEntries(said),
    Object.fromEntries([...runs].map(([row, words]) => [row, [...words].sort()])),
  );
});

test("the tests sit in the folders of what they test, with outside/ for what isn't in src", () => {
  assert.deepEqual(
    folders("test").filter((name) => !folders("src").includes(name)),
    ["outside"],
  );
  assert.deepEqual(
    loose("test").filter((name) => name.endsWith(".test.ts") && !loose("src").includes(name.replace(".test", ""))),
    [],
  );
});

test("each file the map names is where it says: from cli/, or in its row's own folder", () => {
  const paths = [...map.matchAll(/`((?:src|test)\/[^`\s]*)`/g)].map(([, path = ""]) => path);
  assert.ok(paths.length > 0);
  assert.deepEqual(
    paths.filter((path) => !existsSync(join(cli, path))),
    [],
  );
  const bare = (text: string) => [...text.matchAll(/`([\w.-]+\.m?ts)`/g)].map(([, name = ""]) => name);
  const inRows = map.split("\n").flatMap((line) => {
    const [, folder, holds = ""] = /^\| `(\w+\/)` \|(.*)$/.exec(line) ?? [];
    return folder ? bare(holds).map((name) => `src/${folder}${name}`) : [];
  });
  assert.ok(inRows.length > 0);
  assert.deepEqual(
    inRows.filter((path) => !existsSync(join(cli, path))),
    [],
  );
  // Outside a row, a name with no folder says nothing of where it is, but for the table each folder has.
  const prose = map.split("\n").filter((line) => !line.startsWith("|"));
  assert.deepEqual(
    prose.flatMap(bare).filter((name) => name !== "commands.ts"),
    [],
  );
});
