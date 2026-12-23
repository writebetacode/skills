import { Refused } from "../shell.ts";
import { withLine } from "./body.ts";
import { githubCalls } from "./github.ts";
import type { Kin, Link, Note, Repo, Ticket, Tracker } from "./types.ts";

type Other = { number: number; url: string };
type IssueJson = {
  number: number;
  title: string;
  url: string;
  state: string;
  stateReason?: string | null;
  body?: string;
  assignees?: { login: string }[];
  labels?: { name: string }[];
  parent?: Other | null;
  blocking?: { nodes: Other[] };
  blockedBy?: { nodes: Other[] };
  comments?: { author: { login: string } | null; body: string; url: string; createdAt: string }[];
};
const BRIEF = "number,title,url,state,stateReason,assignees,labels";
const WHOLE = `${BRIEF},body,parent,blocking,blockedBy`;
const NO_ISSUE = /could not resolve to an? issue/i;
/** The flags of `gh issue edit` that add a link and take it off. */
const FLAGS: Record<Exclude<Kin, "related">, [on: string, off: string]> = {
  parent: ["--parent", "--remove-parent"],
  blocks: ["--add-blocking", "--remove-blocking"],
  "blocked by": ["--add-blocked-by", "--remove-blocked-by"],
};

/** GitHub's issues, through gh. */
export function githubTracker(repo: Repo, cwd: string): Tracker {
  const { path } = repo;
  const { gh, here, send, me } = githubCalls(repo, cwd);
  const numberOf = ({ key }: { key: string }) => key.replace(/^#/, "");
  const who = (name: string) => (name === "me" ? "@me" : name.replace(/^@/, ""));

  const linkTo = (kin: Kin, { number, url }: Other): Link => {
    const [, repo] = /^https?:\/\/[^/]+\/(.+)\/issues\/\d+$/.exec(url) ?? [];
    const key = repo?.toLowerCase() === path.toLowerCase() ? `#${number}` : `${repo}#${number}`;
    return { kin, key, url };
  };
  const readIssue = (json: IssueJson): Ticket => {
    const assignees = (json.assignees ?? []).map((each) => each.login);
    const reason = json.stateReason?.toLowerCase().replaceAll("_", " ");
    const isOpen = json.state.toLowerCase() === "open";
    return {
      key: `#${json.number}`,
      url: json.url,
      title: json.title,
      body: (json.body ?? "").replaceAll("\r\n", "\n"),
      open: isOpen,
      status: isOpen ? "open" : reason && reason !== "completed" ? reason : "closed",
      assignees,
      mine: assignees.length > 0 && assignees.includes(me()),
      labels: (json.labels ?? []).map(({ name }) => name),
      links: [
        ...(json.parent ? [linkTo("parent", json.parent)] : []),
        ...(json.blocking?.nodes ?? []).map((other) => linkTo("blocks", other)),
        ...(json.blockedBy?.nodes ?? []).map((other) => linkTo("blocked by", other)),
      ],
    };
  };
  const view = (number: string, fields: string): IssueJson | undefined => {
    const ran = gh.tries(["issue", "view", number, ...here, "--json", fields]);
    if (ran.code && NO_ISSUE.test(ran.err)) return undefined;
    if (ran.code) throw gh.failed(ran);
    const json = gh.read<IssueJson>(ran.out);
    // A pull request has a number of the same kind, and gh shows one as an issue.
    if (/\/pull\/\d+$/.test(json.url)) throw new Refused(`#${number} is a pull request, not a ticket: ${json.url}`);
    return json;
  };
  const commentAt = ({ url }: Note) => `issues/comments/${/#issuecomment-(\d+)$/.exec(url)?.[1] ?? ""}`;
  const editing = (ticket: Ticket, args: string[], input?: string) =>
    gh.asks(["issue", "edit", numberOf(ticket), ...here, ...args], input);

  return {
    name: "GitHub",
    ticket: (key) => {
      const json = view(key.replace(/^#/, ""), WHOLE);
      return json && readIssue(json);
    },
    comments: (ticket) =>
      (view(numberOf(ticket), "url,comments")?.comments ?? []).map(({ author, body, url, createdAt }) => ({
        author: author?.login ?? "ghost",
        mine: author?.login === me(),
        body,
        url,
        at: createdAt,
      })),
    find: ({ text, state, mine, assignee, label, parent, type, status }, most) => {
      if (type) throw new Refused("GitHub's tickets have their type in the title: search for `fix:`, say");
      if (status) throw new Refused("only Jira's tickets have statuses of their own: --state open, closed or all");
      const above = parent?.url.replace(/^https?:\/\/[^/]+\/(.+)\/issues\/(\d+)$/, "$1#$2");
      const search = [
        ...(text ? [text] : []),
        ...(above ? [`parent-issue:${above}`] : []),
        ...(text ? [] : ["sort:updated-desc"]),
      ].join(" ");
      const found = gh.json<IssueJson[]>([
        ...["issue", "list", ...here, "--search", search, "--state", state],
        ...(mine ? ["--assignee", "@me"] : assignee ? ["--assignee", assignee] : []),
        ...(label ? ["--label", label] : []),
        ...["--limit", `${most + 1}`, "--json", BRIEF],
      ]);
      return { items: found.slice(0, most).map(readIssue), more: found.length > most };
    },
    takes: (kin) => (kin === "related" ? "never" : "after"),
    statuses: () => "GitHub has: open, closed, not planned",

    file: ({ title, body, labels, type }) => {
      if (type) throw new Refused("GitHub's tickets have their type in the title, as `fix: …`: leave --type out");
      const made = gh.asks(
        [
          ...["issue", "create", ...here, "--title", title, "--body-file", "-", "--assignee", "@me"],
          ...labels.flatMap((label) => ["--label", label]),
        ],
        body,
      );
      const [url, number] = /https:\/\/\S+\/issues\/(\d+)/.exec(made) ?? [];
      if (!url) throw new Refused(`gh didn't say what it filed, so look before filing it again: ${made.trim()}`);
      return { key: `#${number}`, url };
    },
    edit: (ticket, { title, body, type, labels, unlabels, assign, unassign }) => {
      if (type) throw new Refused("GitHub's tickets have their type in the title, as `fix: …`: change that");
      editing(
        ticket,
        [
          ...(title === undefined ? [] : ["--title", title]),
          ...(body === undefined ? [] : ["--body-file", "-"]),
          ...labels.flatMap((label) => ["--add-label", label]),
          ...unlabels.flatMap((label) => ["--remove-label", label]),
          ...assign.flatMap((name) => ["--add-assignee", who(name)]),
          ...unassign.flatMap((name) => ["--remove-assignee", who(name)]),
        ],
        body,
      );
    },
    addLine: (ticket, line) => {
      editing(ticket, ["--body-file", "-"], withLine(ticket.body, line));
    },
    comment: (ticket, body) =>
      /https:\/\/\S+/.exec(gh.asks(["issue", "comment", numberOf(ticket), ...here, "--body-file", "-"], body))?.[0] ??
      ticket.url,
    editComment: (_, note, body) => {
      send("PATCH", commentAt(note), { body });
    },
    deleteComment: (_, note) => {
      send("DELETE", commentAt(note));
    },
    move: (ticket, to, original) => {
      const goal = to.toLowerCase();
      const closing = original ? ["--duplicate-of", original.url] : goal === "not planned" ? ["--reason", goal] : [];
      if (!["close", "closed", "not planned", "reopen", "open"].includes(goal))
        throw new Refused("GitHub's tickets have no status of their own");
      const verb = goal === "reopen" || goal === "open" ? "reopen" : "close";
      gh.asks(["issue", verb, numberOf(ticket), ...here, ...closing]);
    },
    link: (ticket, kin, other) => {
      if (kin !== "related") editing(ticket, [FLAGS[kin][0], other.url]);
    },
    unlink: (ticket, { kin, url }) => {
      if (kin !== "related") editing(ticket, kin === "parent" ? [FLAGS.parent[1]] : [FLAGS[kin][1], url]);
    },
  };
}
