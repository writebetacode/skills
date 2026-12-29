import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { baseRef, headOf, keeping, originsOf, readable } from "../branches/branch.ts";
import { lintFiles } from "../repo/lint.ts";
import { specFolders } from "../repo/repo.ts";
import {
  ask,
  askEach,
  type Caller,
  type Change,
  changes,
  filePlace,
  git,
  quote,
  Refused,
  run,
  same,
  uncommitted,
} from "../shell.ts";
import { localDay } from "../vault/check.ts";
import { commit } from "./commit.ts";
import { format } from "./message.ts";
import { proveOrder } from "./needs.ts";
import { noteOrder } from "./order.ts";
import { findPlan } from "./place.ts";
import {
  baseOf,
  isOld,
  listed,
  named,
  type Plan,
  type Pr,
  readSpecs,
  type SpecAt,
  specsIn,
  specsOf,
  type Work,
  workOf,
} from "./plan.ts";
import { carried, cutAt, lacked, picking, takeIn } from "./spec-commits.ts";
import { editStatus, tick } from "./tick.ts";
import { othersOf } from "./tools.ts";
import { checkoutWith, refuseTaken, repoOf, takeCheckout } from "./worktree.ts";

// A plan's specs live on its own branch, in one copy: written in its checkout while it's planned, committed when it's
// approved, and brought up to date with its base when building starts. status.md's `spec:` line says which they are.

/** Takes in specs agreed on another of the plan's branches since a PR's was cut, before anything more is built on it. */
export function takeSpecs(plan: Plan, pr: Pr, top: string): void {
  const left = takeIn(plan, pr, top);
  if (!left) return;
  throw new Refused(
    `Not started: specs ${plan.name} agreed since conflict with those on ${workOf(plan, pr).branch}, which is as it was in ${top}. \`plan\` skill on ${plan.folder}, to revise it, then stop.\n\n${left.said}`,
  );
}

type Home = { main: string; pr: Pr; work: Work };

/** Each repo a plan touches, with the PR its specs go on there. */
function homesOf(caller: Caller, plan: Plan): Home[] {
  const homes: Home[] = [];
  for (const { work } of plan.prs) {
    if (!work?.repo || homes.some((home) => same(home.work.repo, work.repo))) continue;
    const pr = homeIn(caller, plan, work);
    if (pr?.work) homes.push({ main: repoOf(pr.work), pr, work: pr.work });
  }
  return homes;
}

/** The one under way here, else the last reviewed, else the first not begun: another tool's checkout only after those. */
function homeIn(caller: Caller, plan: Plan, { repo }: Work): Pr | undefined {
  const left = plan.prs.filter(({ work, state }) => work && same(work.repo, repo) && state !== "merged");
  return (
    left.find((pr) => pr.state === "building" && !othersOf(caller, pr)) ??
    left.findLast(({ state }) => state === "committed") ??
    left.find(({ state }) => state === "todo") ??
    left.find(({ state }) => state === "building") ??
    left.at(-1)
  );
}

/** Gives a plan being written its branch and a checkout in each repo it touches, where its specs are written. */
export function openPlan(caller: Caller, given: string): string {
  const plan = findPlan(caller, given);
  refuseApproved(caller, plan);
  const homes = homesOf(caller, plan);
  if (!homes.length)
    throw new Refused(
      `${plan.name}: no PR to put its specs on. First its line in status.md, and the head of its tasks file: \`repo:\`, \`branch:\`, \`base:\`, \`with:\`.`,
    );
  return homes
    .map(({ main, pr, work }) => {
      if (!work.branch || !work.base) throw new Refused(`tasks/${pr.id}.md needs a \`branch:\` and a \`base:\``);
      if (pr.state === "todo") refuseTaken(caller, plan, pr);
      const base = baseOf(plan, pr);
      const { top } = takeCheckout(caller.cwd, plan, pr, base, baseRef(main, base));
      const folders = specFolders(top);
      const where = `${basename(main)}: ${top}, on ${work.branch}; its specs in ${folders.join(", ") || "docs/specs"}`;
      if (pr.state === "todo" && isFirst(plan, work)) {
        const at = standing(plan, pr, work, top, base);
        return at.isBehind && at.isOwn ? `${where}\n${at.said} has moved on, so first ${rebasing(at)} there.` : where;
      }
      const other = pr.state === "building" ? othersOf(caller, pr) : undefined;
      const stop = `${other} is building ${pr.id} there, so before anything else have the user have it stop, through \`same-page\`.`;
      // Never under another tool's hands.
      const left = other ? lacked(plan, pr, top) : (takeIn(plan, pr, top)?.commits ?? []);
      const pick = `It lacks specs agreed on another of the plan's branches, so first ${picking(left)} there.`;
      return [where, ...(other ? [stop] : []), ...(left.length ? [pick] : [])].join("\n");
    })
    .join("\n");
}

