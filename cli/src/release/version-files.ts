import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { askEach, git, topOf } from "../git.ts";
import { Refused, writeWhole } from "../shell.ts";
import { lastTag, versionIn } from "./release.ts";
import { type Held, stringsIn, withStrings } from "./strings.ts";

// The files that hold a project's version, and how each kind says it. No package manager is asked to set it: one runs the
// project's own scripts as it does, and they may push or publish.

/** Of the strings a kind of file holds, those that are the project's own version. */
type Kind = (all: Held[]) => Held[];
const at =
  (...places: string[]): Kind =>
  (all) =>
    all.filter(({ keys, value }) => value && places.includes(keys.join(".")));

/** A marketplace's entries for this repo's own plugin; another plugin's is left as it is. */
const marketplace: Kind = (all) => {
  const own = all.filter(({ keys, value }) => /^plugins\.\d+\.source$/.test(keys.join(".")) && /^\.\/?$/.test(value));
  return at(...own.map(({ keys }) => `plugins.${keys[1]}.version`))(all);
};

const KINDS: Record<string, Kind> = {
  "package.json": at("version"),
  "plugin.json": at("version"),
  "composer.json": at("version"),
  "deno.json": at("version"),
  "jsr.json": at("version"),
  "marketplace.json": marketplace,
  "pyproject.toml": at("project.version", "tool.poetry.version"),
  "Cargo.toml": at("package.version", "workspace.package.version"),
};
const isToml = (path: string) => path.endsWith(".toml");
/** A name as Python's tools compare it: `Shop.Till` is `shop-till`. */
const plain = (name: string) => name.toLowerCase().replaceAll(/[-_.]+/g, "-");
const escaped = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The repo's tracked files, and what each will say: written together once all of it is worked out. */
class Files {
  readonly top: string;
  readonly tracked: Set<string>;
  readonly #before = new Map<string, string>();
  readonly #after = new Map<string, string>();

  constructor(top: string) {
    this.top = top;
    this.tracked = new Set(askEach(["ls-files", "-z"], top));
  }

