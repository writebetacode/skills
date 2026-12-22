import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { baseRef } from "../branches/branch.ts";
import { ask, changes, git, Refused, run, same } from "../shell.ts";
import { rootOf, stackedOn } from "./needs.ts";
import { below, isOld, type Plan, type Pr, specsOf, workOf } from "./plan.ts";

// A plan's specs are committed on one of its branches, and a change to them on another maybe, while PRs are being built.
// Only approving them makes these commits, since `done` refuses a spec, so each branch can be told which it lacks.

const has = (cwd: string, ref: string) => git(["rev-parse", "-q", "--verify", ref], cwd).code === 0;
/** A branch by what git has of it: the local one, else origin's. */
const refOf = (cwd: string, branch: string) =>
  [branch, `origin/${branch}`].find((ref) => has(cwd, `refs/${ref === branch ? "heads" : "remotes"}/${ref}`));

type Commit = { id: string; date: string; paths: string[] };

/** The commits a branch has over others, oldest first, each with the files it changes. */
function commitsOver(cwd: string, roots: string[], ref: string): Commit[] {
  const range = [ref, ...roots.map((root) => `^${root}`)];
  const out = ask(["log", "--reverse", "--no-merges", "--name-only", "-z", "--format=%x01%H %at", ...range], cwd);
  return out.split("\x01").flatMap((entry) => {
    const [head = "", ...paths] = entry.split("\0").map((each) => each.replace(/^\n/, ""));
    const [id, date] = head.split(" ");
    return id && date ? [{ id, date, paths: paths.filter(Boolean) }] : [];
  });
}

/** Whether a commit holds only a plan's specs: those it has, or one written for it and dropped again, on neither by now. */
const isSpecs = (cwd: string, refs: string[], specs: string[]) => {
  const gone = new Map<string, boolean>();
  const isGone = (path: string) => {
    const known = gone.get(path) ?? !refs.some((ref) => has(cwd, `${ref}:${path}`));
    gone.set(path, known);
    return known;
  };
  return ({ paths }: Commit) =>
    paths.length > 0 && paths.every((path) => specs.includes(path) || (path.endsWith(".md") && isGone(path)));
};

/**
 * Where the branch of a PR goes off another's that it needs nothing of: the last commit of the plan's specs that one
 * opens with, so none of that PR's code comes along. What the two share once the specs have merged, or there are none.
 * Nothing where they aren't what it opens with, as on a session's own branch: its tip then, like any other's.
 */
export function cutAt(plan: Plan, pr: Pr, main: string, base: string): string | undefined {
  if (!below(plan, pr) || stackedOn(plan, pr) || !plan.prs.some(({ work }) => work?.branch === base)) return undefined;
  const root = baseRef(main, rootOf(plan, pr), true);
  const other = refOf(main, base);
  const specs = specsOf(plan, workOf(plan, pr));
  if (!specs.length) return root;
  if (!other) return undefined;
  const commits = commitsOver(main, [root], other);
  if (!commits.some(({ paths }) => paths.some((path) => specs.includes(path)))) return root;
  const isOne = isSpecs(main, [root, other], specs);
  const code = commits.findIndex((commit) => !isOne(commit));
  return commits[(code < 0 ? commits.length : code) - 1]?.id;
}

/**
 * The commits of a plan's specs that a PR's checkout lacks, oldest first, wherever among the plan's branches they are.
 * One keeps its author date as it's cherry-picked or rebased, so that tells it. Newest first, since a branch that has
 * one has each before it, which a squash merge may have written over.
 */
export function lacked(plan: Plan, pr: Pr, top: string): string[] {
  const { repo } = workOf(plan, pr);
  const specs = isOld(plan) ? [] : specsOf(plan, workOf(plan, pr));
  if (!specs.length) return [];
  // Not baseRef, which asks origin for its default branch, and a look changes nothing.
  const base = rootOf(plan, pr);
  const roots = [base, `origin/${base}`].filter((ref) => has(top, ref));
  if (!roots.length) return [];
  const over = (ref: string) => commitsOver(top, roots, ref).filter(isSpecs(top, [...roots, ref], specs));
  const commits = new Map<string, Commit>();
  for (const { work } of plan.prs) {
    const ref = work && same(work.repo, repo) ? refOf(top, work.branch) : undefined;
    for (const each of ref ? over(ref) : []) commits.set(each.date, commits.get(each.date) ?? each);
  }
  const own = new Set(over("HEAD").map(({ date }) => date));
  const newest = [...commits.values()].sort((a, b) => Number(b.date) - Number(a.date));
  // One that only drops a spec is in any checkout that never had it, so it says nothing of those before it.
  const says = ({ paths }: Commit) => paths.some((path) => specs.includes(path));
  const at = newest.findIndex((commit) => own.has(commit.date) || (says(commit) && isIn(top, commit)));
  const left = newest.slice(0, at < 0 ? undefined : at).reverse();
  const first = left.findIndex((commit) => !isIn(top, commit));
  return first < 0 ? [] : left.slice(first).map(({ id }) => id);
}

/** Whether a commit's change to the specs is in a checkout already: merged into its copy of each, it changes nothing. */
function isIn(top: string, { id, paths }: Commit): boolean {
  const at = (ref: string, path: string) => {
    const { code, out } = git(["show", `${ref}:${path}`], top);
    return code ? undefined : out;
  };
  return paths.every((path) => {
    const [was = "", now, ours] = [`${id}^`, id, "HEAD"].map((ref) => at(ref, path));
    if (now === undefined || ours === undefined || now === ours) return now === ours;
    const folder = mkdtempSync(join(tmpdir(), "wbc-specs-"));
    const [mine = "", base = "", theirs = ""] = [ours, was, now].map((text, i) => {
      const file = join(folder, `${i}`);
      writeFileSync(file, text);
      return file;
    });
    const { code, out } = run("git", ["merge-file", "-p", mine, base, theirs], folder);
    rmSync(folder, { recursive: true });
    return code === 0 && out === ours;
  });
}

/** How to take in the specs a checkout lacks by hand. */
export const picking = (commits: string[]) =>
  `\`git cherry-pick ${commits.map((id) => id.slice(0, 12)).join(" ")}\`, both sides' intent kept,`;

/**
 * Takes in the specs a PR's checkout lacks, a commit each: never by a merge or a rebase, which would bring the other
 * PR's code. Leftover work stays where it is. Gives what git said where it can't, the branch as it was.
 */
export function takeIn(plan: Plan, pr: Pr, top: string): { commits: string[]; said: string } | undefined {
  const commits = lacked(plan, pr, top);
  if (!commits.length) return undefined;
  const staged = changes(top).filter((change) => change.staged);
  if (staged.length)
    throw new Refused(
      `${top} lacks specs ${plan.name} agreed since, and they can't be taken in over staged changes: ${staged.map(({ path }) => path).join(", ")}. \`git restore --staged\` them there, which keeps them, then the same command again.`,
    );
  const { code, out, err } = git(["cherry-pick", "--keep-redundant-commits", ...commits], top);
  if (!code) return undefined;
  git(["cherry-pick", "--abort"], top);
  return { commits, said: `${out}${err}`.trim() };
}
