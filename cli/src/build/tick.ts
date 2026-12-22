import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { writeWhole } from "../shell.ts";
import type { Plan, Pr, Task } from "./plan.ts";

/** Every file a PR's progress is recorded in. */
export const recordsOf = ({ folder }: Plan, { id }: Pr) =>
  [join(folder, "status.md"), join(folder, "tasks", `${id}.md`), join(folder, "tickets", `${id}.md`)].filter((file) =>
    existsSync(file),
  );

/** Ticks a task's criteria in its tasks file and its ticket. */
export function tick(plan: Plan, pr: Pr, { left }: Task): void {
  for (const file of recordsOf(plan, pr)) {
    const lines = readFileSync(file, "utf8").split("\n");
    const ticked = lines.map((line) => {
      const [, text] = /^- \[ \] (.+)$/.exec(line) ?? [];
      return text !== undefined && left.includes(text) ? `- [x] ${text}` : line;
    });
    writeWhole(file, ticked.join("\n"));
  }
}
