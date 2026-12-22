import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { world } from "../world.ts";

const MANIFESTS: Record<string, string> = {
  "package.json": '{\n  "name": "shop",\n  "version": "1.2.0",\n  "dependencies": {\n    "left": "1.2.0"\n  }\n}\n',
  "package-lock.json":
    '{\n  "name": "shop",\n  "version": "1.2.0",\n  "lockfileVersion": 3,\n  "packages": {\n    "": {\n      "name": "shop",\n      "version": "1.2.0"\n    }\n  }\n}\n',
  ".claude-plugin/plugin.json": '{\n    "name": "shop",\n    "version": "1.2.0",\n    "keywords": ["a", "b"]\n}\n',
  ".claude-plugin/marketplace.json": `${JSON.stringify(
    {
      name: "acme",
      metadata: { version: "9.9.9" },
      plugins: [
        { name: "shop", source: "./", version: "1.2.0" },
        { name: "other", source: "./other", version: "1.2.0" },
      ],
    },
    null,
    4,
  )}\n`,
  "pyproject.toml": '[build-system]\nversion = "1.2.0"\n\n[project] # ours\nname = "shop"\nversion = "1.2.0" # now\n',
  "old/pyproject.toml": '[tool.poetry]\nname = "shop"\nversion = "1.2.0"\n\n[tool.other]\nversion = "1.2.0"\n',
  "rust/Cargo.toml": '[package]\nname = "till"\nversion = "1.2.0"\n\n[dependencies]\nserde = "1.2.0"\n',
  "rust/Cargo.lock":
    'version = 4\n\n[[package]]\nname = "serde"\nversion = "1.2.0"\n\n[[package]]\nname = "till"\nversion = "1.2.0"\n',
};

function shop(files: Record<string, string>, tag: string | null = "v1.2.0") {
  const w = world();
  for (const [path, text] of Object.entries(files)) w.write(path, text);
  w.commit("chore: Set it up");
  if (tag) w.git(["tag", "-a", tag, "-m", tag]);
  const set = (version: string) => {
    const { status, stdout, stderr } = w.wbc(["release", "version", version]);
    return status ? `${status}: ${stderr.trimEnd()}` : stdout.trimEnd();
  };
  /** What changed, a `-` and a `+` line for each. */
  const changed = (path: string) =>
    w
      .git(["diff", "-U0", "--", path])
      .split("\n")
      .filter((line) => /^[-+](?![-+])/.test(line))
      .map((line) => line.trim());
  return { ...w, set, changed };
}

test("each manifest gets the version where it's the project's own, and the lockfile that mirrors it", () => {
  const w = shop({ ...MANIFESTS, "README.md": "# Shop 1.2.0\n", "CHANGELOG.md": "## 1.2.0\n", "x.lock": "1.2.0\n" });
  assert.deepEqual(w.set("v1.3.0").split("\n").sort(), [
    ".claude-plugin/marketplace.json",
    ".claude-plugin/plugin.json",
    "check: README.md:1:# Shop 1.2.0",
    "old/pyproject.toml",
    "package-lock.json",
    "package.json",
    "pyproject.toml",
    "rust/Cargo.lock",
    "rust/Cargo.toml",
  ]);
  const one = (before: string) => [`-${before}`, `+${before.replace("1.2.0", "1.3.0")}`];
  assert.deepEqual(w.changed("package.json").slice(0, 2), one('  "version": "1.2.0",'));
  assert.equal(JSON.parse(w.read(join(w.repo, "package.json"))).dependencies.left, "1.2.0");
  assert.equal(JSON.parse(w.read(join(w.repo, "package-lock.json"))).packages[""].version, "1.3.0");
  assert.deepEqual(w.changed(".claude-plugin/plugin.json"), one('    "version": "1.2.0",'));
  assert.deepEqual(w.changed(".claude-plugin/marketplace.json"), one('            "version": "1.2.0"'));
  assert.deepEqual(w.changed("pyproject.toml"), one('version = "1.2.0" # now'));
  assert.deepEqual(w.changed("old/pyproject.toml"), one('version = "1.2.0"'));
  assert.deepEqual(w.changed("rust/Cargo.toml"), one('version = "1.2.0"'));
  assert.match(
    w.read(join(w.repo, "rust/Cargo.lock")),
    /"serde"\nversion = "1\.2\.0"\n\n.*\n.*"till"\nversion = "1\.3\.0"/,
  );
});

test("a manifest at another version stops it before anything is written, by name", () => {
  const w = shop({ ...MANIFESTS, "rust/Cargo.toml": '[package]\nname = "till"\nversion = "3.0.0"\n' });
  assert.equal(
    w.set("1.3.0"),
    "1: not the last release's version (1.2.0), so nothing was set:\n  rust/Cargo.toml holds 3.0.0",
  );
  assert.equal(w.git(["status", "--porcelain"]), "");
});

test("a first release sets whatever is there, and a repo with no version file has nothing to set", () => {
  const w = shop({ "deno.json": '{ "version": "0.0.0" }\n', "app/jsr.json": '{ "name": "x" }\n' }, null);
  assert.equal(w.set("0.1.0"), "deno.json");
  assert.equal(w.read(join(w.repo, "deno.json")), '{ "version": "0.1.0" }\n');
  assert.equal(shop({ "notes.txt": "nothing\n" }).set("1.3.0"), "no file here holds the project's version");
});
