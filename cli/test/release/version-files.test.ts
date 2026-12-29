import assert from "node:assert/strict";
import { chmodSync, existsSync, lstatSync, mkdirSync } from "node:fs";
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
  const text = (path: string) => w.read(join(w.repo, path));
  return { ...w, set, changed, text };
}
const json = (value: unknown, indent: string | number = 2) => `${JSON.stringify(value, null, indent)}\n`;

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

/** Each file as it's written, `1.2.0>` where the version is one to set. */
function sets(files: Record<string, string>, to = "1.3.0") {
  const w = shop(
    Object.fromEntries(Object.entries(files).map(([path, text]) => [path, text.replaceAll("1.2.0>", "1.2.0")])),
  );
  const said = w
    .set(to)
    .split("\n")
    .filter((line) => !line.startsWith("check: "))
    .sort();
  for (const [path, text] of Object.entries(files)) assert.equal(w.text(path), text.replaceAll("1.2.0>", to), path);
  assert.deepEqual(
    said,
    Object.keys(files)
      .filter((path) => files[path]?.includes("1.2.0>"))
      .sort(),
  );
  assert.equal(w.git(["status", "--porcelain"]).split("\n").length, said.length);
}

test("npm's own version scripts never run, and nothing is installed", () => {
  const scripts = Object.fromEntries(
    ["preversion", "version", "postversion"].map((name) => [name, "echo x >> ran.txt"]),
  );
  const w = shop({
    "package.json": json({ name: "shop", version: "1.2.0", scripts, dependencies: { left: "^9.9.9" } }),
  });
  assert.equal(w.set("1.3.0"), "package.json");
  assert.deepEqual([existsSync(join(w.repo, "ran.txt")), existsSync(join(w.repo, "node_modules"))], [false, false]);
});

test("a workspace's packages, their needs of each other and the one lockfile at its root all move together", () => {
  const needs = { "@shop/a": "^1.2.0>", "@shop/c": "1.2.0", left: "^1.2.0" };
  const b = { name: "@shop/b", version: "1.2.0>", dependencies: needs, peerDependencies: { "@shop/a": ">=1.0.0 <3" } };
  const root = { name: "shop", workspaces: ["packages/*"], devDependencies: { "@shop/a": "~1.2.0>" } };
  const manifests = {
    "package.json": json({ private: true, ...root }),
    "packages/a/package.json": json({ name: "@shop/a", version: "1.2.0>" }, "\t"),
    "packages/b/package.json": json(b),
  };
  const members = { "packages/a": { name: "@shop/a", version: "1.2.0>" }, "packages/b": b };
  sets(
    {
      ...manifests,
      "package-lock.json": json({
        ...{ name: "shop", lockfileVersion: 3, requires: true },
        packages: {
          "": root,
          "node_modules/@shop/a": { resolved: "packages/a", link: true },
          "node_modules/left": { version: "1.2.0", dependencies: { "@shop/a": "^1.2.0" } },
          ...members,
        },
      }),
      // One of its own, which gets the packages from the registry.
      "example/package.json": json({ dependencies: { "@shop/a": "^1.2.0" } }),
      "example/package-lock.json": json({ packages: { "": { dependencies: { "@shop/a": "^1.2.0" } } } }),
    },
    "2.0.0",
  );
  sets({
    ...manifests,
    "bun.lock": json({ workspaces: { "": root, ...members }, packages: { left: ["left@1.2.0", ""] } }),
  });
});

test("the version a package's lockfile says of it is set, whichever kind and age it is", () => {
  const own = { name: "shop", version: "1.2.0>" };
  sets({
    "package.json": json(own),
    "npm-shrinkwrap.json": json({
      ...own,
      lockfileVersion: 2,
      packages: { "": own },
      dependencies: { a: { version: "1.2.0" } },
    }),
    "old/package.json": json(own),
    "old/package-lock.json": json({ ...own, lockfileVersion: 1, dependencies: { a: { version: "1.2.0" } } }),
  });
});