/**
 * Where a PR's branch stands to what it goes on, fetched; `past`: the commit up to which that has it all; `isOwn`: with
 * nothing on it since but the plan's specs.
 */
function standing(plan: Plan, pr: Pr, work: Work, top: string, base: string) {
  const onto = cutAt(plan, pr, top, base) ?? baseRef(top, base, true);
  const point = ask(["merge-base", "HEAD", onto], top);
  const isBehind = point !== ask(["rev-parse", `${onto}^{commit}`], top);
  const specs = specsOf(plan, work);
  const past = isBehind ? carried(plan, pr, top, onto) : undefined;
  const changed = askEach(["diff", "--name-only", "-z", past ?? point, "HEAD"], top);
  return {
    onto,
    said: readable(top, onto),
    point,
    past,
    keep: isBehind && !past ? keeping(top, onto) : [],
    isBehind,
    isOwn: changed.every((path) => specs.includes(path)),
  };
}

/** `said`: what it goes on, as people read it; `keep`: what a rebase onto it takes to lose no work. */
type Standing = { onto: string; said: string; past: string | undefined; keep: string[] };
const upstream = ({ onto, past, keep }: Omit<Standing, "said">) => (past ? ["--onto", onto, past] : [...keep, onto]);
const rebasing = (at: Standing) =>
  `\`git rebase --autostash ${upstream({ ...at, onto: at.said })
    .map(quote)
    .join(" ")}\`, both sides' intent kept,`;

function refuseApproved({ wbc }: Caller, plan: Plan): void {
  if (plan.request) throw new Refused(`${plan.name} is a request with no plan, so it has no specs`);
  if (plan.approved)
    throw new Refused(
      `${plan.name} is approved. To change it, first \`${quote(wbc)} plan approve --undo ${quote(plan.folder)}\`, so no session builds it meanwhile.`,
    );
}

/** A plan being changed again: a draft, so nobody builds it half changed. */
export function reopenPlan(caller: Caller, given: string): string {
  const plan = findPlan(caller, given);
  if (plan.request) throw new Refused(`${plan.name} is a request with no plan, so there's nothing to approve`);
  writeLine(plan, (line) => line.replace(/^spec: [^:]*/, "spec: draft"));
  return `${plan.name} is a draft: nothing builds it until it's approved again`;
}

type Approval = { files: string[]; model: string; effort?: string };
type Batch = Home & { top: string; changed: Change[]; paths: string[] };

