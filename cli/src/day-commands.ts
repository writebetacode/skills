import { activity, inbox } from "./day.ts";
import { activeRepos } from "./day-repos.ts";
import { type Command, command, UsageError } from "./usage.ts";
import { localDay } from "./vault/check.ts";

export const DAY: Record<string, Command> = {
  "day inbox": command({ usage: "day inbox", run: ({ cwd }) => inbox(cwd) }),
  "day activity": command({
    usage: "day activity [<YYYY-MM-DD>]",
    most: 1,
    run: ({ cwd }, { words: [day = localDay()] }) => {
      if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day))) throw new UsageError("a day is YYYY-MM-DD");
      return activity(cwd, day);
    },
  }),
  "day repos": command({
    usage: "day repos [<days>]",
    most: 1,
    run: (_, { words: [days = "7"] }) => {
      if (!/^[1-9]\d*$/.test(days)) throw new UsageError("how many days back, as a number");
      return activeRepos(Number(days)).join("\n");
    },
  }),
};
