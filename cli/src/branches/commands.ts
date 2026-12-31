import { placeOn } from "../build/place.ts";
import { checkOut } from "../build/start.ts";
import { setState } from "../build/tick.ts";
import { mainCheckout } from "../repo/repo.ts";
import { type Command, command, flag, text } from "../usage.ts";
import { mergeBranch, newBranch, pruneBranches, rebaseBranch, renameBranch } from "./branch.ts";
import { addCopy, removeCopy } from "./copy.ts";

export const BRANCH: Record<string, Command> = {
  "branch new": command({
    usage: "branch new <branch> [<base>]",
    least: 1,
    most: 2,
    run: ({ cwd }, { words: [name = "", base] }) => `${name} from ${newBranch(cwd, name, base)}`,
  }),
  "branch rename": command({
    usage: "branch rename <branch> <new name>",
    least: 2,
    run: ({ cwd }, { words: [from = "", to = ""] }) => renameBranch(cwd, from, to),
  }),
  "branch prune": command({
    ends: true,
    usage: "branch prune [--base <branch>] <branch>…",
    options: { base: text },
    least: 1,
    most: Number.POSITIVE_INFINITY,
    run: ({ cwd }, { words, flags }) => pruneBranches(cwd, words, flags.base),
  }),
  "branch checkout": command({
    usage: "branch checkout <plan> <PR's id>",
    least: 2,
    run: (caller, { words: [plan = "", id = ""] }) => checkOut(caller, plan, id),
  }),
  "branch merge": command({
    usage: "branch merge <branch> <base>",
    least: 2,
    run: ({ cwd }, { words: [name = "", base = ""] }) => {
      const main = mainCheckout(cwd);
      const place = main ? placeOn(main, name) : undefined;
      const work = place?.pr.work;
      const said = mergeBranch(cwd, name, base, work?.kept ? work.checks : undefined);
      // A request is over once its branch is gone, so only a plan's PR has more to say.
      return place && !place.plan.request ? `${said}\n${setState(place.plan, place.pr, "merged")}` : said;
    },
  }),
  "branch rebase": command({
    usage: "branch rebase <base>",
    least: 1,
    run: ({ cwd }, { words: [base = ""] }) => rebaseBranch(cwd, base),
  }),
  "copy add": command({
    usage: "copy add [--changes]",
    options: { changes: flag },
    run: ({ cwd }, { flags }) => addCopy(cwd, flags.changes),
  }),
  "copy remove": command({
    usage: "copy remove <path>",
    least: 1,
    run: ({ cwd }, { words: [path = ""] }) => {
      removeCopy(cwd, path);
      return "";
    },
  }),
};
