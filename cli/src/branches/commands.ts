import { placeOn } from "../build/place.ts";
import { checkOut } from "../build/start.ts";
import { mainCheckout } from "../repo/repo.ts";
import { type Command, command, flag, text } from "../usage.ts";
import { mergeBranch, newBranch, pruneBranches, rebaseBranch } from "./branch.ts";
import { addCopy, removeCopy } from "./copy.ts";

export const BRANCH: Record<string, Command> = {
  "branch new": command({
    usage: "branch new <branch> [<base>]",
    least: 1,
    most: 2,
    run: ({ cwd }, { words: [name = "", base] }) => `${name} from ${newBranch(cwd, name, base)}`,
  }),
  "branch prune": command({
    usage: "branch prune [--base <branch>] <branch>…",
    options: { base: text },
    least: 1,
    most: Number.POSITIVE_INFINITY,
    run: ({ cwd }, { words, flags }) => pruneBranches(cwd, words, flags.base),
  }),
  "branch checkout": command({
    usage: "branch checkout <plan> <PR's id>",
    least: 2,
    most: 2,
    run: (caller, { words: [plan = "", id = ""] }) => checkOut(caller, plan, id),
  }),
  "branch merge": command({
    usage: "branch merge <branch> <base>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [name = "", base = ""] }) => {
      const main = mainCheckout(cwd);
      const work = main ? placeOn(main, name)?.pr.work : undefined;
      return mergeBranch(cwd, name, base, work?.kept ? work.checks : undefined);
    },
  }),
  "branch rebase": command({
    usage: "branch rebase <base>",
    least: 1,
    most: 1,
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
    most: 1,
    run: ({ cwd }, { words: [path = ""] }) => {
      removeCopy(cwd, path);
      return "";
    },
  }),
};
