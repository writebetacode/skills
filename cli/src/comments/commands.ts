import { type Command, command, flag, text, UsageError } from "../usage.ts";
import { deleteComment, editComment } from "./comment.ts";

export const COMMENT: Record<string, Command> = {
  "comment edit": command({
    sends: true,
    usage: "comment edit <comment's link> --body-file <file>",
    options: { "body-file": text },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [url = ""], flags: { "body-file": file } }) => {
      if (!file) throw new UsageError("`wbc comment edit` needs a --body-file");
      return editComment(cwd, url, file);
    },
  }),
  "comment delete": command({
    sends: true,
    usage: "comment delete <comment's link> [--leave-replies]",
    options: { "leave-replies": flag },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [url = ""], flags }) => deleteComment(cwd, url, flags["leave-replies"]),
  }),
};
