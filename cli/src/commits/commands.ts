import { having } from "../shell.ts";
import { type Command, command, many, text } from "../usage.ts";
import { commitAsked } from "./asked.ts";

export const COMMIT: Record<string, Command> = {
  commit: command({
    usage: "commit '<type>[!]: <Summary>' [--why '<why>']… --model '<name>' [--effort <level>] [-- <file>…]",
    options: { why: many, model: text, effort: text },
    needs: ["model"],
    least: 1,
    files: true,
    run: (caller, { words: [message = ""], flags: { why, model, effort }, files }) =>
      commitAsked(caller, files, { message, why, model, ...having({ effort }) }),
  }),
};
