import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { git, PLUGIN, run } from "../shell.ts";
import { kindOf } from "../vault/files.ts";
import { vaultFolder } from "../vault/root.ts";

const LINTER = "markdownlint-cli2@0.23.3";
const RULES = ".markdownlint-cli2.jsonc";

/** A file by its path, and by the name the linter is given for it. */
type Named = { file: string; name: string };

/**
 * Fixes Markdown files in place and returns what's left to fix by hand, `<file>:<line> <rule>` each. A file its repo can
 * commit, in a repo with its own markdownlint setup, follows that setup, as the repo's linter would. Anything else
 * (gitignored, like CLAUDE.local.md; outside a repo; no setup) follows this plugin's rules. In the knowledge vault, a
 * note, a template and an idea's doc are left as they are, since a fix would rewrite lines the user wrote; a record's
 * working files are the skills' own formats, so they follow the plugin's rules.
 */
export function lintFiles(cwd: string, files: string[]): string[] {
  const left: string[] = [];
  const byRepo = new Map<string, Named[]>();
  const plain: string[] = [];
  const vault = vaultFolder();
  for (const given of files) {
    const path = resolve(cwd, given);
    if (!statSync(path, { throwIfNoEntry: false })?.isFile()) {
      left.push(`no such file: ${given}`);
      continue;
    }
    const file = join(realpathSync(dirname(path)), basename(path));
    const kind = vault && kindOf(vault, file)?.kind;
    if (kind === "note" || kind === "template" || kind === "doc") continue;
    const top = kind ? undefined : ownRules(file);
    if (top) byRepo.set(top, [...(byRepo.get(top) ?? []), { file, name: relative(top, file) }]);
    else plain.push(file);
  }
  for (const [top, named] of byRepo) left.push(...fix(top, named));
  if (plain.length) left.push(...fixByPluginRules(plain));
  return left;
}

/** The top of a file's repo when it lints by its own rules: it has a setup for this file and git doesn't ignore it. */
function ownRules(file: string): string | undefined {
  const folder = dirname(file);
  const { code, out } = git(["rev-parse", "--show-toplevel"], folder);
  const top = out.trimEnd();
  if (code || git(["check-ignore", "-q", "--", file], top).code === 0) return undefined;
  for (let at = folder; ; at = dirname(at)) {
    if (readdirSync(at).some((name) => /^\.markdownlint(-cli2)?\.(jsonc?|ya?ml|[cm]js)$/.test(name))) return top;
    if (at === top || at === dirname(at)) break;
  }
  const manifest = join(top, "package.json");
  const text = statSync(manifest, { throwIfNoEntry: false })?.isFile() ? readFileSync(manifest, "utf8") : "";
  return /"markdownlint-cli2?"/.test(text) ? top : undefined;
}

/** Fixes copies in a folder holding only the plugin's rules, so no setup near a file applies, then the files. */
function fixByPluginRules(files: string[]): string[] {
  const folder = mkdtempSync(join(tmpdir(), "wbc."));
  try {
    copyFileSync(join(PLUGIN, RULES), join(folder, RULES));
    const named = files.map((file, i) => ({ file, name: `${i}.md` }));
    for (const { file, name } of named) copyFileSync(file, join(folder, name));
    const left = fix(folder, named);
    for (const { file, name } of named) {
      const fixed = readFileSync(join(folder, name));
      if (!fixed.equals(readFileSync(file))) writeFileSync(file, fixed);
    }
    return left;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function fix(folder: string, named: Named[]): string[] {
  // --no-globs: a setup's own globs would lint, and fix, the whole repo. A leading ":" reads a path as it is, not as one.
  const files = named.map(({ name }) => `:${name}`);
  const { code, err } = run("npx", ["--yes", LINTER, "--no-globs", "--fix", ...files], folder);
  if (!code) return [];
  return err
    .trimEnd()
    .split("\n")
    .map((line) => {
      const of = named.find(({ name }) => line.startsWith(`${name}:`));
      return of ? of.file + line.slice(of.name.length) : line;
    });
}