test("pnpm's and Yarn's lockfiles follow a need that names the version, and any other need stays", () => {
  const files = (name: string, lock: string) => ({
    "a/package.json": json({ name: "@shop/a", version: "1.2.0>" }),
    "b/package.json": json({ dependencies: { "@shop/a": "workspace:~1.2.0>" } }),
    "c/package.json": json({ dependencies: { "@shop/a": "workspace:*" } }),
    [name]: lock,
  });
  sets(
    files(
      "pnpm-lock.yaml",
      "importers:\n\n  b:\n    dependencies:\n      '@shop/a':\n        specifier: workspace:~1.2.0>\n        version: link:../a\n\npackages:\n\n  left@1.2.0:\n",
    ),
  );
  sets(
    files(
      "yarn.lock",
      '"@shop/a@workspace:*, @shop/a@workspace:a, @shop/a@workspace:~1.2.0>":\n  version: 0.0.0-use.local\n\n"b@workspace:b":\n  version: 0.0.0-use.local\n  dependencies:\n    "@shop/a": "workspace:~1.2.0>"\n\n"left@npm:^1.2.0":\n  version: 1.2.0\n',
    ),
  );
});

test("a need met by a copy from the registry stays, and is pointed out", () => {
  const files = {
    "a/package.json": json({ name: "@shop/a", version: "1.2.0>" }),
    "b/package.json": json({ dependencies: { "@shop/a": "^1.2.0" } }),
  };
  sets({
    ...files,
    "pnpm-lock.yaml":
      "importers:\n\n  b:\n    dependencies:\n      '@shop/a':\n        specifier: ^1.2.0\n        version: 1.2.0\n",
  });
  sets({
    ...files,
    "yarn.lock": '"@shop/a@^1.2.0":\n  version "1.2.0"\n  resolved "https://registry.yarnpkg.com/a-1.2.0.tgz"\n',
  });
  const b = { dependencies: { "@shop/a": "^1.2.0" } };
  const bought = { version: "1.2.0", resolved: "https://registry.npmjs.org/@shop/a/-/a-1.2.0.tgz" };
  sets({ ...files, "package-lock.json": json({ packages: { b, "node_modules/@shop/a": bought } }) });
  sets({ ...files, "bun.lock": json({ workspaces: { b }, packages: { "@shop/a": ["@shop/a@1.2.0", ""] } }) });
});

test("a file that was set isn't pointed out, and any other goes by its own name, whatever that is", () => {
  const folders = ["café", 'a "b"', "a\\b"];
  const own = json({ name: "shop", version: "1.2.0", dependencies: { left: "1.2.0" } });
  const files = folders.flatMap((folder) => [
    [`${folder}/package.json`, own],
    [`${folder}/README.md`, "# Shop\n\nNow at 1.2.0: new\n"],
  ]);
  const said = shop({ ...Object.fromEntries(files), "shot.png": "\0 1.2.0\n" })
    .set("1.3.0")
    .split("\n");
  const notes = folders.map((folder) => `check: ${folder}/README.md:3:Now at 1.2.0: new`);
  const set = folders.map((folder) => `${folder}/package.json`);
  assert.deepEqual(said.sort(), [...set, ...notes, "check: Binary file shot.png matches"].sort());
});

test("a submodule's lines are another project's, even when git is set to look in them", () => {
  const w = shop({ "package.json": json({ name: "shop", version: "1.2.0" }) }, null);
  const lib = join(w.top, "lib");
  mkdirSync(lib);
  w.git(["init", "-q"], lib);
  w.write("README.md", "lib 1.2.0\n", lib);
  w.commit("docs: Say what it is", lib);
  w.git(["-c", "protocol.file.allow=always", "submodule", "--quiet", "add", lib, "lib"]);
  w.commit("chore: Use the library");
  w.git(["tag", "-a", "v1.2.0", "-m", "v1.2.0"]);
  w.git(["config", "submodule.recurse", "true"]);
  assert.equal(w.set("1.3.0"), "package.json");
});

