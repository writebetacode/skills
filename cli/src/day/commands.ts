import { type Command, command, text, UsageError } from "../usage.ts";
import { localDay } from "../vault/check.ts";
import { activity, inbox } from "./day.ts";
import { owedSince } from "./owed.ts";
import { activeRepos } from "./repos.ts";
import { lastDay, sessions } from "./sessions.ts";

/** Today unless a day is given. */
function dayGiven(day = localDay()): string {
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day))) throw new UsageError("a day is YYYY-MM-DD");
  return day;
}

export const DAY: Record<string, Command> = {
  "day inbox": command({ usage: "day inbox", run: ({ cwd }) => inbox(cwd) }),
  "day activity": command({
    usage: "day activity [<YYYY-MM-DD>]",
    most: 1,
    run: ({ cwd }, { words: [day] }) => activity(cwd, dayGiven(day)),
  }),
  "day sessions": command({
    usage: "day sessions [<YYYY-MM-DD>]",
    most: 1,
    run: ({ cwd }, { words: [day] }) => sessions(cwd, dayGiven(day)),
  }),
  "day last": command({
    usage: "day last [<YYYY-MM-DD>]",
    most: 1,
    run: ({ cwd }, { words: [before] }) => lastDay(cwd, dayGiven(before)),
  }),
  "day owed": command({
    usage: "day owed [--on <YYYY-MM-DD>] (<link> [<YYYY-MM-DD>])…",
    options: { on: text },
    least: 1,
    most: Number.POSITIVE_INFINITY,
    run: (_, { words, flags: { on } }) => owedSince(words, dayGiven(on)),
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
