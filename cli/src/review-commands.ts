import { fileReview } from "./review-file.ts";
import { type Command, command, UsageError } from "./usage.ts";

export const REVIEW: Record<string, Command> = {
  "review file": command({
    usage: "review file <review's file> merged|closed [<checkout>]",
    least: 2,
    most: 3,
    run: ({ cwd }, { words: [file = "", state, checkout] }) => {
      if (state !== "merged" && state !== "closed") throw new UsageError("a review is filed as merged or closed");
      return fileReview(cwd, file, state, checkout);
    },
  }),
};
