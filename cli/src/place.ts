import { existsSync } from "node:fs";
import { basename, isAbsolute, join, resolve } from "node:path";
import { activePlans, type Plan, readPlan } from "./plan.ts";
import { requestOn } from "./request.ts";
import { type Caller, git, mainCheckout, quote, Refused, same } from "./shell.ts";

/** The plan meant: the one named; else the one whose branch is checked out; else the only active one. */
export function findPlan(caller: Caller, named: string | undefined): Plan {
  const { cwd } = caller;
  if (named !== undefined) {
    const path = isAbsolute(named) ? named : resolve(cwd, named);
    if (existsSync(join(path, "status.md"))) return readPlan(path);
  }
  const active = activePlans(cwd);
  if (named !== undefined) {
    const found = active.filter((folder) => basename(folder) === named);
    if (found.length === 1 && found[0]) return readPlan(found[0]);
    throw new Refused(
      `no active plan called ${named}${active.length ? `, only:\n${list(active)}` : ", nor any other"}`,
    );
  }
  const here = placeHere(caller, active);
  if (here) return here;
  if (active.length === 1 && active[0]) return readPlan(active[0]);
  if (active.length) throw new Refused(`several active plans, so name one, \`wbc next <plan>\`:\n${list(active)}`);
  const start = `${quote(caller.wbc)} start '<type>/[<ticket>-]<name>' --criterion '<…>' --check '<command>'`;
  throw new Refused(`no plan is active, and no request was started on this branch. To start one:\n${start}`);
}

/** Whether a word names a plan here: its folder, or an active plan's name. */
export function isPlan({ cwd }: Caller, named: string): boolean {
  return (
    existsSync(join(resolve(cwd, named), "status.md")) || activePlans(cwd).some((folder) => basename(folder) === named)
  );
}

/** The plan whose PR's branch is checked out here, or the request started on it. */
export function placeHere({ cwd }: Caller, active: string[] = activePlans(cwd)): Plan | undefined {
  const branch = git(["branch", "--show-current"], cwd).out.trim();
  const main = mainCheckout(cwd);
  if (!branch || !main) return undefined;
  const mine = (plan: Plan) => plan.prs.some(({ work }) => work?.branch === branch && same(work.repo, main));
  const plan = active.map(readPlan).find(mine);
  if (plan) return plan;
  const request = requestOn(main, branch);
  return request ? readPlan(request) : undefined;
}

const list = (folders: string[]) => folders.map((folder) => `- ${basename(folder)}: ${folder}`).join("\n");
