import { isFolder, type Ran, Refused, run } from "./shell.ts";

// Everything `wbc` asks of git, in the one way that gives the same answer on any machine.

/**
 * Settings of the user's own that would change what git prints, takes for clean or finds merged, or have a rebase move
 * other branches. The tests' git has each the other way.
 */
const PLAIN = [
  ...["color.ui=false", "color.diff=false", "color.grep=false", "column.ui=never", "core.quotePath=false"],
  ...["diff.context=3", "diff.mnemonicPrefix=false", "diff.noprefix=false", "grep.column=false"],
  // A merge tried out, to see what a branch still brings, has to follow a renamed file, and so does the rebase after it.
  ...["diff.renames=true", "diff.renameLimit=1000", "merge.renames=true", "merge.renameLimit=7000"],
  "merge.directoryRenames=conflict",
  // Left out, a submodule moved on is a change nobody sees, and its branch one with nothing of its own.
  "diff.ignoreSubmodules=none",
  // With no encoding set to show messages in, git takes the one set to write them in.
  ...["i18n.logOutputEncoding=UTF-8", "log.decorate=false", "log.showSignature=false"],
  ...["rebase.updateRefs=false", "status.showUntrackedFiles=normal", "tag.sort=refname", "trailer.separators=:"],
];
/** The same of their shell's: git's words in English, and no say in how many lines a diff shows round a change. */
const PLAINLY = { LANGUAGE: "en", GIT_DIFF_OPTS: "" };

/** Folders git named as a repo's main one, and whether each is only its git folder. */
const known = new Map<string, boolean>();

type More = { env?: Record<string, string> | undefined; input?: string };
/** git, never taking the lock a mere look would take to refresh its index, and told of a git folder it's to work in. */
export function git(args: string[], cwd: string, { env, input }: More = {}): Ran {
  const settings = PLAIN.flatMap((each) => ["-c", each]);
  const own = known.get(cwd) ? ["--git-dir", cwd] : [];
  return run("git", ["--no-optional-locks", ...settings, ...own, ...args], cwd, input, { ...PLAINLY, ...env });
}

/** git's answer, its last line break off; throws what git said when it fails. */
export function ask(args: string[], cwd: string): string {
  const { code, out, err } = git(args, cwd);
  if (code) throw new Refused(`git ${args[0]}: ${err.trim()}`);
  return out.replace(/\n$/, "");
}

/** The same as a list: a line each, or between NULs when it's asked for them. */
export const askEach = (args: string[], cwd: string): string[] =>
  ask(args, cwd)
    .split(args.includes("-z") ? "\0" : "\n")
    .filter(Boolean);

/** git's answer, or nothing when it can't give one. */
export function says(args: string[], cwd: string): string | undefined {
  const { code, out } = git(args, cwd);
  return code ? undefined : out.replace(/\n$/, "");
}

/**
 * Whether a folder git named as a repo's main one is only its git folder: a bare repo's, or one kept apart from its
 * checkout. git is told so there from then on: where a user has `safe.bareRepository` set, it won't take one it finds.
 */
export function isGitFolder(folder: string): boolean {
  const ask = () => says(["--git-dir", folder, "rev-parse", "--is-inside-git-dir"], folder) === "true";
  const isOne = known.get(folder) ?? (isFolder(folder) && ask());
  known.set(folder, isOne);
  return isOne;
}

const HEADS = "refs/heads/";
const ORIGINS = "refs/remotes/origin/";
/** A branch by its whole name, which no tag or file shares. */
export const headOf = (name: string): string => HEADS + name;
/** Origin's branch as it was last fetched, by its whole name, since a branch here can be called `origin/main`. */
export const originsOf = (name: string): string => ORIGINS + name;
/** The branch a whole name is of, here or on origin; nothing for any other ref. */
export const branchIn = (ref: string): string | undefined => {
  const start = [HEADS, ORIGINS].find((each) => ref.startsWith(each));
  return start && ref.slice(start.length);
};
/** A ref as people read it, and git too: `main`, `origin/main`, or as much of its whole name as still means it alone. */
export const readable = (ref: string, cwd: string): string =>
  ref.startsWith("refs/") ? ask(["rev-parse", "--abbrev-ref", ref], cwd) : ref;

/** The branches here, by name: all of them, or those whose names start like this. */
export const branchesHere = (cwd: string, start = ""): string[] =>
  askEach(["for-each-ref", "--format=%(refname:lstrip=2)", HEADS], cwd).filter((name) => name.startsWith(start));
/** The branch checked out, or "" for none. */
export const branchHere = (cwd: string): string => says(["branch", "--show-current"], cwd) ?? "";

/** Whether there's a ref of just this whole name. */
export const hasRef = (ref: string, cwd: string): boolean =>
  git(["show-ref", "--verify", "--quiet", ref], cwd).code === 0;
export const hasBranch = (name: string, cwd: string): boolean => hasRef(headOf(name), cwd);
/** Whether git has what something stands for: `<commit>:<path>`, say. */
export const has = (what: string, cwd: string): boolean => git(["rev-parse", "-q", "--verify", what], cwd).code === 0;
export const hasCommit = (commit: string, cwd: string): boolean => has(`${commit}^{commit}`, cwd);
/** Whether a commit is in another's history. */
export const isWithin = (commit: string, whole: string, cwd: string): boolean =>
  git(["merge-base", "--is-ancestor", commit, whole], cwd).code === 0;

const TOP = ["rev-parse", "--show-toplevel"];
/** The top of the checkout a folder is in, or nothing outside one. */
export const checkoutTop = (cwd: string): string | undefined => says(TOP, cwd);
/** The same, refused outside one, in git's words. */
export const topOf = (cwd: string): string => ask(TOP, cwd);

/** `gone`: the index has it as deleted already. */
export type Change = { path: string; staged: boolean; gone: boolean };

/** The files with uncommitted changes, new ones included, by their path from the checkout's top. */
export function changes(top: string): Change[] {
  const fields = ask(["status", "--porcelain=v1", "-z", "--untracked-files=all"], top).split("\0");
  const found: Change[] = [];
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i] ?? "";
    if (!field) continue;
    const state = field.slice(0, 2);
    const staged = state[0] !== " " && state[0] !== "?";
    found.push({ path: field.slice(3), staged, gone: state === "D " });
    // A rename or copy has its old path in the next field; only a rename changes that file.
    if (/[RC]/.test(state)) {
      const old = fields[++i];
      if (old && state.includes("R")) found.push({ path: old, staged, gone: staged });
    }
  }
  return found;
}

/** Their paths alone. */
export const uncommitted = (top: string): string[] => changes(top).map(({ path }) => path);

/**
 * The new files git doesn't ignore. Never what's in a repo or a checkout of its own that sits here, another session's
 * say: git gives its folder alone, and it's no part of this one.
 */
export const newFiles = (top: string): string[] =>
  askEach(["ls-files", "-z", "--others", "--exclude-standard"], top).filter((path) => !path.endsWith("/"));
