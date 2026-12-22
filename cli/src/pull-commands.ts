import { linked } from "./hosts/pick.ts";
import { editPull, mergePull, openPull, pullBullets, pullChecks, pullLog, titles, viewPull } from "./pull.ts";
import { fetchReview } from "./review-file.ts";
import { replyTo, resolveThread, showThreads } from "./thread.ts";
import { viewTicket } from "./ticket.ts";
import { type Command, command, flag, many, text, UsageError } from "./usage.ts";

const PR = "<number, link or branch>";

export const PULL: Record<string, Command> = {
  "pr view": command({
    usage: `pr view [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => viewPull(cwd, given),
  }),
  "pr titles": command({ usage: "pr titles", run: ({ cwd }) => titles(cwd) }),
  "pr open": command({
    usage: "pr open --title '<title>' --body-file <file> [--base <branch>] [--draft]",
    options: { title: text, "body-file": text, base: text, draft: flag },
    run: ({ cwd }, { flags: { title, "body-file": file, base, draft } }) => {
      if (!title || !file) throw new UsageError("`wbc pr open` needs a --title and a --body-file");
      return openPull(cwd, { title, file, base, draft });
    },
  }),
  "pr edit": command({
    usage: `pr edit [${PR}] [--title '<title>'] [--section-file <file>] [--base <branch>] [--draft | --ready]`,
    options: { title: text, "section-file": text, base: text, draft: flag, ready: flag },
    most: 1,
    run: ({ cwd }, { words: [given], flags: { title, "section-file": file, base, draft, ready } }) => {
      if (draft && ready) throw new UsageError("--draft and --ready: one or the other");
      const isDraft = draft ? true : ready ? false : undefined;
      if (!title && !file && !base && isDraft === undefined) throw new UsageError("say what to change");
      return editPull(cwd, given, { title, file, base, draft: isDraft });
    },
  }),
  "pr checks": command({
    usage: `pr checks [${PR}] [--wait]`,
    options: { wait: flag },
    most: 1,
    run: ({ cwd }, { words: [given], flags }) => pullChecks(cwd, given, flags.wait),
  }),
  "pr log": command({
    usage: `pr log ${PR} <job>`,
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [given = "", job = ""] }) => pullLog(cwd, given, job),
  }),
  "pr bullets": command({
    usage: `pr bullets [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => pullBullets(cwd, given),
  }),
  "pr merge": command({
    usage: `pr merge [${PR}] (--why <bullet's number>… | --merge-commit)`,
    options: { why: many, "merge-commit": flag },
    most: 1,
    run: (caller, { words: [given], flags: { why, "merge-commit": keepsCommits } }) => {
      if (why.length > 5) throw new UsageError("--why: 5 at most, the most important");
      if (why.length && keepsCommits) throw new UsageError("--merge-commit keeps the commits' own whys: no --why");
      return mergePull(caller, given, why, keepsCommits);
    },
  }),
  "pr fetch": command({
    usage: `pr fetch [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => fetchReview(cwd, given),
  }),
  "pr threads": command({
    usage: `pr threads [${PR}] [--unresolved]`,
    options: { unresolved: flag },
    most: 1,
    run: ({ cwd }, { words: [given], flags }) => showThreads(cwd, given, flags.unresolved),
  }),
  "thread reply": command({
    usage: "thread reply <thread's link> --body-file <file>",
    options: { "body-file": text },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [url = ""], flags: { "body-file": file } }) => {
      if (!file) throw new UsageError("`wbc thread reply` needs a --body-file");
      return replyTo(cwd, url, file);
    },
  }),
  "thread resolve": command({
    usage: "thread resolve <thread's link>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [url = ""] }) => resolveThread(cwd, url),
  }),
  "ticket view": command({
    usage: "ticket view <issue's number or link>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [given = ""] }) => {
      if (!/^#?\d+$/.test(given) && linked(given)?.kind !== "issue")
        throw new UsageError(`${given} is neither an issue's number nor its link`);
      return viewTicket(cwd, given);
    },
  }),
};