/** Approves a plan: commits its specs, a commit per repo, then says so in its status.md, last. */
export function approvePlan(caller: Caller, given: string, { files, ...credit }: Approval): string {
  const plan = findPlan(caller, given);
  refuseApproved(caller, plan);
  proveOrder(plan);
  const homes = homesOf(caller, plan);
  const batches = homes.flatMap((home): Batch[] => {
    const top = checkoutWith(home.work);
    return top ? [{ ...home, top, changed: [], paths: [] }] : [];
  });
  for (const file of files) {
    const path = filePlace(resolve(caller.cwd, file));
    const batch = batches.find(({ top }) => path.startsWith(`${realpathSync(top)}/`));
    if (!batch) {
      const tops = batches.map(({ top }) => top).join(", ");
      throw new Refused(
        `${file} isn't in ${plan.name}'s checkout${tops ? `, ${tops}` : ": `wbc plan open` gives it one"}`,
      );
    }
    batch.paths.push(relative(realpathSync(batch.top), path));
  }
  const forgotten = plan.specs.filter(
    (spec) => spec.copy && !isBegun(plan, spec) && !batches.some(({ main, paths }) => isAt(main, paths, spec)),
  );
  if (forgotten.length)
    throw new Refused(
      `${plan.name}'s specs were written in ${join(plan.folder, "specs")}, before a plan had them on its branch: each over its file in the plan's checkout, then all named here. Missing: ${forgotten.map(({ path }) => path).join(", ")}`,
    );

  const said: string[] = [];
  // All of it is checked before any of it is committed.
  for (const batch of batches) prove(batch, plan);
  for (const { top, changed, paths, work } of batches) {
    if (!changed.length) continue;
    const { subject, text } = messageFor(paths, credit, top);
    const refused = commit(changed, text, top);
    if (refused)
      throw new Refused(
        `${plan.name} is still a draft: git or a commit hook refused its specs in ${top}. A fault in them → fix it, same command again, which leaves what's committed as it is. Anything else (a freeze, a key, a setup) → stop and tell the user. Never \`--no-verify\`.\n\n${refused}`,
      );
    said.push(`Committed ${ask(["rev-parse", "--short", "HEAD"], top)} on ${work.branch}: ${subject}`);
  }
  for (const { top, paths } of batches) {
    const folders = new Set([...paths.map((path) => dirname(path)), ...specFolders(top)]);
    const left = changes(top).filter(({ path }) => path.endsWith(".md") && folders.has(dirname(path)));
    if (left.length) said.push(`Changed in ${top} too, and not named: ${left.map(({ path }) => path).join(", ")}`);
  }

  const own = batches.flatMap(({ main, paths }) => paths.map((path): SpecAt => ({ repo: named(main), path })));
  const kept = plan.specs.filter((spec) => !own.some(({ repo, path }) => repo === spec.repo && path === spec.path));
  const specs = [...kept, ...own].flatMap(({ repo, path, isGone = false }): SpecAt[] => {
    const at = batches.find(({ main }) => named(main) === repo);
    if (at && blob(at.top, "HEAD", path)) return [{ repo, path }];
    // One it deleted stays its own to watch; one it wrote itself and then dropped is nobody's.
    const isDropped = at && !isGone && !blob(at.top, branchPoint(plan, at), path);
    return isDropped ? [] : [{ repo, path, isGone: isGone || at !== undefined }];
  });
  const list = listed(specs);
  for (const { pr, paths } of batches) {
    const [only, ...more] = pr.work?.tasks ?? [];
    if (paths.length && only && !more.length && only.left.length === 1 && only.left[0] === SPECS_ONLY)
      tick(plan, pr, only);
  }
  writeLine(plan, () => `spec: approved ${localDay()}${list && `: ${list}`}`);
  noteOrder(plan);
  said.push(`${plan.name} is approved. To build it: \`${quote(caller.wbc)} next ${quote(plan.folder)}\``);
  return said.join("\n");
}

/** The criterion of a PR that ships only specs (skills/plan/tickets.md): approving it is the whole of its work. */
const SPECS_ONLY = "specs ship (docs only: no new test)";

const isBegun = (plan: Plan, spec: SpecAt) =>
  plan.prs.some(({ work, state }) => work && named(repoOf(work)) === spec.repo && state !== "todo");
const isAt = (main: string, paths: string[], { repo, path }: SpecAt) => named(main) === repo && paths.includes(path);

/** Where a plan's branch left its base, as last fetched. */
const branchPoint = (plan: Plan, { top, pr }: { top: string; pr: Pr }) =>
  ask(["merge-base", "HEAD", baseRef(top, baseOf(plan, pr))], top);

/** Lints the specs named and works out which are still to commit; one committed already, by a try cut off, is fine. */
function prove(batch: Batch, plan: Plan): void {
  const { top, paths, work } = batch;
  if (!paths.length) return;
  const isChanged = (path: string) => changes(top).some((change) => change.path === path);
  const point = branchPoint(plan, batch);
  const same = paths.filter((path) => !isChanged(path) && blob(top, point, path) === blob(top, "HEAD", path));
  if (same.length)
    throw new Refused(`${same.join(", ")}: ${work.branch} changes nothing there, so it isn't this plan's`);
  const left = lintFiles(
    top,
    paths.filter((path) => existsSync(join(top, path))),
  );
  if (left.length) throw new Refused(`Nothing committed. Fix first, wording only:\n${left.join("\n")}`);
  const all = changes(top);
  batch.changed = all.filter(({ path }) => paths.includes(path));
  const others = all.filter((change) => change.staged && !batch.changed.includes(change)).map(({ path }) => path);
  if (others.length)
    throw new Refused(
      `${others.join(", ")}: staged in ${top}, and not named. A spec of this plan → name it too; else \`git restore --staged\` it.`,
    );
}

