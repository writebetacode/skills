import { type Command, command } from "../usage.ts";
import { listed } from "./list.ts";

export const AI: Record<string, Command> = {
  "ai list": command({ usage: "ai list", run: (caller) => listed(caller) }),
};
