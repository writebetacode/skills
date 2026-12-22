import { mergeBranch, newBranch, pruneBranches, rebaseBranch } from "./branch.ts";
import { addCopy, removeCopy } from "./copy.ts";
import { type Command, command, flag, text } from "./usage.ts";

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
  "branch merge": command({
    usage: "branch merge <branch> <base>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [name = "", base = ""] }) => mergeBranch(cwd, name, base),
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
