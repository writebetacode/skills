import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { folderAt, Refused, same } from "../shell.ts";
import { findNotes } from "../vault/find.ts";
import { vaultIfSet } from "../vault/root.ts";
import { NO_CHECKS, nameOf } from "./request.ts";

// A plan's files, as skills/plan/SKILL.md and skills/plan/tasks.md lay them out. They're the only record of where it
// stands, so everything here is read afresh each time.

const STATES = ["todo", "building", "committed", "open", "merged"] as const;
export type State = (typeof STATES)[number];
export type Task = { number: number; title: string; text: string; left: string[] };
export type Work = {
  title: string;
  repo: string;
  branch: string;
  base: string;
  /** The PRs it needs, by number: none, or no line at all in an older plan, which goes by its base alone. */
  needs: string[] | undefined;
  /** The AI tool to build it, by its command: any, with none named. */
  cli: string | undefined;
  /** Whether the repo's checks were found: a repo with none has `check: none`. */
  kept: boolean;
  checks: string[];
  /** What makes a fresh checkout ready for them, an install say. */
  setup: string[];
  tasks: Task[];
};
/** `url`: an open one's. */
export type Pr = { id: string; state: State; url: string | undefined; work: Work | undefined };
/**
 * A spec a plan agreed: its repo's name and its path there. `isGone`: agreed to go. `copy` and `from`, for an older plan:
 * its name in the plan's folder and the commit it was begun from.
 */
export type SpecAt = { repo: string; path: string; isGone?: boolean; copy?: string; from?: string };
export type Plan = {
  name: string;
  folder: string;
  approved: boolean;
  request: boolean;
  specs: SpecAt[];
  prs: Pr[];
};

/** A PR's line in status.md: its id, its ticket when it has one of its own, and its state, `open` with its URL. */
export const LINE = /^- (\S+?)(?: \((.*)\))?: ((?:todo|building|committed|open|merged)\b.*)/;

/** Whether a plan's folder has its status yet: one still being written has only its note. */
export const isWritten = (folder: string) => existsSync(join(folder, "status.md"));

export function readPlan(folder: string): Plan {
  const file = join(folder, "status.md");
  if (!isWritten(folder)) throw new Refused(`no status.md in ${folder}: it's still being written, or isn't a plan`);
  const lines = readFileSync(file, "utf8").split("\n");
  const branch = lines.find((line) => line.startsWith("request: "))?.slice("request: ".length);
  const request = branch !== undefined;
  const prs = lines.flatMap((line): Pr[] => {
    const [, id, , whole] = LINE.exec(line) ?? [];
    const state = STATES.find((each) => each === whole?.split(/\W/)[0]);
    if (!id || !state) return [];
    const url = /^open (\S+)/.exec(whole ?? "")?.[1];
    return [{ id, state, url, work: readWork(join(folder, "tasks", `${id}.md`)) }];
  });
  const approved = request || lines.some((line) => /^spec: approved\b/.test(line));
  const specs = readSpecs(lines.find((line) => line.startsWith("spec: ")) ?? "");
  return { name: request ? nameOf(branch) : basename(folder), folder, approved, request, specs, prs };
}

/**
 * The specs on a `spec: <state>: <repo> <path>[ (deleted)], …` line, a path that holds a comma in quotes; an older plan's:
 * `<area> <repo>@<commit> <path>`.
 */