function messageFor(paths: string[], credit: { model: string; effort?: string }, top: string) {
  const areas = paths.map((path) => basename(path, ".md"));
  const list = new Intl.ListFormat("en-GB").format(areas);
  const what = list.length > 45 ? `${areas.length} areas` : list;
  return format({ message: `docs: Specify ${what}`, why: [], ...credit }, top);
}

const blob = (top: string, commit: string, path: string) =>
  git(["rev-parse", "-q", "--verify", `${commit}:${path}`], top).out.trim();

function writeLine(plan: Plan, edit: (line: string) => string): void {
  editStatus(plan, (text) => {
    if (!/^spec: .*$/m.test(text)) throw new Refused(`no spec: line in ${join(plan.folder, "status.md")}`);
    return text.replace(/^spec: .*$/m, edit);
  });
}

/** Says which of a plan's specs a PR's commits took away or renamed, so no PR built on it waits for them. */
export function markGone(plan: Plan, work: Work, top: string): void {
  const gone = specsIn(plan, work).filter(({ path, copy, isGone }) => !copy && !isGone && !blob(top, "HEAD", path));
  if (!gone.length) return;
  const marked = (spec: SpecAt) =>
    !spec.copy && gone.some(({ repo, path }) => repo === spec.repo && path === spec.path)
      ? { ...spec, isGone: true }
      : spec;
  writeLine(plan, (line) =>
    line.replace(/^(spec: [^:]*: ).*/, (_, state: string) => state + listed(readSpecs(line).map(marked))),
  );
}

/**
 * Refuses a PR whose plan's specs aren't where it's built: nothing is ever built without them. An older plan's later PRs
 * have them from the first one's branch, for their first commit to take in.
 */
export function needSpecs(plan: Plan, work: Work, top: string, base: string): void {
  const holder = isOld(plan) ? holderOf(plan, work) : undefined;
  const missing = specsIn(plan, work).filter(({ path, isGone }) =>
    holder ? !holds(top, holder, path) : !isGone && !blob(top, "HEAD", path),
  );
  if (!missing.length) return;
  const said = missing.map(({ path }) => path).join(", ");
  if (!holder)
    throw new Refused(
      `Not started: ${said}, which ${plan.name} agreed, isn't on ${work.branch} in ${top}, nor on another of the plan's branches that git has here. It's on a branch that's none of them → this one's \`base:\` is that branch. Else stop and tell the user.`,
    );
  const moved = missing.filter(({ path, from = "" }) => blob(top, "HEAD", path) !== blob(top, from, path));
  if (moved.length)
    throw new Refused(
      `Not started: ${base} changed ${moved.map(({ path }) => path).join(", ")} since ${plan.name} was agreed. \`plan\` skill on ${plan.folder}, to revise it, then stop.`,
    );
  for (const { path } of missing) {
    mkdirSync(dirname(join(top, path)), { recursive: true });
    writeFileSync(join(top, path), run("git", ["show", `${holder}:${path}`], top).out);
  }
}

/** The branch a plan's specs are on until it merges: that of its last PR begun in the repo. */
function holderOf(plan: Plan, { repo, branch }: Work): string | undefined {
  const begun = plan.prs.findLast(
    ({ work, state }) => work && same(work.repo, repo) && work.branch !== branch && /^(committed|open)$/.test(state),
  )?.work?.branch;
  const refs = begun ? [headOf(begun), originsOf(begun)] : [];
  return refs.find((ref) => git(["rev-parse", "-q", "--verify", `${ref}^{commit}`], repo).code === 0);
}

