import { type Command, command, flag, many, text, UsageError } from "../usage.ts";
import {
  commentOn,
  createTicket,
  editTicket,
  findTickets,
  KINS,
  linkTicket,
  moveTicket,
  viewTicket,
} from "./ticket.ts";

const KEY = "<key or link>";
const IN = "[--in <github | gitlab | jira | owner/repo | Jira project>]";
const STATES = ["open", "closed", "all"] as const;

export const TICKET: Record<string, Command> = {
  "ticket view": command({
    usage: `ticket view ${KEY} [--comments]`,
    options: { comments: flag },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [given = ""], flags }) => viewTicket(cwd, given, flags.comments),
  }),
  "ticket find": command({
    usage: `ticket find ['<words>'] ${IN} [--state open|closed|all] [--mine | --assignee <login>] [--label <label>] [--parent <key>] [--type <Jira type>] [--status '<Jira status>']`,
    options: {
      ...{ in: text, state: text, mine: flag, assignee: text, label: text },
      ...{ parent: text, type: text, status: text },
    },
    most: 1,
    run: ({ cwd }, { words: [words], flags: { in: where, mine, assignee, label, parent, type, status, ...more } }) => {
      // A status says whether it's open by itself.
      const { state = status ? "all" : "open" } = more;
      const known = STATES.find((each) => each === state);
      if (!known) throw new UsageError("--state: open, closed or all");
      if (mine && assignee) throw new UsageError("--mine and --assignee: one or the other");
      const wanted = {
        ...{ state: known, mine: mine || assignee === "me" },
        ...(words ? { text: words } : {}),
        ...(assignee && assignee !== "me" ? { assignee: assignee.replace(/^@/, "") } : {}),
        ...(label ? { label } : {}),
        ...(parent ? { parent } : {}),
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
      };
      return findTickets(cwd, wanted, where);
    },
  }),
  "ticket create": command({
    sends: true,
    usage: `ticket create --title '<title>' --body-file <file> ${IN} [--type <Jira type>] [--label <label>]… [--parent <key>] [--blocks <key>]… [--blocked-by <key>]… [--related <key>]…`,
    options: {
      ...{ title: text, "body-file": text, in: text, type: text, label: many },
      ...{ parent: text, blocks: many, "blocked-by": many, related: many },
    },
    run: ({ cwd }, { flags: { title, "body-file": file, in: where, type, label: labels, parent, ...kins } }) => {
      if (!title || !file) throw new UsageError("`wbc ticket create` needs a --title and a --body-file");
      const links = [
        ...(parent ? [{ kin: "parent" as const, key: parent }] : []),
        ...kins.blocks.map((key) => ({ kin: "blocks" as const, key })),
        ...kins["blocked-by"].map((key) => ({ kin: "blocked by" as const, key })),
        ...kins.related.map((key) => ({ kin: "related" as const, key })),
      ];
      return createTicket(cwd, { title, file, where, type, labels, links });
    },
  }),
  "ticket edit": command({
    sends: true,
    usage: `ticket edit ${KEY} [--title '<title>'] [--body-file <file>] [--type <Jira type>] [--label <label>]… [--unlabel <label>]… [--assign <login | me>]… [--unassign <login | me>]…`,
    options: {
      ...{ title: text, "body-file": text, type: text, label: many, unlabel: many, assign: many, unassign: many },
    },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [given = ""], flags }) => {
      const { title, "body-file": file, type, label: labels, unlabel: unlabels, assign, unassign } = flags;
      if (!title && !file && !type && ![labels, unlabels, assign, unassign].some((each) => each.length))
        throw new UsageError("say what to change");
      return editTicket(cwd, given, {
        ...{ labels, unlabels, assign, unassign },
        ...(title ? { title } : {}),
        ...(file ? { file } : {}),
        ...(type ? { type } : {}),
      });
    },
  }),
  "ticket comment": command({
    sends: true,
    usage: `ticket comment ${KEY} --body-file <file>`,
    options: { "body-file": text },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [given = ""], flags: { "body-file": file } }) => {
      if (!file) throw new UsageError("`wbc ticket comment` needs a --body-file");
      return commentOn(cwd, given, file);
    },
  }),
  "ticket move": command({
    sends: true,
    usage: `ticket move ${KEY} (close | reopen | '<status>') [--duplicate-of <key>]`,
    options: { "duplicate-of": text },
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [given = "", to = ""], flags: { "duplicate-of": original } }) => {
      if (original !== undefined && to !== "close") throw new UsageError("--duplicate-of goes with close");
      return moveTicket(cwd, given, to, original);
    },
  }),
  "ticket link": command({
    sends: true,
    usage: `ticket link ${KEY} (${Object.keys(KINS).join(" | ")}) ${KEY} [--remove]`,
    options: { remove: flag },
    least: 3,
    most: 3,
    run: ({ cwd }, { words: [given = "", how = "", other = ""], flags }) => {
      const kin = KINS[how];
      if (!kin) throw new UsageError("a link is one of: blocks, blocked-by, related or parent");
      return linkTicket(cwd, given, kin, other, flags.remove);
    },
  }),
};
