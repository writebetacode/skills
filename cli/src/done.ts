import { accessSync, constants, existsSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { format, type Message } from "./message.ts";
import { stepOf } from "./next.ts";
import { findPlan, placeHere } from "./place.ts";
import { type Plan, type Pr, readPlan, specsOf, type Task, workOf } from "./plan.ts";
import { mainCheckout } from "./repo.ts";
import {
  ask,
  type Caller,
  type Change,
  changes,
  git,
  Refused,
  run,
  runCheck,
  same,
  script,
  writeWhole,
} from "./shell.ts";
import { setState } from "./start.ts";
import * as steps from "./steps.ts";

/** `plan` and `task`: those the step was printed for. */
export type Done = { plan: string | undefined; task: number | undefined } & (
  | { changes: false }
  | ({ changes: true; files: string[] } & Message)
);

/** Finishes the step under way: proves it with the repo's checks, commits it, records it, and gives the next one. */
export function done(caller: Caller, request: Done): string {
  const { cwd } = caller;
  const branch = git(["branch", "--show-current"], cwd).out.trim();
  const plan = request.plan === undefined ? placeHere(caller) : findPlan(caller, request.plan);
  const main = mainCheckout(cwd);
  const pr = plan?.prs.find(
    ({ work, state }) =>
      work?.branch === branch && main && same(work.repo, main) && /^(building|committed)$/.test(state),
  );
  const nothing = "Nothing committed or ticked:";
  if (!plan || !pr) {
    if (!plan || request.plan === undefined)
      throw new Refused(`nothing is being built on ${branch || "this commit, with no branch checked out"}`);
    throw new Refused(
      `${nothing} ${plan.name} isn't being built in ${cwd}, on ${branch || "no branch"}. Where it stands:\n\n${stepOf(caller, plan)}`,
    );
  }
  const work = workOf(plan, pr);
  if (!work.kept) throw new Refused(pr.state === "building" ? stepOf(caller, plan) : steps.noChecks(plan, pr));
  const task = underWay(pr);
  const after = () => stepOf(caller, readPlan(plan.folder));
  const isOver = (what: string) =>
    new Refused(
      `${nothing} ${what} isn't the one to finish, here or in another session it's done already. Where ${plan.name} stands:\n\n${after()}`,
    );
  if (request.task !== undefined && request.task !== task?.number) throw isOver(`task ${request.task}`);

  if (!request.changes) {
    if (task) throw new Refused(`task ${task.number} (${task.title}) isn't done, so it can't be passed over`);
    setState(plan, pr, "committed");
    return after();
  }

  const top = ask(["rev-parse", "--show-toplevel"], cwd);
  const { subject, text } = format(request, top);
  const specs = specsOf(plan, work);
  const files = named(request.files, cwd, top, specs);
  for (const file of recordsOf(plan, pr)) writable(file);
  proveAll(work.checks, top);
  // The checks take a while, and another session may have finished the same step meanwhile.
  const now = readPlan(plan.folder).prs.find(({ id }) => id === pr.id);
  if (now?.state !== pr.state || underWay(now)?.number !== task?.number)
    throw isOver(task ? `task ${task.number}` : "the review");
  commit(files, text, top);
  if (!plan.request) script("sync-specs.sh", ["--back", plan.folder], top);
  if (task) tick(plan, pr, task);
  else setState(plan, pr, "committed");

  const left = changes(top).map(({ path }) => path);
  const said = [`Committed ${ask(["rev-parse", "--short", "HEAD"], top)}: ${subject}`];
  if (left.length) said.push(`Still uncommitted: ${left.join(", ")}`);
  return `${said.join("\n")}\n\n${after()}`;
}

/** The task a PR is at, or nothing once each is done. */
const underWay = ({ state, work }: Pr): Task | undefined =>
  state === "building" ? work?.tasks.find(({ left }) => left.length) : undefined;

/** The changes to commit: the files named, and the plan's own specs not shipped yet. */
function named(files: string[], cwd: string, top: string, specs: string[]): Change[] {
  const all = changes(top);
  const paths = files.map((file) => fromTop(resolve(cwd, file), top));
  const wrong = paths.flatMap((path, i) => (all.some((change) => change.path === path) ? [] : [files[i]]));
  if (wrong.length) {
    const have = all.map(({ path }) => path).join(", ") || "none";
    throw new Refused(`${wrong.join(", ")}: no change there to commit. Name files, not folders. Changed: ${have}`);
  }
  const wanted = all.filter(({ path }) => paths.includes(path) || specs.includes(path));
  const others = all.filter((change) => change.staged && !wanted.includes(change));
  if (others.length) {
    const list = others.map(({ path }) => path).join(", ");
    throw new Refused(
      `${list}: staged already, and not named. This task's → name it too; else \`git restore --staged\` it.`,
    );
  }
  return wanted;
}

function fromTop(path: string, top: string): string {
  const direct = relative(top, path);
  if (!direct.startsWith("..") || !existsSync(dirname(path))) return direct;
  // The same folder by a linked path, like macOS's /tmp.
  return relative(top, join(realpathSync(dirname(path)), basename(path)));
}

/** Runs every check, so one try shows all that fail. */
function proveAll(checks: string[], top: string): void {
  const failed: string[] = [];
  let logs = "";
  checks.forEach((check, i) => {
    const { code, out, whole } = runCheck(check, top);
    if (!code) return;
    logs ||= mkdtempSync(join(tmpdir(), "wbc-checks-"));
    const log = join(logs, `${i + 1}.log`);
    writeFileSync(log, whole);
    failed.push(`${check}\nexit ${code}, all of it in ${log}\n${out}`);
  });
  if (!failed.length) return;
  throw new Refused(
    `Nothing committed or ticked: ${failed.length} of ${checks.length} checks failed. Fix the code, never the check or a test's meaning, then run the same command again.\n\n${failed.join("\n\n")}`,
  );
}

function commit(files: Change[], text: string, top: string): void {
  // What the index already has as deleted can't be added again.
  const paths = files.filter(({ gone }) => !gone).map(({ path }) => path);
  const stage = () => {
    if (paths.length) ask(["--literal-pathspecs", "add", "-A", "--", ...paths], top);
  };
  const attempt = () => run("git", ["commit", "-q", "-F", "-"], top, text);
  const rewritten = () => ask(["--literal-pathspecs", "diff", "--name-only", "--", ...paths], top);
  stage();
  let tried = attempt();
  if (tried.code && paths.length && rewritten()) {
    stage();
    tried = attempt();
  }
  if (!tried.code) return;
  git(["--literal-pathspecs", "reset", "-q", "--", ...files.map(({ path }) => path)], top);
  throw new Refused(
    `Nothing committed or ticked: git or a commit hook refused, any files it rewrote taken in and tried again already. A fault in this task's code → fix it, same command again. Anything else (a freeze, a key, a setup) → stop and tell the user. Never \`--no-verify\`.\n\n${`${tried.out}${tried.err}`.trim()}`,
  );
}

const recordsOf = ({ folder }: Plan, { id }: Pr) =>
  [join(folder, "status.md"), join(folder, "tasks", `${id}.md`), join(folder, "tickets", `${id}.md`)].filter((file) =>
    existsSync(file),
  );

/** Asked before the commit, since one that can't be recorded would be done twice. */
function writable(file: string): void {
  try {
    accessSync(file, constants.W_OK);
  } catch {
    throw new Refused(`Nothing committed: can't write to ${file}, where this step is recorded`);
  }
}

function tick(plan: Plan, pr: Pr, { left }: Task): void {
  for (const file of recordsOf(plan, pr)) {
    const lines = readFileSync(file, "utf8").split("\n");
    const ticked = lines.map((line) => {
      const [, text] = /^- \[ \] (.+)$/.exec(line) ?? [];
      return text !== undefined && left.includes(text) ? `- [x] ${text}` : line;
    });
    writeWhole(file, ticked.join("\n"));
  }
}
