import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { alreadyIn, baseRef } from "../branches/branch.ts";
import { specFolders } from "../repo/repo.ts";
import { ask, changes, git, Refused, run, same } from "../shell.ts";
import { rootOf, stackedOn, under } from "./needs.ts";
import { below, isOld, type Plan, type Pr, specsOf, workOf } from "./plan.ts";

// A plan's specs are committed on one of its branches, and a change to them on another maybe, while PRs are being built.
// Approving them makes these commits, and so does a task or fix that changes nothing else, so each branch can be told
// which it lacks. A spec changed along with code stays with that code, on its own PR.

const has = (cwd: string, ref: string) => git(["rev-parse", "-q", "--verify", ref], cwd).code === 0;
/** A branch by what git has of it: the local one, else origin's. */
const refOf = (cwd: string, branch: string) =>
  [branch, `origin/${branch}`].find((ref) => has(cwd, `refs/${ref === branch ? "heads" : "remotes"}/${ref}`));

/** `key`: what stays the same as it's cherry-picked or rebased, its author date and subject. */
type Commit = { id: string; date: number; key: string; paths: string[] };

/** The commits a branch has over others, oldest first, each with the files it changes. */
function commitsOver(cwd: string, roots: string[], ref: string): Commit[] {
  const range = [ref, ...roots.map((root) => `^${root}`)];
  const out = ask(["log", "--reverse", "--no-merges", "--name-only", "-z", "--format=%x01%H %at %s", ...range], cwd);
  return out.split("\x01").flatMap((entry) => {
    const [head = "", ...paths] = entry.split("\0").map((each) => each.replace(/^\n/, ""));
    const [id, date, ...subject] = head.split(" ");
    if (!id || !date) return [];
    return [{ id, date: Number(date), key: `${date} ${subject.join(" ")}`, paths: paths.filter(Boolean) }];
  });
}

/** Whether a commit holds only a plan's specs: those it has, or one written for it and dropped again, on neither by now. */
const isSpecs = (cwd: string, refs: string[], specs: string[]) => {
  const folders = [...new Set([...specFolders(cwd), ...specs.map((path) => dirname(path))])];
  const isKept = (path: string) => path.endsWith(".md") && folders.some((folder) => path.startsWith(`${folder}/`));
  const gone = new Map<string, boolean>();
  const isGone = (path: string) => {
    const known = gone.get(path) ?? !refs.some((ref) => has(cwd, `${ref}:${path}`));
    gone.set(path, known);
    return known;
  };
  return ({ paths }: Commit) =>
    paths.length > 0 && paths.every((path) => specs.includes(path) || (isKept(path) && isGone(path)));
};

/**
 * Where the branch of a PR goes off another's that it needs nothing of: the last of the commits to the plan's specs made
 * before that one was built, so none of its code comes along. What a session's own branch had before them does. What the
 * two share once the specs have merged, or there are none.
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
  const first = commits.findIndex(isOne);
  const code = commits.findIndex((commit, i) => i > first && !isOne(commit));
  return first < 0 ? root : commits[(code < 0 ? commits.length : code) - 1]?.id;
}

/**
 * The commits of a plan's specs that a PR's checkout lacks, oldest first, wherever among the plan's branches they are.
 * Newest first, since a branch that has one has each before it, which a squash merge may have written over.
 */
export function lacked(plan: Plan, pr: Pr, top: string): string[] {
  const { repo } = workOf(plan, pr);
  const specs = isOld(plan) ? [] : specsOf(plan, workOf(plan, pr));
  if (!specs.length) return [];
  const roots = rootsOf(plan, pr, top);
  if (!roots.length) return [];
  const over = (ref: string) => commitsOver(top, roots, ref).filter(isSpecs(top, [...roots, ref], specs));
  const commits = new Map<string, Commit>();
  for (const { work } of plan.prs) {
    const ref = work && same(work.repo, repo) ? refOf(top, work.branch) : undefined;
    for (const each of ref ? over(ref) : []) commits.set(each.key, commits.get(each.key) ?? each);
  }
  const isOne = isSpecs(top, [...roots, "HEAD"], specs);
  // One that came to nothing, once resolved by hand, is recorded as it is: empty.
  const own = new Set(commitsOver(top, roots, "HEAD").flatMap((c) => (!c.paths.length || isOne(c) ? c.key : [])));
  const newest = [...commits.values()].sort((a, b) => b.date - a.date);
  // One that only drops a spec is in any checkout that never had it, so it says nothing of those before it.
  const says = ({ paths }: Commit) => paths.some((path) => specs.includes(path));
  const at = newest.findIndex((commit) => own.has(commit.key) || (says(commit) && isIn(top, commit)));
  const left = newest.slice(0, at < 0 ? undefined : at).reverse();
  const first = left.findIndex((commit) => !isIn(top, commit));
  return first < 0 ? [] : left.slice(first).map(({ id }) => id);
}

/** What a PR's branch goes off in the end, here and on origin. Not baseRef, which asks origin, and a look changes nothing. */
const rootsOf = (plan: Plan, pr: Pr, top: string) => {
  const base = rootOf(plan, pr);
  return [base, `origin/${base}`].filter((ref) => has(top, ref));
};

/**
 * The newest commit on a PR's branch that what it goes `onto` has already, so that one and all before it are to go: one
 * of a PR it's built on, or that has merged, cut from it half-built, or one whose changes are there.
 */
export function carried(plan: Plan, pr: Pr, top: string, onto: string): string | undefined {
  const { repo } = workOf(plan, pr);
  const roots = rootsOf(plan, pr, top);
  const on = under(plan, pr);
  const theirs = new Set(
    plan.prs.flatMap((each) => {
      const isThere = each !== pr && (on.has(each) || each.state === "merged");
      const ref = isThere && each.work && same(each.work.repo, repo) ? refOf(top, each.work.branch) : undefined;
      return ref ? commitsOver(top, roots, ref).map(({ key }) => key) : [];
    }),
  );
  const isIn = alreadyIn(top, onto);
  return commitsOver(top, [onto], "HEAD").findLast(({ id, key }) => theirs.has(key) || isIn(id))?.id;
}

/**
 * Whether a commit's change to the specs is in a checkout already, or was until someone changed them since: merged into
 * a version of each it has had, it changes nothing.
 */
function isIn(top: string, commit: Commit): boolean {
  const since = ask(["rev-list", "HEAD", `^${commit.id}`, "--", ...commit.paths], top).split("\n");
  return ["HEAD", ...since.filter(Boolean)].some((ref) => isInAt(top, ref, commit));
}

function isInAt(top: string, version: string, { id, paths }: Commit): boolean {
  const at = (ref: string, path: string) => {
    const { code, out } = git(["show", `${ref}:${path}`], top);
    return code ? undefined : out;
  };
  return paths.every((path) => {
    const [was = "", now, ours] = [`${id}^`, id, version].map((ref) => at(ref, path));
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
  `\`git cherry-pick ${commits.map((id) => id.slice(0, 12)).join(" ")}\`, both sides' intent kept (one with nothing left to change → \`git commit --allow-empty --no-edit\`, which records it),`;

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