  text(path: string): string {
    const now = this.#after.get(path) ?? this.#before.get(path) ?? readFileSync(join(this.top, path), "utf8");
    if (!this.#before.has(path)) this.#before.set(path, now);
    return now;
  }

  /** Where a file is, a link seen through; nothing outside the repo. */
  real(path: string): string | undefined {
    const at = relative(realpathSync(this.top), realpathSync(join(this.top, path)));
    return at.startsWith("..") ? undefined : at;
  }

  change(path: string, edit: (text: string) => string): void {
    this.#after.set(path, edit(this.text(path)));
  }

  /** Those that say something else now. */
  changed(): string[] {
    return [...this.#after].flatMap(([path, text]) => (text === this.#before.get(path) ? [] : [path]));
  }

  /** Writes each, or puts back those it wrote when one can't be. */
  write(): void {
    const done: string[] = [];
    for (const path of this.changed())
      try {
        writeWhole(join(this.top, path), this.text(path));
        done.push(path);
      } catch (error) {
        for (const each of done) writeWhole(join(this.top, each), this.#before.get(each) ?? "");
        throw new Refused(
          `couldn't write ${path}, so nothing was set: ${error instanceof Error ? error.message : error}`,
        );
      }
  }

  /** The first of these there is, looked for beside a file, then in each folder above it. */
  above(path: string, names: string[]): string | undefined {
    for (let folder = dirname(path); ; folder = dirname(folder)) {
      const found = names.map((name) => join(folder, name)).find((each) => this.tracked.has(each));
      if (found || folder === ".") return found;
    }
  }
}

/** A manifest that holds the project's version, where it is when it's a link. */
type Manifest = { path: string; kind: Kind; held: Held[] };
/** A package here: its manifest, where that is when it's a link, its name, and the version it had, if it's one to set. */
type Package = { path: string; file: string; name: string | undefined; from: string | undefined };

/** What a need asks for, once the version it names has moved; nothing when it asks for anything else. */
const moved = (range: string, from: string, to: string): string | undefined =>
  new RegExp(String.raw`^(?:workspace:)?(?:[~^=]|>=)?\s*v?${escaped(from)}$`).test(range)
    ? range.slice(0, -from.length) + to
    : undefined;

const LOCKS = ["npm-shrinkwrap.json", "package-lock.json", "bun.lock", "pnpm-lock.yaml", "yarn.lock"];
/** Where a pnpm or Yarn lockfile says a need of a package, and what follows is that need. */
const needIn = (name: string, value: string) =>
  String.raw`(?<![\w@/.-])(${escaped(name)}(?:@|['"]?:\s+(?:specifier:\s+)?)['"]?(?:npm:)?)${escaped(value)}(?=['",:\s]|$)`;
const isYaml = (lock: string) => /^(?:pnpm|yarn)/.test(basename(lock));
const isPnpm = (lock: string) => basename(lock).startsWith("pnpm");
/** The entries of a Yarn lockfile, and which are of a package here; any other is of a copy from the registry. */
const entriesOf = (text: string): string[] => text.match(/^\S.*\n(?: .*\n?)+/gm) ?? [];
const isHere = (entry: string) => entry.includes("0.0.0-use.local");
/** The parts of either that are of the packages here. */
const ownParts = (lock: string, text: string): string[] =>
  isPnpm(lock) ? (/^importers:\n(?:(?: .*)?\n)*/m.exec(text) ?? []) : entriesOf(text).filter(isHere);
/** Whether a need is met by a copy from the registry, which has no version still to come. */
function isBought(lock: string, text: string, name: string, value: string): boolean {
  if (!isYaml(lock)) {
    // npm's says where it's from, and bun's what it is.
    const places = [
      ["packages", `node_modules/${name}`, "resolved"],
      ["packages", name, "0"],
    ].map((keys) => keys.join("\0"));
    const said = stringsIn(text, false).filter(({ keys }) => places.includes(keys.join("\0")));
    return said.some(
      ({ value }) => /^https?:/.test(value) || (value.startsWith(`${name}@`) && !value.includes("@workspace:")),
    );
  }
  const need = needIn(name, value);
  if (isPnpm(lock)) return new RegExp(`${need}['"]?\\s+version: (?!link:)`).test(text);
  const isAsked = new RegExp(`^.*${need}`);
  return entriesOf(text).some((entry) => !isHere(entry) && isAsked.test(entry));
}

/** The needs JavaScript packages here have of each other, where one lockfile holds both, and what the lockfile says. */
function setNode(files: Files, packages: Package[], to: string): void {
  const all = packages.map((each) => ({ ...each, lock: files.above(each.path, LOCKS) }));
  for (const lock of new Set(all.map((each) => each.lock))) {
    const own = all.filter((each) => each.lock === lock);
    const before = lock ? files.text(lock) : "";
    const needs = new Map<string, { name: string; value: string; now: string }>();
    /** What a package's part of either file says once it's set. */
    const anew = (of: Package, keys: string[], value: string) => {
      const [group = "", name = ""] = keys;
      if (keys.length === 1) return group === "version" && of.from ? to : undefined;
      // Its own last release, which it may build itself with, stays.
      const need = own.find((each) => each !== of && each.name === name);
      if (keys.length !== 2 || !/dependencies$/i.test(group) || !need?.from) return undefined;
      const now = moved(value, need.from, to);
      if (now === undefined || (lock && isBought(lock, before, name, value))) return undefined;
      needs.set(`${name}@${value}`, { name, value, now });
      return now;
    };
    for (const each of own)
      files.change(each.file, (text) => withStrings(text, false, ({ keys, value }) => anew(each, keys, value)));
    if (!lock) continue;
    if (isYaml(lock)) {
      for (const { name, value, now } of needs.values())
        for (const part of ownParts(lock, files.text(lock))) {
          const set = part.replaceAll(new RegExp(needIn(name, value), "g"), (_, asks: string) => asks + now);
          files.change(lock, (text) => text.replace(part, () => set));
        }
      continue;
    }
    const members = new Map(own.map((each) => [relative(dirname(lock), dirname(each.path)), each]));
    files.change(lock, (text) =>
      withStrings(text, false, ({ keys, value }) => {
        const [list = "", member = "", ...rest] = keys;
        const beside = members.get("");
        if (keys.length === 1) return beside && list === "version" ? anew(beside, keys, value) : undefined;
        const each = /^(?:packages|workspaces)$/.test(list) ? members.get(member) : undefined;
        return each && anew(each, rest, value);
      }),
    );
  }
}

/** A package's entry in each lockfile of Cargo's or uv's that has it by its folder; one from elsewhere is left alone. */
function setLocked(files: Files, lock: "Cargo.lock" | "uv.lock", name: string, from: string, to: string): void {
  const entry = new RegExp(
    `(name = "${escaped(name)}"\\r?\\nversion = ")${escaped(from)}"(?!\\r?\\nsource = (?:"|\\{ (?:registry|git|url) ))`,
  );
  for (const path of files.tracked)
    if (basename(path) === lock && existsSync(join(files.top, path)) && entry.test(files.text(path)))
      files.change(path, (text) =>
        text
          .replace(entry, (_, before: string) => `${before}${to}"`)
          // Where there's another of its name, what needs it says which.
          .replaceAll(`"${name} ${from}"`, `"${name} ${to}"`),
      );
}

/** The needs crates here have of each other by path, and what their lockfile says of each. */
function setRust(files: Files, packages: Package[], to: string): void {
  for (const { file } of packages)
    files.change(file, (text) =>
      withStrings(text, true, ({ keys, value }, all) => {
        if (keys.at(-1) !== "version" || !/dependencies$/.test(keys.at(-3) ?? "")) return undefined;
        const beside = (key: string) =>
          all.find((each) => each.keys.join("\0") === [...keys.slice(0, -1), key].join("\0"))?.value;
        const need = packages.find(({ name }) => name === (beside("package") ?? keys.at(-2)));
        return beside("path") && need?.from ? moved(value, need.from, to) : undefined;
      }),
    );
  for (const { name, from } of packages) if (name && from) setLocked(files, "Cargo.lock", name, from, to);
}

/** Every package here whose manifest has a name, with where its name and version are in one. */
function packagesIn(files: Files, manifest: string, named: string[], versioned: string): Package[] {
  return [...files.tracked]
    .filter((path) => basename(path) === manifest && existsSync(join(files.top, path)))
    .flatMap((path) => {
      const file = files.real(path);
      if (file === undefined) return [];
      const all = stringsIn(files.text(file), isToml(path));
      const from = at(versioned)(all)[0]?.value;
      return { path, file, name: at(...named)(all)[0]?.value, from };
    });
}

/** A crate may take its version from its workspace. */
function crates(files: Files): Package[] {
  const spaces = packagesIn(files, "Cargo.toml", [], "workspace.package.version").filter(({ from }) => from);
  const inherits = /^\s*version(?:\.workspace\s*=|\s*=\s*\{\s*workspace\s*=)\s*true/m;
  return packagesIn(files, "Cargo.toml", ["package.name"], "package.version").map((each) => {
    if (each.from || !inherits.test(files.text(each.file))) return each;
    const over = spaces.filter(({ path }) => !relative(dirname(path), each.path).startsWith(".."));
    return { ...each, from: over.sort((a, b) => b.path.length - a.path.length)[0]?.from };
  });
}

/** Each file whose version was set, then each line left to judge, for a release the user finishes by hand. */
export function versionSaid(cwd: string, given: string): string {
  const { files, checks } = setVersion(cwd, given);
  return [...(files.length ? files : [NO_FILES]), ...checks].join("\n");
}
export const NO_FILES = "no file here holds the project's version";

/** Whether setting the version could change a file, going by its name. */
export const mayHoldVersion = (path: string): boolean =>
  basename(path) in KINDS || [...LOCKS, "Cargo.lock", "uv.lock"].includes(basename(path));

/**
 * Sets the project's version in each tracked file that holds it, hidden folders and lockfiles included, and gives each
 * from the repo's top; then each other line that still says the last one, a README's say, for whoever asked to judge.
 * Refused before anything is written when a file holds another version than the last release's: overwriting it would
 * hide which was right.
 */
export function setVersion(cwd: string, given: string): { files: string[]; checks: string[] } {
  const to = versionIn(given);
  const top = topOf(cwd);
  const files = new Files(top);
  const tag = lastTag(top, "HEAD");
  const last = tag && versionIn(tag);
  const manifests = new Map<string, Manifest>();
  for (const each of files.tracked) {
    const kind = KINDS[basename(each)];
    if (!kind || !existsSync(join(top, each))) continue;
    const path = files.real(each);
    const held = path === undefined ? [] : kind(stringsIn(files.text(path), isToml(path)));
    if (path !== undefined && held.length) manifests.set(path, { path, kind, held });
  }
  const off = [...manifests.values()].flatMap(({ path, held }) =>
    held.flatMap(({ value }) => (last && value !== last ? [`  ${path} holds ${value}`] : [])),
  );
  if (off.length) throw new Refused(`not the last release's version (${last}), so nothing was set:\n${off.join("\n")}`);

  const [node, rust] = [packagesIn(files, "package.json", ["name"], "version"), crates(files)];
  const python = packagesIn(files, "pyproject.toml", ["project.name"], "project.version");
  for (const { path, held } of manifests.values())
    files.change(path, (text) =>
      withStrings(text, isToml(path), (each) => (held.some((own) => own.at === each.at) ? to : undefined)),
    );
  setNode(files, node, to);
  setRust(files, rust, to);
  for (const { name, from } of python) if (name && from) setLocked(files, "uv.lock", plain(name), from, to);
  files.write();

  const changed = [...new Set([...manifests.keys(), ...files.changed()])];
  const but = ["CHANGELOG.md", "*.lock", "*-lock.json", "*-lock.yaml", "*npm-shrinkwrap.json", "*.lockb"];
  // `<path>`, its line's number and the line, between NULs; a binary file's is a sentence with none.
  const grep = ["grep", "-n", "-z", "-F", "--no-recurse-submodules"];
  const hits = last
    ? git([...grep, "-e", last, "--", ".", ...but.map((each) => `:!${each}`)], top)
        .out.split("\n")
        .filter(Boolean)
    : [];
  // What a file that was set still says of it is another project's, unless the line names another package here.
  const isLeft = (hit: string) => {
    const [path = "", , line = ""] = hit.split("\0");
    const names = [...node, ...rust, ...python].flatMap(({ file, name }) => (name && file !== path ? plain(name) : []));
    const said = names.some((name) => new RegExp(`(?<![\\w-])${escaped(name)}(?![\\w-])`).test(plain(line)));
    return !changed.includes(path) || said;
  };
  return { files: changed, checks: hits.filter(isLeft).map((hit) => `check: ${hit.replaceAll("\0", ":")}`) };
}
