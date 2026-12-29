import { existsSync } from "node:fs";
import { join } from "node:path";
import { type Caller, locked, readText, writeWhole } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { noteOrder } from "./order.ts";
import { findPlan } from "./place.ts";
import { LINE, type Plan, type Pr, prOf, type State, type Task } from "./plan.ts";

/** Every file a PR's progress is recorded in. */
export const recordsOf = ({ folder }: Plan, { id }: Pr) =>
  [join(folder, "status.md"), join(folder, "tasks", `${id}.md`), join(folder, "tickets", `${id}.md`)].filter((file) =>
    existsSync(file),
  );

/**
 * Ticks a task's criteria in its tasks file and its ticket, once each and never another task's in the same words. Neither
 * file is any other PR's, so no lock. The tasks file goes last: it says the task is done, so what stops this before then
 * leaves it to do again.
 */
export function tick(plan: Plan, pr: Pr, { number, left }: Task): void {
  for (const file of recordsOf(plan, pr).reverse()) {
    const text = readText(file);
    const due = [...left];
    let task: number | undefined;
    const lines = text.split("\n").map((line) => {
      const [, own] = /^## (\d+)\. /.exec(line) ?? [];
      if (own) task = Number(own);
      const [, criterion = ""] = /^- \[ \] (.+)$/.exec(line) ?? [];
      if (!due.includes(criterion) || (task ?? number) !== number) return line;
      due.splice(due.indexOf(criterion), 1);
      return `- [x] ${criterion}`;
    });
    const ticked = lines.join("\n");
    // status.md has none, and another session may be writing it.
    if (ticked !== text) writeWhole(file, ticked);
  }
}

/** Changes a plan's status.md, which every session building the plan writes: read and written under one lock. */
export function editStatus({ folder }: Plan, edit: (text: string) => string): void {
  const file = join(folder, "status.md");
  locked(file, () => writeWhole(file, edit(readText(file))));
}

type Mark = { state?: State | `open ${string}`; ticket?: string };

/** Puts a PR's state or ticket on its line in status.md, in place of the one there, and gives what the line says. */
function record(plan: Plan, pr: Pr, { state, ticket }: Mark): string {
  let said = "";
  editStatus(plan, (text) =>
    text.replaceAll(new RegExp(LINE, "gm"), (line, id: string, had: string | undefined, was: string) => {
      if (id !== pr.id) return line;
      const beside = ticket ?? had;
      said = `${id}${beside ? ` (${beside})` : ""}: ${state ?? was}`;
      return `- ${said}`;
    }),
  );
  return `${plan.name}: ${said}`;
}

export const setState = (plan: Plan, pr: Pr, state: State): string => record(plan, pr, { state });

export const MARKS = "(open <url> | merged | ticket <key | URL>)";

/** Marks what happened to a plan's PR outside its build: opened, merged or given a ticket. */
export function mark(caller: Caller, named: string, id: string, [what, value, ...more]: string[]): string {
  const given = more.length ? undefined : markFrom(what, value);
  if (!given) throw new UsageError(`a PR is marked ${MARKS}, the URL whole`);
  const plan = findPlan(caller, named);
  const said = record(plan, prOf(plan, id), given);
  // Its branch may have been renamed for the ticket.
  if (given.ticket) noteOrder(plan);
  return said;
}

function markFrom(what: string | undefined, value: string | undefined): Mark | undefined {
  if (what === "merged" && value === undefined) return { state: "merged" };
  if (what === "open" && value && /^https?:\/\/\S+$/.test(value)) return { state: `open ${value}` };
  return what === "ticket" && value && /^[^\s()]+$/.test(value) ? { ticket: value } : undefined;
}
