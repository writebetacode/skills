import { basename, isAbsolute, resolve } from "node:path";
import { activePlans, isWritten, type Plan, readPlan } from "./plan.ts";
import { mainCheckout } from "./repo.ts";
import { requestOn } from "./request.ts";
import { type Caller, git, quote, Refused, same } from "./shell.ts";

/** The plan meant: the one named; else the one whose branch is checked out; else the only active one. */
export function findPlan(caller: Caller, named: string | undefined): Plan {
  const { cwd } = caller;
  if (named !== undefined) {
    const path = isAbsolute(named) ? named : resolve(cwd, named);
    if (isWritten(path)) return readPlan(path);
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
  const written = active.filter(isWritten);
  if (written.length === 1 && written[0]) return readPlan(written[0]);
  if (written.length) throw new Refused(`several active plans, so name one, \`wbc next <plan>\`:\n${list(written)}`);
  const start = `${quote(caller.wbc)} start '<type>/[<ticket>-]<name>' --criterion '<…>' --check '<command>'`;
  throw new Refused(`no plan is active, and no request was started on this branch. To start one:\n${start}`);
}

/** Whether a word names a plan here: its folder, or an active plan's name. */
export function isPlan({ cwd }: Caller, named: string): boolean {
  return isWritten(resolve(cwd, named)) || activePlans(cwd).some((folder) => basename(folder) === named);
}

/**
 * The plan whose PR's branch is checked out here, or the request started on it. Follow-up work shares its branch with
 * what came before, so the one being built comes first.
 */
export function placeHere({ cwd }: Caller, active: string[] = activePlans(cwd)): Plan | undefined {
  const branch = git(["branch", "--show-current"], cwd).out.trim();
  const main = mainCheckout(cwd);
  if (!branch || !main) return undefined;
  const request = requestOn(main, branch);
  const places = [...active.filter(isWritten), ...(request ? [request] : [])].map(readPlan).flatMap((plan) => {
    const pr = plan.prs.find(({ work }) => work?.branch === branch && same(work.repo, main));
    return pr ? [{ plan, pr }] : [];
  });
  return (places.find(({ pr }) => pr.state === "building") ?? places[0])?.plan;
}

const list = (folders: string[]) => folders.map((folder) => `- ${basename(folder)}: ${folder}`).join("\n");
