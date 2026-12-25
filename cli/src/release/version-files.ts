import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { ask, git, Refused, writeWhole } from "../shell.ts";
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
const escaped = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The repo's tracked files, and what each will say: written together once all of it is worked out. */
class Files {
  readonly top: string;
  readonly tracked: Set<string>;
  readonly #before = new Map<string, string>();
  readonly #after = new Map<string, string>();

  constructor(top: string) {
    this.top = top;
    const paths = ask(["ls-files", "-z"], top).split("\0").filter(Boolean);
    this.tracked = new Set(paths);
  }

  text(path: string): string {
    const now = this.#after.get(path) ?? this.#before.get(path) ?? readFileSync(join(this.top, path), "utf8");
    if (!this.#before.has(path)) this.#before.set(path, now);
    return now;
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
/** A package here: its name, and the version it had, when it's one that's set. */
type Package = { path: string; name: string | undefined; from: string | undefined };

/** What a need asks for, once the version it names has moved; nothing when it asks for anything else. */
const RANGE = String.raw`(?:workspace:)?(?:[~^=]|>=)?\s*v?`;
const moved = (range: string, from: string, to: string): string | undefined =>
  new RegExp(`^${RANGE}${escaped(from)}$`).test(range) ? range.slice(0, -from.length) + to : undefined;

const LOCKS = ["npm-shrinkwrap.json", "package-lock.json", "bun.lock", "pnpm-lock.yaml", "yarn.lock"];
/** The needs JavaScript packages here have of each other, where one lockfile holds both, and what the lockfile says. */
function setNode(files: Files, packages: Package[], to: string): void {
  const all = packages.map((each) => ({ ...each, lock: files.above(each.path, LOCKS) }));
  for (const lock of new Set(all.map((each) => each.lock))) {
    const own = all.filter((each) => each.lock === lock);
    /** What a package's part of either file says once it's set. */
    const anew = ({ from }: Package, keys: string[], value: string) => {
      const [group = "", name] = keys;
      if (keys.length === 1) return group === "version" && from ? to : undefined;
      const need = own.find((each) => each.name === name);
      return keys.length === 2 && /dependencies$/i.test(group) && need?.from ? moved(value, need.from, to) : undefined;
    };
    for (const each of own)
      files.change(each.path, (text) => withStrings(text, false, ({ keys, value }) => anew(each, keys, value)));
    if (!lock) continue;
    if (/^(?:pnpm|yarn)/.test(basename(lock))) {
      for (const { name, from } of own)
        if (name && from) {
          const need = `${escaped(name)}(?:@|['"]?:\\s+(?:specifier:\\s+)?)['"]?(?:npm:)?${RANGE}`;
          const said = new RegExp(`(?<![\\w@/.-])(${need})${escaped(from)}(?=['",:\\s]|$)`, "g");
          files.change(lock, (text) => text.replaceAll(said, (_, before: string) => before + to));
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

/** A package's entry in a lockfile of Cargo's or uv's, another of its name from a registry left alone. */
function setLocked(files: Files, lock: string | undefined, name: string, from: string, to: string): void {
  if (!lock) return;
  const entry = `(name = "${escaped(name)}"\\r?\\nversion = ")${escaped(from)}"(?!\\r?\\nsource = (?:"|\\{ registry))`;
  files.change(lock, (text) =>
    text
      .replace(new RegExp(entry), (_, before: string) => `${before}${to}"`)
      // Where there's another of its name, what needs it says which.
      .replaceAll(`"${name} ${from}"`, `"${name} ${to}"`),
  );
}

/** The needs crates here have of each other by path, and what their lockfile says of each. */
function setRust(files: Files, packages: Package[], to: string): void {
  for (const { path } of packages)
    files.change(path, (text) =>
      withStrings(text, true, ({ keys, value }, all) => {
        if (keys.at(-1) !== "version" || !/dependencies$/.test(keys.at(-3) ?? "")) return undefined;
        const beside = (key: string) =>
          all.find((each) => each.keys.join("\0") === [...keys.slice(0, -1), key].join("\0"))?.value;
        const need = packages.find(({ name }) => name === (beside("package") ?? keys.at(-2)));
        return beside("path") && need?.from ? moved(value, need.from, to) : undefined;
      }),
    );
  for (const { path, name, from } of packages)
    if (name && from) setLocked(files, files.above(path, ["Cargo.lock"]), name, from, to);
}

/** Every package here whose manifest has a name, with where its name and version are in one. */
function packagesIn(files: Files, manifest: string, named: string[], versioned: string): Package[] {
  return [...files.tracked]
    .filter((path) => basename(path) === manifest && existsSync(join(files.top, path)))
    .map((path) => {
      const all = stringsIn(files.text(path), isToml(path));
      const from = at(versioned)(all)[0]?.value;
      return { path, name: at(...named)(all)[0]?.value, from };
    });
}

/** A crate may take its version from its workspace. */
function crates(files: Files): Package[] {
  const spaces = packagesIn(files, "Cargo.toml", [], "workspace.package.version").filter(({ from }) => from);
  const inherits = /^\s*version(?:\.workspace\s*=|\s*=\s*\{\s*workspace\s*=)\s*true/m;
  return packagesIn(files, "Cargo.toml", ["package.name"], "package.version").map((each) => {
    if (each.from || !inherits.test(files.text(each.path))) return each;
    const over = spaces.filter(({ path }) => !relative(dirname(path), each.path).startsWith(".."));
    return { ...each, from: over.sort((a, b) => b.path.length - a.path.length)[0]?.from };
  });
}

/**
 * Sets the project's version in each tracked file that holds it, hidden folders and lockfiles included, and says each;
 * then each other line that still says the last one, a README's say, for whoever asked to judge. Refused before anything
 * is written when a file holds another version than the last release's: overwriting it would hide which was right.
 */
export function setVersion(cwd: string, given: string): string {
  const to = versionIn(given);
  const top = ask(["rev-parse", "--show-toplevel"], cwd);
  const files = new Files(top);
  const tag = lastTag(top, "HEAD");
  const last = tag && versionIn(tag);
  const manifests = new Map<string, Manifest>();
  for (const each of files.tracked) {
    const kind = KINDS[basename(each)];
    if (!kind || !existsSync(join(top, each))) continue;
    const path = relative(realpathSync(top), realpathSync(join(top, each)));
    const held = path.startsWith("..") ? [] : kind(stringsIn(files.text(path), isToml(path)));
    if (held.length) manifests.set(path, { path, kind, held });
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
  for (const { path, name, from } of python)
    if (name && from)
      setLocked(files, files.above(path, ["uv.lock"]), name.toLowerCase().replaceAll(/[-_.]+/g, "-"), from, to);
  files.write();

  const changed = [...new Set([...manifests.keys(), ...files.changed()])];
  const but = ["CHANGELOG.md", "*.lock", "*-lock.json", "*-lock.yaml", "*npm-shrinkwrap.json", "*.lockb"];
  const hits = last
    ? git(["grep", "-n", "-F", "-e", last, "--", ".", ...but.map((each) => `:!${each}`)], top)
        .out.split("\n")
        .filter(Boolean)
    : [];
  const others = hits.filter((hit) => !changed.includes(hit.slice(0, hit.indexOf(":")))).map((hit) => `check: ${hit}`);
  return [...(changed.length ? changed : ["no file here holds the project's version"]), ...others].join("\n");
}
