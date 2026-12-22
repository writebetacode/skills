import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { git, Refused, writeWhole } from "../shell.ts";

// A request with no plan keeps its place in a plan's file shapes, outside the repo and the vault: a folder per
// checkout, by its path and not its name alone, so two clones never share one, then one per branch.

/** Where wbc keeps what it has to remember of a repo, by its main checkout. */
export function stateFolder(main: string): string {
  const state = process.env.XDG_STATE_HOME || join(homedir(), ".local/state");
  const hash = createHash("sha256").update(realpathSync(main)).digest("hex").slice(0, 8);
  return join(state, "wbc", `${basename(main)}-${hash}`);
}

export const requestFolder = (main: string, branch: string) => join(stateFolder(main), branch.replaceAll("/", "-"));

const branchOf = (folder: string) => {
  const file = join(folder, "status.md");
  return existsSync(file) ? /^request: (.+)$/m.exec(readFileSync(file, "utf8"))?.[1] : undefined;
};

/** The request started on a branch of a checkout, if one was. */
export function requestOn(main: string, branch: string): string | undefined {
  const folder = requestFolder(main, branch);
  return branchOf(folder) === branch ? folder : undefined;
}

/** Clears a checkout's places whose branch is gone: nothing else says that a request is over. */
export function clearGone(main: string): void {
  const places = stateFolder(main);
  if (!existsSync(places)) return;
  for (const name of readdirSync(places)) {
    const folder = join(places, name);
    const branch = branchOf(folder);
    if (branch && git(["show-ref", "--verify", "--quiet", `refs/heads/${branch}`], main).code === 1) {
      rmSync(folder, { recursive: true, force: true });
    }
  }
}

export const NO_CHECKS = "none";
/** The lines a PR's checks are kept as, in its tasks file. */
export const checkLines = (checks: string[], setup: string[] = []) =>
  [
    ...setup.map((command) => `setup: ${command}\n`),
    ...(checks.length ? checks : [NO_CHECKS]).map((check) => `check: ${check}\n`),
  ].join("");

export type Request = { branch: string; base: string; criteria: string[]; checks: string[] };

export function writeRequest(main: string, { branch, base, criteria, checks }: Request): string {
  const folder = requestFolder(main, branch);
  const name = nameOf(branch);
  const tasks = `# 01: ${name}

repo: ${basename(main).replaceAll(/\s/g, "-")} ${main}
branch: ${branch}
base: ${base}
with: none
${checkLines(checks)}
## 1. The request

As the user asked it.

${criteria.map((text) => `- [ ] ${text}\n`).join("")}`;
  try {
    mkdirSync(join(folder, "tasks"), { recursive: true });
    writeFileSync(join(folder, "tasks", `01-${name}.md`), tasks);
    writeWhole(join(folder, "status.md"), `request: ${branch}\n\n## MRs\n\n- 01-${name}: building\n`);
  } catch (error) {
    throw new Refused(`can't keep the request's place in ${folder}: ${error instanceof Error ? error.message : error}`);
  }
  return folder;
}

/** A branch's own words: `fix/142-null-total` is null-total. */
export const nameOf = (branch: string) =>
  branch
    .replace(/^[^/]*\//, "")
    .replace(/^(?:[a-z]+-)?\d+-(?=.)/i, "")
    .replaceAll("/", "-");