export function readSpecs(line: string): SpecAt[] {
  const [, list = ""] = /^spec: [^:]*: (.*)$/.exec(line) ?? [];
  const entries = [...list.matchAll(/(\S+ "(?:[^"\\]|\\.)*"(?: \(deleted\))?|.+?)(?:, |$)/g)];
  return entries.flatMap(([, entry = ""]): SpecAt[] => {
    const [, copy, home, from, was] = /^(\S+) ([^\s@/"]+)@(\S+) (\S+)$/.exec(entry) ?? [];
    if (copy && home && from && was) return [{ repo: home, path: was, copy, from }];
    const [, repo, said, gone] = /^(\S+) (.+?)( \(deleted\))?$/.exec(entry) ?? [];
    if (!repo || !said) return [];
    const path = /^".*"$/.test(said) ? said.slice(1, -1).replaceAll(/\\(.)/g, "$1") : said;
    return [{ repo, path, ...(gone ? { isGone: true } : {}) }];
  });
}

/** The same specs as that line has them. */
export const listed = (specs: SpecAt[]): string =>
  specs
    .map(({ repo, path, isGone, copy, from }) => {
      if (copy) return `${copy} ${repo}@${from} ${path}`;
      const said = /^"|, /.test(path) ? `"${path.replaceAll(/["\\]/g, "\\$&")}"` : path;
      return `${repo} ${said}${isGone ? " (deleted)" : ""}`;
    })
    .join(", ");

/** Whether a plan was written when its specs were still kept in its folder. */
export const isOld = (plan: Plan): boolean => plan.specs.some(({ copy }) => copy !== undefined);

/** A repo's name on that line, from its main checkout: one word. */
export const named = (main: string): string => basename(main).replaceAll(/\s/g, "-");

function readWork(file: string): Work | undefined {
  if (!existsSync(file)) return undefined;
  const [head = "", ...sections] = readFileSync(file, "utf8").split(/^(?=## \d+\. )/m);
  const field = (name: string) => new RegExp(`^${name}: (.+)$`, "m").exec(head)?.[1]?.trim() ?? "";
  const all = (name: string) => [...head.matchAll(new RegExp(`^${name}: (.+)$`, "gm"))].map((match) => match[1] ?? "");
  const checks = all("check");
  const needs = field("needs");
  return {
    title: /^# (?:\d+: )?(.+)$/m.exec(head)?.[1]?.trim() ?? "",
    // `repo: <name> <local path>`
    repo: folderAt("/", field("repo").replace(/^\S+\s+/, "")),
    branch: field("branch"),
    base: field("base"),
    needs: needs ? needs.split(/[,\s]+/).filter((name) => name && name !== "none") : undefined,
    cli: field("cli") || undefined,
    kept: checks.length > 0,
    checks: checks.filter((check) => check !== NO_CHECKS),
    setup: all("setup"),
    tasks: sections.map((text) => {
      const [, number = "0", title = ""] = /^## (\d+)\. (.*)$/m.exec(text) ?? [];
      const left = [...text.matchAll(/^- \[ \] (.+)$/gm)].map((match) => match[1] ?? "");
      return { number: Number(number), title: title.trim(), text: text.trimEnd(), left };
    }),
  };
}

export function prOf(plan: Plan, id: string): Pr {
  const pr = plan.prs.find((each) => each.id === id);
  if (!pr) throw new Refused(`no PR ${id} in ${plan.name}, only: ${plan.prs.map((each) => each.id).join(", ")}`);
  return pr;
}

export function workOf(plan: Plan, pr: Pr): Work {
  if (!pr.work) throw new Refused(`no tasks/${pr.id}.md in ${plan.folder}`);
  return pr.work;
}

/** The plan's PR whose branch this one goes on. */
export const below = (plan: Plan, pr: Pr): Pr | undefined =>
  plan.prs.find(
    (other) => other !== pr && pr.work && other.work?.branch === pr.work.base && same(other.work.repo, pr.work.repo),
  );

/** The branch a PR goes on: its own base, or while that's a merged PR's branch, that PR's base. */
export function baseOf(plan: Plan, pr: Pr, goesThrough = (on: Pr) => on.state === "merged"): string {
  let at = pr;
  for (const _ of plan.prs) {
    const on = below(plan, at);
    if (!on || !goesThrough(on)) break;
    at = on;
  }
  return workOf(plan, at).base;
}

/** The plan's specs that belong in a repo, by their path there. */
export const specsOf = (plan: Plan, work: Work): string[] => specsIn(plan, work).map(({ path }) => path);

export const specsIn = (plan: Plan, work: Work): SpecAt[] => plan.specs.filter(({ repo }) => repo === named(work.repo));

/** The folders of the vault's active plans, newest first; none with no vault. */
export function activePlans(): string[] {
  const vault = vaultIfSet();
  return vault ? findNotes(vault, { names: [], type: "plan", status: "active" }).map(({ path }) => dirname(path)) : [];
}
