import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { defaultBranch, mainOf, originOf } from "../repo.ts";
import { git, Refused } from "../shell.ts";
import { placeInVault } from "./note.ts";
import { vaultIfSet } from "./root.ts";

// A plan's record of where each spec started: its status.md's `spec: <draft | approved <date>>: <area> <repo>@<commit>
// <path>, …`.

export type SpecStart = { area: string; repo: string; commit: string; path: string };

const LINE = /^spec: ([^:\n]*)(?:: (.*))?$/m;

function statusOf(folder: string): { file: string; text: string; state: string; entries: SpecStart[] } {
  const file = join(folder, "status.md");
  if (!existsSync(file)) throw new Refused(`no status.md in ${folder}`);
  const text = readFileSync(file, "utf8");
  const [line, state = "", list = ""] = LINE.exec(text) ?? [];
  if (line === undefined) throw new Refused(`no spec: line in ${file}`);
  const entries = list.split(",").flatMap((entry) => {
    const [, area, repo, commit, path] = /^\s*(\S+) ([^\s@]+)@(\S+) (\S+)\s*$/.exec(entry) ?? [];
    return area && repo && commit && path ? { area, repo, commit, path } : [];
  });
  return { file, text, state, entries };
}

/** Each spec's start, or only those in one repo. */
export const specStarts = (folder: string, repo?: string): SpecStart[] =>
  statusOf(folder).entries.filter((entry) => repo === undefined || entry.repo === repo);

/**
 * Records that a spec starts from the default branch as last fetched, in place of that area's record, and starts the
 * plan's own copy from it. Says `copied`, `new` for one that starts empty, or `kept` for a copy already there.
 */
export function startSpec(cwd: string, given: string, area: string, repo: string, path: string): string {
  if (!/^[^/\\\s@]+$/.test(area))
    throw new Refused(`${area} isn't an area's name: it names a file in the plan's specs`);
  const vault = vaultIfSet();
  const folder = placeInVault(cwd, given, vault);
  const copy = placeInVault(cwd, join(folder, "specs", `${area}.md`), vault);
  const { file, text, state, entries } = statusOf(folder);
  const main = mainOf(cwd, repo);
  const name = defaultBranch(main);
  const { code, out } = git(
    ["rev-parse", "-q", "--verify", `${originOf(main) ? "origin/" : ""}${name}^{commit}`],
    main,
  );
  // The repo by its main checkout's folder, never a worktree's, since build matches a record by it.
  const start: SpecStart = { area, repo: basename(main), commit: code ? "none" : out.trim(), path };
  const all = [...entries.filter((entry) => entry.area !== area), start];
  const list = all.map((entry) => `${entry.area} ${entry.repo}@${entry.commit} ${entry.path}`).join(", ");
  writeFileSync(
    file,
    text.replace(LINE, () => `spec: ${state}: ${list}`),
  );

  if (existsSync(copy)) return "kept";
  mkdirSync(join(folder, "specs"), { recursive: true });
  const was = code ? undefined : git(["show", `${start.commit}:${path}`], main);
  const isThere = was?.code === 0;
  writeFileSync(copy, isThere ? was.out : "");
  return isThere ? "copied" : "new";
}
