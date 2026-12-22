import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { mainCheckout } from "./repo.ts";
import { NO_CHECKS, nameOf } from "./request.ts";
import { git, Refused, same, script } from "./shell.ts";

// A plan's files, as skills/plan/SKILL.md and skills/plan/tasks.md lay them out. They're the only record of where it
// stands, so everything here is read afresh each time.

export type State = "todo" | "building" | "committed" | "open" | "merged";
export type Task = { number: number; title: string; text: string; left: string[] };
export type Work = {
  title: string;
  repo: string;
  branch: string;
  base: string;
  /** Whether the repo's checks were found: a repo with none has `check: none`. */
  kept: boolean;
  checks: string[];
  tasks: Task[];
};
export type Pr = { id: string; state: State; work: Work | undefined };
export type Plan = { name: string; folder: string; approved: boolean; request: boolean; prs: Pr[] };

const LINE = /^- (\S+?)(?: \(.*\))?: (todo|building|committed|open|merged)\b/;

/** Whether a plan's folder has its status yet: one still being written has only its note. */
export const isWritten = (folder: string) => existsSync(join(folder, "status.md"));

export function readPlan(folder: string): Plan {
  const file = join(folder, "status.md");
  if (!isWritten(folder)) throw new Refused(`no status.md in ${folder}: it's still being written, or isn't a plan`);
  const lines = readFileSync(file, "utf8").split("\n");
  const branch = lines.find((line) => line.startsWith("request: "))?.slice("request: ".length);
  const request = branch !== undefined;
  const prs = lines.flatMap((line): Pr[] => {
    const [, id, state] = LINE.exec(line) ?? [];
    return id && state ? [{ id, state: state as State, work: readWork(join(folder, "tasks", `${id}.md`)) }] : [];
  });
  const approved = request || lines.some((line) => /^spec: approved\b/.test(line));
  return { name: request ? nameOf(branch) : basename(folder), folder, approved, request, prs };
}

function readWork(file: string): Work | undefined {
  if (!existsSync(file)) return undefined;
  const [head = "", ...sections] = readFileSync(file, "utf8").split(/^(?=## \d+\. )/m);
  const field = (name: string) => new RegExp(`^${name}: (.+)$`, "m").exec(head)?.[1]?.trim() ?? "";
  const checks = [...head.matchAll(/^check: (.+)$/gm)].map((match) => match[1] ?? "");
  return {
    title: /^# (?:\d+: )?(.+)$/m.exec(head)?.[1]?.trim() ?? "",
    // `repo: <name> <local path>`
    repo: field("repo").replace(/^\S+\s+/, ""),
    branch: field("branch"),
    base: field("base"),
    kept: checks.length > 0,
    checks: checks.filter((check) => check !== NO_CHECKS),
    tasks: sections.map((text) => {
      const [, number = "0", title = ""] = /^## (\d+)\. (.*)$/m.exec(text) ?? [];
      const left = [...text.matchAll(/^- \[ \] (.+)$/gm)].map((match) => match[1] ?? "");
      return { number: Number(number), title: title.trim(), text: text.trimEnd(), left };
    }),
  };
}

export function workOf(plan: Plan, pr: Pr): Work {
  if (!pr.work) throw new Refused(`no tasks/${pr.id}.md in ${plan.folder}`);
  return pr.work;
}

/** The branch a PR goes on: its own base, or while that's a merged PR's branch, that PR's base. */
export function baseOf(plan: Plan, pr: Pr): string {
  let { base } = workOf(plan, pr);
  for (const _ of plan.prs) {
    const below = plan.prs.find((other) => other !== pr && other.state === "merged" && other.work?.branch === base);
    if (!below?.work) break;
    base = below.work.base;
  }
  return base;
}

/** Where a PR is worked on: this checkout when it's one of the PR's repo (a worktree too), else the repo's own path. */
export function checkoutOf(work: Work, cwd: string): { top: string; here: boolean } {
  const main = mainCheckout(cwd);
  if (main && same(main, work.repo)) {
    return { top: git(["rev-parse", "--show-toplevel"], cwd).out.trim(), here: true };
  }
  if (!existsSync(work.repo)) throw new Refused(`the PR's repo isn't at ${work.repo}`);
  return { top: work.repo, here: false };
}

/** The plan's specs that belong in a repo, by their path there. */
export function specsOf(plan: Plan, work: Work): string[] {
  if (plan.request) return [];
  const { code, out, err } = script("vault-plan-specs.sh", ["list", plan.folder, basename(work.repo)], plan.folder);
  if (code) throw new Refused(err.trim());
  return out.split("\n").flatMap((line) => line.split(" ")[3] ?? []);
}

/** The folders of the vault's active plans, newest first; none with no vault. */
export function activePlans(cwd: string): string[] {
  const { code, out, err } = script("vault-find.sh", ["--type", "plan", "--status", "active"], cwd);
  if (code === 2 && /no knowledge vault set/.test(err)) return [];
  if (code) throw new Refused(err.trim());
  return out.split("\n").flatMap((line) => (line ? dirname(line.split("\t")[0] ?? "") : []));
}
