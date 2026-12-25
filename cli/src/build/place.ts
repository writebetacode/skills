import { basename, isAbsolute, resolve } from "node:path";
import { mainCheckout } from "../repo/repo.ts";
import { type Caller, git, quote, Refused, same } from "../shell.ts";
import { activePlans, isWritten, type Plan, type Pr, readPlan } from "./plan.ts";
import { requestOn } from "./request.ts";

/** The plan named, by its folder or its name, or the request under way on the branch checked out here. */
export function findPlan(caller: Caller, named: string): Plan {
  const { cwd } = caller;
  const path = isAbsolute(named) ? named : resolve(cwd, named);
  if (isWritten(path)) return readPlan(path);
  const active = activePlans();
  const [found, twin] = active.filter((folder) => basename(folder) === named || same(folder, path));
  if (found && !twin) return readPlan(found);
  const request = requestHere(caller);
  if (!found && request?.name === named) return request;
  const list = active.map((folder) => `- ${basename(folder)}: ${folder}`).join("\n");
  throw new Refused(`no active plan called ${named}${active.length ? `, only:\n${list}` : ", nor any other"}`);
}

/** `drafts`: those still being written, which nobody can build yet. */
export type Choice = { ready: Plan[]; drafts: string[] };

/**
 * What could be built when no plan is named: every approved plan still active, this repo's first, and a request under
 * way on the branch checked out here. The branch never picks one of several: guessing from it would build the wrong plan
 * just when the user came to start another.
 */
export function choices(caller: Caller): Choice {
  const active = activePlans();
  const plans = active.filter(isWritten).map(readPlan);
  const main = mainCheckout(caller.cwd);
  const isHere = (plan: Plan) =>
    main !== undefined && plan.prs.some(({ work }) => work !== undefined && same(work.repo, main));
  const approved = plans.filter(({ approved }) => approved);
  const request = requestHere(caller);
  const ready = [
    ...(request?.prs.some(({ state }) => state === "building") || !approved.length ? [request] : []),
    ...approved.filter(isHere),
    ...approved.filter((plan) => !isHere(plan)),
  ].filter((plan) => plan !== undefined);
  const drafts = active.filter((folder) => !approved.some((plan) => plan.folder === folder));
  if (ready.length || drafts.some(isWritten)) return { ready, drafts };
  const start = `${quote(caller.wbc)} start '<type>/[<ticket>-]<name>' --criterion '<…>' --check '<command>'`;
  throw new Refused(`no plan is active, and no request was started on this branch. To start one:\n${start}`);
}

/** Whether a word names a plan here: its folder, or an active plan's name. */
export function isPlan({ cwd }: Caller, named: string): boolean {
  return isWritten(resolve(cwd, named)) || activePlans().some((folder) => basename(folder) === named);
}

const branchHere = (cwd: string) => git(["branch", "--show-current"], cwd).out.trim();

function requestHere({ cwd }: Caller): Plan | undefined {
  const branch = branchHere(cwd);
  const main = mainCheckout(cwd);
  const folder = branch && main ? requestOn(main, branch) : undefined;
  return folder ? readPlan(folder) : undefined;
}

/**
 * The plan whose PR's branch is checked out here, or the request started on it. Follow-up work shares its branch with
 * what came before, so the one being built comes first.
 */
export function placeHere({ cwd }: Caller): Plan | undefined {
  const branch = branchHere(cwd);
  const main = mainCheckout(cwd);
  return branch && main ? placeOn(main, branch)?.plan : undefined;
}

/** The plan or request a branch of a repo is for, and its PR there. */
export function placeOn(main: string, branch: string): { plan: Plan; pr: Pr } | undefined {
  const request = requestOn(main, branch);
  const places = [...activePlans().filter(isWritten), ...(request ? [request] : [])].map(readPlan).flatMap((plan) => {
    const pr = plan.prs.find(({ work }) => work?.branch === branch && same(work.repo, main));
    return pr ? [{ plan, pr }] : [];
  });
  return places.find(({ pr }) => pr.state === "building") ?? places[0];
}
