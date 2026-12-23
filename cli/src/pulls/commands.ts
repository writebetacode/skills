import { fetchReview } from "../reviews/file.ts";
import { type Command, command, flag, many, text, UsageError } from "../usage.ts";
import {
  editPull,
  findPulls,
  mergePull,
  movePull,
  openPull,
  pullBullets,
  pullChecks,
  pullLog,
  rerunPull,
  titles,
  viewPull,
} from "./pull.ts";
import { commentOnPull, reopenThread, replyTo, resolveThread, showThreads } from "./thread.ts";

const PR = "<number, link or branch>";
const STATES = ["open", "merged", "closed", "all"] as const;

export const PULL: Record<string, Command> = {
  "pr view": command({
    usage: `pr view [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => viewPull(cwd, given),
  }),
  "pr find": command({
    usage:
      "pr find ['<words>'] [--in <owner/repo or its link>] [--state open|merged|closed|all] [--mine | --author <login>] [--reviewer <login | me>] [--label <label>]",
    options: { in: text, state: text, mine: flag, author: text, reviewer: text, label: text },
    most: 1,
    run: ({ cwd }, { words: [words], flags: { in: where, state = "open", mine, author, reviewer, label } }) => {
      const known = STATES.find((each) => each === state);
      if (!known) throw new UsageError("--state: open, merged, closed or all");
      if (mine && author) throw new UsageError("--mine and --author: one or the other");
      const whose = mine ? "me" : author?.replace(/^@/, "");
      const sought = {
        state: known,
        ...(words ? { text: words } : {}),
        ...(whose ? { author: whose } : {}),
        ...(reviewer ? { reviewer: reviewer.replace(/^@/, "") } : {}),
        ...(label ? { label } : {}),
      };
      return findPulls(cwd, sought, where);
    },
  }),
  "pr titles": command({ usage: "pr titles", run: ({ cwd }) => titles(cwd) }),
  "pr open": command({
    sends: true,
    ends: true,
    usage: "pr open --title '<title>' --body-file <file> [--base <branch>] [--draft]",
    options: { title: text, "body-file": text, base: text, draft: flag },
    run: ({ cwd }, { flags: { title, "body-file": file, base, draft } }) => {
      if (!title || !file) throw new UsageError("`wbc pr open` needs a --title and a --body-file");
      return openPull(cwd, { title, file, base, draft });
    },
  }),
  "pr edit": command({
    sends: true,
    usage: `pr edit [${PR}] [--title '<title>'] [--section-file <file>] [--base <branch>] [--draft | --ready] [--reviewer <login | me>]… [--unreviewer <login | me>]… [--label <label>]… [--unlabel <label>]… [--assign <login | me>]… [--unassign <login | me>]…`,
    options: {
      ...{ title: text, "section-file": text, base: text, draft: flag, ready: flag },
      ...{ reviewer: many, unreviewer: many, label: many, unlabel: many, assign: many, unassign: many },
    },
    most: 1,
    run: ({ cwd }, { words: [given], flags }) => {
      const { title, "section-file": file, base, draft, ready } = flags;
      const tags = {
        reviewers: { on: flags.reviewer, off: flags.unreviewer },
        labels: { on: flags.label, off: flags.unlabel },
        assignees: { on: flags.assign, off: flags.unassign },
      };
      const isTagged = Object.values(tags).some(({ on, off }) => on.length || off.length);
      if (draft && ready) throw new UsageError("--draft and --ready: one or the other");
      const isDraft = draft ? true : ready ? false : undefined;
      if (!title && !file && !base && isDraft === undefined && !isTagged) throw new UsageError("say what to change");
      return editPull(cwd, given, { title, file, base, draft: isDraft, tags });
    },
  }),
  "pr close": command({
    sends: true,
    usage: `pr close [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => movePull(cwd, given, "closed"),
  }),
  "pr reopen": command({
    sends: true,
    usage: `pr reopen [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => movePull(cwd, given, "open"),
  }),
  "pr comment": command({
    sends: true,
    usage: `pr comment [${PR}] --body-file <file>`,
    options: { "body-file": text },
    most: 1,
    run: ({ cwd }, { words: [given], flags: { "body-file": file } }) => {
      if (!file) throw new UsageError("`wbc pr comment` needs a --body-file");
      return commentOnPull(cwd, given, file);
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
  "pr rerun": command({
    sends: true,
    usage: `pr rerun [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => rerunPull(cwd, given),
  }),
  "pr bullets": command({
    usage: `pr bullets [${PR}]`,
    most: 1,
    run: ({ cwd }, { words: [given] }) => pullBullets(cwd, given),
  }),
  "pr merge": command({
    sends: true,
    ends: true,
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
    sends: true,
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
    sends: true,
    usage: "thread resolve <thread's link>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [url = ""] }) => resolveThread(cwd, url),
  }),
  "thread reopen": command({
    sends: true,
    usage: "thread reopen <thread's link>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [url = ""] }) => reopenThread(cwd, url),
  }),
};
