import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { ask, git, Refused, run, writeWhole } from "../shell.ts";
import { lastTag, versionIn } from "./release.ts";

// The files that hold a project's version, and how each kind says it.

type Kind = {
  /** The version it holds, when it's the project's own. */
  read: (text: string) => string | undefined;
  /** Sets it, and says each file that changed. */
  set: (top: string, path: string, from: string, to: string) => string[];
};

const SECTION = /^\s*\[+([^\]]+)\]+\s*(?:#.*)?$/;
const SAYS = /^\s*version\s*=\s*"([^"]*)"/;
/** The line of a TOML file that says its version, under the first of these sections that has one. */
function tomlLine(lines: string[], sections: string[]): number {
  let own = false;
  return lines.findIndex((line) => {
    const [, section] = SECTION.exec(line) ?? [];
    if (section !== undefined) own = sections.includes(section.trim());
    return own && SAYS.test(line);
  });
}

/** Rewrites a file by its lines. */
function change(top: string, path: string, edit: (lines: string[]) => string[]): void {
  const file = join(top, path);
  writeWhole(file, edit(readFileSync(file, "utf8").split("\n")).join("\n"));
}
const withLine = (lines: string[], at: number, from: string, to: string) =>
  lines.map((line, i) => (i === at ? line.replace(`"${from}"`, `"${to}"`) : line));

const toml = (...sections: string[]): Kind => ({
  read: (text) => {
    const lines = text.split("\n");
    return SAYS.exec(lines[tomlLine(lines, sections)] ?? "")?.[1];
  },
  set: (top, path, from, to) => {
    change(top, path, (lines) => withLine(lines, tomlLine(lines, sections), from, to));
    return [path];
  },
});

const cargo = toml("package");
/** Cargo's own, with its entry in the lockfile beside it. */
const CARGO: Kind = {
  ...cargo,
  set: (top, path, from, to) => {
    const said = cargo.set(top, path, from, to);
    const lock = join(dirname(path), "Cargo.lock");
    const text = readFileSync(join(top, path), "utf8");
    const [, name] = /^\s*\[package\](?:(?!^\s*\[)[\s\S])*?^\s*name\s*=\s*"([^"]*)"/m.exec(text) ?? [];
    if (!name || !existsSync(join(top, lock))) return said;
    let hit = false;
    change(top, lock, (lines) =>
      lines.map((line, i) => {
        if (line !== `version = "${from}"` || lines[i - 1] !== `name = "${name}"`) return line;
        hit = true;
        return `version = "${to}"`;
      }),
    );
    return hit ? [...said, lock] : said;
  },
};

type Manifest = { version?: unknown; plugins?: { source?: unknown; version?: unknown }[] };
const jsonIn = (text: string): Manifest => {
  try {
    return JSON.parse(text) ?? {};
  } catch {
    return {};
  }
};
const textOr = (value: unknown) => (typeof value === "string" ? value : undefined);

const JSON_FILE: Kind = {
  read: (text) => textOr(jsonIn(text).version),
  set: (top, path, from, to) => {
    // Its own is the first line that says it, and the rest of the file stays as it's laid out.
    change(top, path, (lines) =>
      withLine(
        lines,
        lines.findIndex((line) => line.includes('"version"') && line.includes(`"${from}"`)),
        from,
        to,
      ),
    );
    if (jsonIn(readFileSync(join(top, path), "utf8")).version !== to)
      throw new Refused(`couldn't set ${path}'s version`);
    return [path];
  },
};

/** A marketplace's entries for this repo's own plugin; another plugin's is left as it is. */
const own = ({ plugins }: Manifest) =>
  (plugins ?? []).filter(({ source, version }) => (source === "./" || source === ".") && typeof version === "string");
const MARKETPLACE: Kind = {
  read: (text) => textOr(own(jsonIn(text))[0]?.version),
  set: (top, path, _, to) => {
    change(top, path, (lines) => {
      const all = jsonIn(lines.join("\n"));
      for (const entry of own(all)) entry.version = to;
      const [indent = "  "] = lines.slice(1).flatMap((line) => /^ +(?=\S)/.exec(line)?.[0] ?? []);
      return `${JSON.stringify(all, null, indent)}\n`.split("\n");
    });
    return [path];
  },
};

/** npm sets its own, which changes the lockfile with it. */
const NPM: Kind = {
  ...JSON_FILE,
  set: (top, path, _, to) => {
    const folder = dirname(path);
    const { code, err } = run(
      "npm",
      ["version", to, "--no-git-tag-version", "--allow-same-version"],
      join(top, folder),
    );
    if (code === 127) throw new Refused(`${path} needs npm to set its version`);
    if (code) throw new Refused(`npm version failed in ${folder}: ${err.trim()}`);
    const lock = join(folder, "package-lock.json");
    return existsSync(join(top, lock)) ? [path, lock] : [path];
  },
};

const KINDS: Record<string, Kind> = {
  "package.json": NPM,
  "plugin.json": JSON_FILE,
  "composer.json": JSON_FILE,
  "deno.json": JSON_FILE,
  "jsr.json": JSON_FILE,
  "marketplace.json": MARKETPLACE,
  "pyproject.toml": toml("project", "tool.poetry"),
  "Cargo.toml": CARGO,
};

/**
 * Sets the project's version in each tracked file that holds it, hidden folders included, and says each; then each other
 * line that still says the last one, a README's say, for whoever asked to judge. Refused before anything is written when
 * a file holds another version than the last release's: overwriting it would hide which was right.
 */
export function setVersion(cwd: string, given: string): string {
  const to = versionIn(given);
  const top = ask(["rev-parse", "--show-toplevel"], cwd);
  const tag = lastTag(top, "HEAD");
  const last = tag && versionIn(tag);
  const held = ask(["ls-files", "-z"], top)
    .split("\0")
    .flatMap((path) => {
      const kind = KINDS[basename(path)];
      const from = kind && existsSync(join(top, path)) ? kind.read(readFileSync(join(top, path), "utf8")) : undefined;
      return kind && from ? [{ path, kind, from }] : [];
    });
  const off = held.filter(({ from }) => last && from !== last).map(({ path, from }) => `  ${path} holds ${from}`);
  if (off.length) throw new Refused(`not the last release's version (${last}), so nothing was set:\n${off.join("\n")}`);

  const changed = held.flatMap(({ path, kind, from }) => kind.set(top, path, from, to));
  const but = [":!CHANGELOG.md", ":!*.lock", ":!*-lock.json", ":!*.lockb"];
  const hits = last
    ? git(["grep", "-n", "-F", "-e", last, "--", ".", ...but], top)
        .out.split("\n")
        .filter(Boolean)
    : [];
  const others = hits.filter((hit) => !changed.includes(hit.slice(0, hit.indexOf(":")))).map((hit) => `check: ${hit}`);
  return [...(changed.length ? changed : ["no file here holds the project's version"]), ...others].join("\n");
}
