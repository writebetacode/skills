import { type Command, command, flag, text } from "../usage.ts";
import { deleteComment, editComment } from "./comment.ts";

export const COMMENT: Record<string, Command> = {
  "comment edit": command({
    sends: true,
    usage: "comment edit <comment's link> --body-file <file>",
    options: { "body-file": text },
    needs: ["body-file"],
    least: 1,
    run: ({ cwd }, { words: [url = ""], flags }) => editComment(cwd, url, flags["body-file"]),
  }),
  "comment delete": command({
    sends: true,
    usage: "comment delete <comment's link> [--leave-replies]",
    options: { "leave-replies": flag },
    least: 1,
    run: ({ cwd }, { words: [url = ""], flags }) => deleteComment(cwd, url, flags["leave-replies"]),
  }),
};