test("a Python package's pinned need of another here is pointed out", () => {
  const w = shop({
    "pyproject.toml":
      '[project]\nname = "shop"\nversion = "1.2.0"\ndependencies = ["Shop_Core==1.2.0", "left==1.2.0"]\n',
    "core/pyproject.toml": '[project]\nname = "shop-core"\nversion = "1.2.0"\n',
  });
  assert.match(w.set("1.3.0"), /^check: pyproject\.toml:4:dependencies = \["Shop_Core==1\.2\.0"/m);
  assert.doesNotMatch(w.set("1.3.0"), /core\/pyproject\.toml:/);
});

test("a Cargo workspace moves whole: its own version, its crates', their needs of each other and its lockfile", () => {
  const entry = (name: string, version: string, more = "") =>
    `[[package]]\nname = "${name}"\nversion = "${version}"\n${more}\n`;
  sets({
    "Cargo.toml":
      '[workspace]\nmembers = ["crates/*"]\n\n[workspace.package]\nversion = "1.2.0>"\n\n[workspace.dependencies]\nserde = "1.2.0"\nshop-core = { path = "crates/core", version = "1.2.0>" }\n',
    "crates/core/Cargo.toml": '[package]\nname = "shop-core"\nversion.workspace = true\n',
    "crates/cli/Cargo.toml":
      '[package]\nname = \'shop-cli\'\nversion = \'1.2.0>\'\n\n[dependencies]\nserde = { version = "1.2.0" }\n\n[dependencies.core]\npackage = "shop-core"\npath = "../core"\nversion = "^1.2.0>"\n',
    "Cargo.lock": `version = 4\n\n${entry("serde", "1.2.0", 'source = "registry+https://x"\n')}${entry("shop-cli", "1.2.0>", 'dependencies = [\n "serde",\n "shop-core 1.2.0>",\n]\n')}${entry("shop-core", "0.9.0", 'source = "registry+https://x"\n')}${entry("shop-core", "1.2.0>")}`,
  });
});

test("a Python project's uv lockfile follows it, however its name is written", () => {
  sets({
    "pyproject.toml":
      '[project]\nname = "Shop.Till"\nclassifiers = [\n  "a"\n]\nmatrix = [\n  ["b"]\n]\nversion = "1.2.0>"\n',
    "uv.lock":
      'version = 1\n\n[[package]]\nname = "left"\nversion = "1.2.0"\nsource = { registry = "https://x" }\n\n[[package]]\nname = "shop-till"\nversion = "1.2.0>"\nsource = { virtual = "." }\n',
  });
});

test("only the project's own version changes in a file, which keeps its layout, comments and line ends", () => {
  sets({
    "composer.json": '{\n  "config": { "version": "1.2.0" },\n  "version": "1.2.0>"\n}\n',
    "deno.json": '{\n  // "version": "1.2.0"\n  "version": "1.2.0>",\n}\n',
    ".claude-plugin/marketplace.json":
      '{\n\t"name": "m",\n\t"plugins": [\n\t\t{ "name": "shop", "source": "./", "version": "1.2.0>", "tags": ["a", "b"] }\n\t]\n}',
    "win/package.json": '{\r\n  "name": "shop",\r\n  "version": "1.2.0>"\r\n}\r\n',
    "pyproject.toml": '[project]\ndescription = """\n[project]\nversion = "1.2.0"\n"""\nversion = "1.2.0>"\n',
  });
});

test("a version file that's a link is set where it leads, and that's the file named", () => {
  const w = world();
  w.write("plugin/manifest.json", json({ version: "1.2.0" }));
  w.sh("mkdir .claude-plugin && ln -s ../plugin/manifest.json .claude-plugin/plugin.json");
  w.commit("chore: Set it up");
  w.git(["tag", "v1.2.0"]);
  assert.equal(w.wbc(["release", "version", "1.3.0"]).stdout.trim(), "plugin/manifest.json");
  assert.equal(w.read(join(w.repo, "plugin/manifest.json")), json({ version: "1.3.0" }));
  assert.equal(lstatSync(join(w.repo, ".claude-plugin/plugin.json")).isSymbolicLink(), true);
});

test("a file that can't be written puts back the ones that were", () => {
  const w = shop({ "a/package.json": json({ version: "1.2.0" }), "b/package.json": json({ version: "1.2.0" }) });
  chmodSync(join(w.repo, "b"), 0o555);
  const said = w.set("1.3.0");
  chmodSync(join(w.repo, "b"), 0o755);
  assert.match(said, /^1: couldn't write b\/package\.json, so nothing was set: /);
  assert.equal(w.git(["status", "--porcelain"]), "");
});

test("a package's need of its own last release stays", () => {
  const w = world();
  const own = { name: "shop", version: "1.2.0", devDependencies: { shop: "^1.2.0" } };
  w.write("package.json", JSON.stringify(own));
  w.commit("chore: Set it up");
  w.git(["tag", "v1.2.0"]);
  w.wbc(["release", "version", "1.3.0"]);
  assert.equal(JSON.parse(w.read(join(w.repo, "package.json"))).devDependencies.shop, "^1.2.0");
});

test("a published copy in pnpm's lockfile stays as it is", () => {
  const w = world();
  const lock = `packages:

  core@1.2.0:
    resolution: {integrity: sha512-x}

  plugin@3.0.0:
    resolution: {integrity: sha512-y}
    peerDependencies:
      core: ^1.2.0
`;
  w.write("package.json", JSON.stringify({ name: "core", version: "1.2.0", devDependencies: { plugin: "3.0.0" } }));
  w.write("pnpm-lock.yaml", lock);
  w.commit("chore: Set it up");
  w.git(["tag", "v1.2.0"]);
  w.wbc(["release", "version", "1.3.0"]);
  assert.equal(w.read(join(w.repo, "pnpm-lock.yaml")), lock);
});

test("a linked crate with a need here gets its version", () => {
  const w = world();
  w.write(
    "shared/core.toml",
    '[package]\nname = "cli"\nversion = "1.2.0"\n\n[dependencies]\ncore = { path = "../core", version = "1.2.0" }\n',
  );
  w.write("core/Cargo.toml", '[package]\nname = "core"\nversion = "1.2.0"\n');
  w.sh("mkdir cli && ln -s ../shared/core.toml cli/Cargo.toml");
  w.commit("chore: Set it up");
  w.git(["tag", "v1.2.0"]);
  w.wbc(["release", "version", "1.3.0"]);
  assert.match(w.read(join(w.repo, "shared/core.toml")), /name = "cli"\nversion = "1\.3\.0"/);
});

test("a pinned need of a package here is moved or pointed out", () => {
  const w = world();
  w.write(
    "pyproject.toml",
    '[project]\nname = "shop"\nversion = "1.2.0"\ndependencies = ["shop-core==1.2.0"]\n\n[tool.uv.workspace]\nmembers = ["core"]\n',
  );
  w.write("core/pyproject.toml", '[project]\nname = "shop-core"\nversion = "1.2.0"\n');
  w.commit("chore: Set it up");
  w.git(["tag", "v1.2.0"]);
  assert.match(w.wbc(["release", "version", "1.3.0"]).stdout, /check: pyproject\.toml/);
});

test("a crate's version is set in each lockfile that has it", () => {
  const w = world();
  const entry = (name: string) => `[[package]]\nname = "${name}"\nversion = "1.2.0"\n`;
  w.write("Cargo.toml", '[package]\nname = "shop"\nversion = "1.2.0"\n');
  w.write("Cargo.lock", `version = 4\n\n${entry("shop")}`);
  w.write(
    "py/Cargo.toml",
    '[package]\nname = "shop-py"\nversion = "1.2.0"\n\n[dependencies.shop]\npath = ".."\n\n[workspace]\n',
  );
  w.write("py/Cargo.lock", `version = 4\n\n${entry("shop")}\n${entry("shop-py")}`);
  w.commit("chore: Set it up");
  w.git(["tag", "v1.2.0"]);
  w.wbc(["release", "version", "1.3.0"]);
  assert.doesNotMatch(w.read(join(w.repo, "py/Cargo.lock")), /1\.2\.0/);
});