/** Whether a checkout has a spec as another branch does, or a later version of it. */
function holds(top: string, branch: string, path: string): boolean {
  if (blob(top, "HEAD", path) === blob(top, branch, path)) return true;
  const last = ask(["rev-list", "-1", branch, "--", path], top);
  return last !== "" && git(["merge-base", "--is-ancestor", last, "HEAD"], top).code === 0;
}

/** Whether none of a plan's PRs in a repo has been started. */
export const isFirst = (plan: Plan, { repo }: Work): boolean =>
  !plan.prs.some(({ work, state }) => work && same(work.repo, repo) && state !== "todo");

/** The PR whose branch has a plan's specs in a repo from the start: the first there, as `plan open` cut it. */
export const holding = (plan: Plan, { repo }: Work): Pr | undefined =>
  isOld(plan) ? undefined : plan.prs.find(({ work }) => work && plan.specs.length && same(work.repo, repo));

/** Before a later PR is the first started in its repo, brings the branch it gets the specs from up to date. */
export function freshen(caller: Caller, plan: Plan, pr: Pr, work: Work): void {
  const holder = holding(plan, work);
  if (!holder?.work || holder === pr || !isFirst(plan, work) || !specsOf(plan, work).length) return;
  const base = baseOf(plan, holder);
  const { top } = takeCheckout(caller.cwd, plan, holder, base);
  bringUpToDate(plan, holder, top, base);
}

/** Whether a plan was written when its specs were still kept in its folder, and nothing of it is built in this repo. */
export function refuseOld(plan: Plan, work: Work): void {
  const old = plan.specs.some(({ repo, copy }) => copy && repo === named(repoOf(work)));
  if (old && isFirst(plan, work))
    throw new Refused(
      `Not started: ${plan.name}'s specs are in ${join(plan.folder, "specs")}, from before a plan had them on its branch. \`plan\` skill on ${plan.folder}, to revise it: they move there, with nothing else changed. Then stop.`,
    );
}

/**
 * Brings a branch cut while the plan was written up to date with its base before its PR is built. Before a repo's first,
 * a spec of the plan's that someone else changed there meanwhile stops it with nothing moved: git would join two changes
 * to different paragraphs without a word, whatever they say. Later on the plan's own PRs change them there. What came
 * from another PR goes, since its base has that by now, maybe further on. A branch with more on it than that and the
 * plan's specs is a session's own, so it's left to be rebased when it lands.
 */
export function bringUpToDate(plan: Plan, pr: Pr, top: string, base: string): void {
  const work = workOf(plan, pr);
  const specs = specsOf(plan, work);
  const isOpen = changes(top).filter(({ path }) => specs.includes(path));
  if (isOpen.length)
    throw new Refused(
      `Not started: ${isOpen.map(({ path }) => path).join(", ")} in ${top} has a change nobody approved. The plan's → \`plan\` skill on ${plan.folder}, to revise it; else stop and ask whose it is.`,
    );
  const at = standing(plan, pr, work, top, base);
  const { onto, point, isBehind, isOwn } = at;
  const moved = specs.filter((path) => {
    if (!isFirst(plan, work)) return false;
    const now = blob(top, onto, path);
    return now !== blob(top, point, path) && now !== blob(top, "HEAD", path);
  });
  if (moved.length)
    throw new Refused(
      `Not started, nothing moved: ${base} changed ${moved.join(", ")} since ${plan.name} was agreed. \`plan\` skill on ${plan.folder}, to revise it: first ${rebasing(at)} in ${top}, then each of these read whole. Then stop.`,
    );
  if (!isBehind || !isOwn) return;
  const waiting = uncommitted(top);
  if (waiting.length)
    throw new Refused(
      `Not started: ${base} has moved on, and ${top} can't be brought up to date over uncommitted changes: ${waiting.join(", ")}. Stop, and ask what they are.`,
    );
  const { code, out, err } = git(["rebase", "-q", ...upstream(at)], top);
  if (!code) return;
  git(["rebase", "--abort"], top);
  throw new Refused(
    `Not started: ${work.branch} can't be rebased onto ${at.said}, and is as it was. \`plan\` skill on ${plan.folder}, to revise it: first ${rebasing(at)} in ${top}. Then stop.\n\n${`${out}${err}`.trim()}`,
  );
}
