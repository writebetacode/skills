import { type Command, command, flag, UsageError } from "../usage.ts";
import { localDiff } from "./diff.ts";
import { fileDone, fileReview } from "./file.ts";
import { listReview, postReview } from "./post.ts";

export const REVIEW: Record<string, Command> = {
  "review diff": command({
    usage: "review diff [<base>]",
    most: 1,
    run: ({ cwd }, { words: [base] }) => localDiff(cwd, base),
  }),
  "review list": command({
    usage: "review list <review's file>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [file = ""] }) => listReview(cwd, file),
  }),
  "review post": command({
    sends: true,
    ends: true,
    usage: "review post <review's file> [--approve | --request-changes]",
    options: { approve: flag, "request-changes": flag },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [file = ""], flags }) => {
      const { approve, "request-changes": asks } = flags;
      if (approve && asks) throw new UsageError("--approve and --request-changes: one or the other");
      return postReview(cwd, file, approve ? "approve" : asks ? "request changes" : "comment");
    },
  }),
  "review file": command({
    usage: ["review file <review's file> merged|closed [<checkout>]", "review file --done"],
    options: { done: flag },
    most: 3,
    run: ({ cwd }, { words: [file, state, checkout], flags: { done } }) => {
      if (done && file !== undefined) throw new UsageError("--done files every one there is, so it takes no file");
      if (done) return fileDone(cwd);
      if (file === undefined) throw new UsageError("a review to file, or --done for each whose pull request is");
      if (state !== "merged" && state !== "closed") throw new UsageError("a review is filed as merged or closed");
      return fileReview(cwd, file, state, checkout);
    },
  }),
};
