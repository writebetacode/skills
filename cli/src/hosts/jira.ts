import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Ran, Refused, triedTo } from "../shell.ts";
import { beyondMarkdown, type Doc, fromAdf, type Node, paragraph, toAdf } from "./adf.ts";
import { once } from "./feeds.ts";
import { atLast, REST, tool } from "./tool.ts";
import type { Kin, Link, Note, Ticket, Tracker } from "./types.ts";

type Named = { name: string };
type Person = { accountId?: string; displayName?: string; emailAddress?: string };
type LinkJson = { id: string; type: Named; inwardIssue?: { key: string }; outwardIssue?: { key: string } };
type CommentJson = {
  id: string;
  author?: Person;
  body: Node | string;
  created: string;
  /** The role or group it's shown to; none, whoever sees the ticket. */
  visibility?: { value?: string } | null;
  /** Whether a service desk's customer sees it. */
  jsdPublic?: boolean;
};
export type IssueJson = {
  key: string;
  self?: string;
  fields: {
    summary?: string;
    issuetype?: Named;
    status?: Named & { statusCategory?: { key: string } };
    priority?: Named | null;
    assignee?: Person | null;
    reporter?: Person | null;
    labels?: string[];
    parent?: { key: string } | null;
    issuelinks?: LinkJson[];
    description?: Node | string | null;
    comment?: { comments?: CommentJson[] };
  };
};
const BRIEF = "key,issuetype,summary,status,priority,assignee,labels";
const WHOLE = `${BRIEF},parent,issuelinks,description`;
const NO_ISSUE = /does not exist|not found|\b404\b/i;
/** acli can say a write failed and still leave as if it hadn't. */
const FAILED = /^\s*(?:✗|error\b|fail(?:ed|ure)\b)/im;
/** Words Jira's search reads as its own, which only get in the way of finding a few. */
const SEARCH_MARKS = /[\s+\-&|!(){}[\]^~*?\\/:"]+/g;

export const quoted = (text: string) => `"${text.replaceAll(/[\\"]/g, "\\$&")}"`;
const words = (list: string[]) => list.join(", ") || "none";

/** What acli is asked, of any project the user can see. */
export function jiraCalls(cwd: string) {
  const acli = tool("acli", "Jira", cwd);
  const read = <T>(...args: string[]) => acli.json<T>(["jira", ...args, "--json"]);
  const search = (jql: string, fields: string, limit: number): IssueJson[] => {
    const found = read<IssueJson[] | { issues?: IssueJson[] }>(
      ...["workitem", "search", "--jql", jql, "--fields", fields, "--limit", `${limit}`],
    );
    return Array.isArray(found) ? found : (found.issues ?? []);
  };
  const account = once(() => {
    const said = acli.asks(["jira", "auth", "status"]);
    const site = /[\w-]+\.(?:atlassian|jira)\.(?:net|com)/.exec(said)?.[0] ?? /site:\s*(\S+)/i.exec(said)?.[1] ?? "";
    return { site: site.replace(/^https?:\/\//, ""), email: /[^\s:<>]+@[^\s<>]+/.exec(said)?.[0] ?? "" };
  });
  const browse = (key: string) => `https://${account().site}/browse/${key}`;
  return { acli, read, search, account, browse };
}

/** Jira's tickets, through acli: of one project, or with none named, of every one the user can see. */
export function jira(project: string | undefined, cwd: string): Tracker {
  const { acli, read, search, account, browse } = jiraCalls(cwd);
  const send = (...args: string[]): string => {
    const ran: Ran = acli.tries(["jira", ...args]);
    if (ran.code || FAILED.test(ran.out + ran.err)) throw acli.failed(ran);
    return ran.out;
  };
  const nameOf = ({ displayName, emailAddress, accountId }: Person) => displayName ?? emailAddress ?? accountId ?? "";

  const readIssue = ({ key, fields }: IssueJson): Ticket => {
    const { status, assignee } = fields;
    const linkTo = (kin: Kin, other: string, id?: string): Link => ({
      ...{ kin, key: other, url: browse(other) },
      ...(id ? { id } : {}),
    });
    return {
      key,
      url: browse(key),
      title: fields.summary ?? "",
      body: fromAdf(fields.description),
      open: status?.statusCategory?.key !== "done",
      status: status?.name ?? "unknown",
      ...(fields.issuetype ? { type: fields.issuetype.name } : {}),
      ...(fields.priority ? { priority: fields.priority.name } : {}),
      assignees: assignee ? [nameOf(assignee)] : [],
      mine: Boolean(assignee?.emailAddress && assignee.emailAddress === account().email),
      labels: fields.labels ?? [],
      links: [
        ...(fields.parent ? [linkTo("parent", fields.parent.key)] : []),
        ...(fields.issuelinks ?? []).flatMap(({ id, type, inwardIssue, outwardIssue }) => {
          const other = outwardIssue?.key ?? inwardIssue?.key;
          if (!other) return [];
          if (!/^block/i.test(type.name)) return [linkTo("related", other, id)];
          return [linkTo(outwardIssue ? "blocks" : "blocked by", other, id)];
        }),
      ],
    };
  };
  const view = (key: string, fields: string): IssueJson | undefined => {
    const ran = acli.tries(["jira", "workitem", "view", key, "--fields", fields, "--json"]);
    if (ran.code && NO_ISSUE.test(ran.err + ran.out)) return undefined;
    if (ran.code) throw acli.failed(ran);
    const json = acli.read<IssueJson | IssueJson[]>(ran.out);
    return Array.isArray(json) ? json[0] : json;
  };

  const commentsOf = (key: string) => view(key, "comment")?.fields.comment?.comments ?? [];
  const notesOf = ({ key, url }: Ticket): Note[] =>
    commentsOf(key).map(({ id, author = {}, body, created }) => ({
      author: nameOf(author) || "someone",
      mine: Boolean(author.emailAddress && author.emailAddress === account().email),
      body: fromAdf(body),
      url: `${url}?focusedCommentId=${id}`,
      at: created,
      // Jira shows replies on its pages, and its web service doesn't say which those are.
      thread: key,
    }));
  const idOf = ({ url }: Note) => /focusedCommentId=(\d+)$/.exec(url)?.[1] ?? "";

  /** The project's own types of ticket, refusing a project it hasn't got with the ones it has. */
  const types = (key: string): string[] => {
    const ran = acli.tries(["jira", "project", "view", "--key", key, "--json"]);
    if (ran.code && !NO_ISSUE.test(ran.err + ran.out) && !/no project/i.test(ran.err)) throw acli.failed(ran);
    if (ran.code) throw new Refused(`Jira has no project ${key}. It has: ${words(projects())}`);
    return (acli.read<{ issueTypes?: Named[] }>(ran.out).issueTypes ?? []).map(({ name }) => name);
  };
  const projects = () => {
    const found = read<{ key: string }[] | { projects?: { key: string }[]; values?: { key: string }[] }>(
      ...["project", "list", "--limit", "50"],
    );
    const list = Array.isArray(found) ? found : (found.projects ?? found.values ?? []);
    return list.map(({ key }) => key);
  };
  /** A type as the project spells it. */
  const typeIn = (key: string, type: string | undefined): string => {
    const all = types(key);
    const own = all.find((each) => each.toLowerCase() === type?.toLowerCase());
    if (own) return own;
    throw new Refused(
      `${type ? `${key} has no type ${type}` : `a ticket in ${key} needs a --type`}. It has: ${words(all)}`,
    );
  };
  /** The statuses the tickets of a project are in, since acli can't list where one may go. */
  const seen = (key: string, category?: string): string[] => {
    const only = category ? ` AND statusCategory = ${quoted(category)}` : "";
    const found = search(`project = ${quoted(key)}${only} ORDER BY updated DESC`, "status", 100);
    return [...new Set(found.map(({ fields }) => fields.status?.name ?? "").filter(Boolean))];
  };
  /** What closing or reopening a ticket sets it to: the status called that, or the only one of its kind. */
  const goal = (key: string, category: "Done" | "To Do"): string => {
    const all = seen(key, category);
    const [only, ...others] = all;
    const own = all.find((each) => each.toLowerCase() === category.toLowerCase());
    if (own || !only) return own ?? category;
    if (others.length) throw new Refused(`${key} has several statuses for that, so name one: ${words(all)}`);
    return only;
  };
  const linkType = (wanted: RegExp, called: string): string => {
    const all = read<Named[] | { issueLinkTypes?: Named[] }>("workitem", "link", "type");
    const names = (Array.isArray(all) ? all : (all.issueLinkTypes ?? [])).map(({ name }) => name);
    const own = names.find((name) => wanted.test(name));
    if (!own) throw new Refused(`Jira here has no link called ${called}. It has: ${words(names)}`);
    return own;
  };
  const link = (out: string, into: string, type: string) =>
    send("workitem", "link", "create", "--out", out, "--in", into, "--type", type, "--yes");
  const describe = (doc: Doc) => ["--description", JSON.stringify(doc)];

  return {
    name: "Jira",
    ticket: (key) => {
      const json = view(key.toUpperCase(), WHOLE);
      return json && readIssue(json);
    },
    comments: notesOf,
    find: ({ text = "", state, mine, assignee, label, parent, type, status }, most) => {
      const looked = text.replaceAll(SEARCH_MARKS, " ").trim();
      const jql = [
        ...(project ? [`project = ${quoted(project)}`] : []),
        ...(looked ? [`text ~ ${quoted(looked)}`] : []),
        ...(state === "all" ? [] : [`statusCategory ${state === "open" ? "!=" : "="} Done`]),
        ...(mine ? ["assignee = currentUser()"] : assignee ? [`assignee = ${quoted(assignee)}`] : []),
        ...(label ? [`labels = ${quoted(label)}`] : []),
        ...(type ? [`issuetype = ${quoted(type)}`] : []),
        ...(parent ? [`parent = ${quoted(parent.key)}`] : []),
        ...(status ? [`status = ${quoted(status)}`] : []),
      ];
      const found = search(`${jql.join(" AND ")} ORDER BY updated DESC`, BRIEF, most + 1);
      return { items: found.slice(0, most).map(readIssue), more: found.length > most };
    },
    takes: (kin) => (kin === "parent" ? "filing" : "after"),
    statuses: () => (project ? `its project's tickets are in: ${words(seen(project))}` : "its board shows them"),

    file: ({ title, body, labels, type, parent }) => {
      if (!project) throw new Refused(`which project is it for? \`--in <project>\`, one of: ${words(projects())}`);
      const own = typeIn(project, type);
      const made = send(
        ...["workitem", "create", "--project", project, "--type", own, "--summary", title, ...describe(toAdf(body))],
        ...["--assignee", "@me", ...(labels.length ? ["--label", labels.join(",")] : [])],
        ...(parent ? ["--parent", parent.key] : []),
      );
      const [key] = new RegExp(`\\b${project}-\\d+\\b`).exec(made) ?? [];
      if (!key) throw new Refused(`acli didn't say what it filed, so look before filing it again: ${made.trim()}`);
      return { key, url: browse(key) };
    },
    asKept: (text) => fromAdf(toAdf(text)),
    edit: ({ key }, { title, body, type, labels, unlabels, assign, unassign }) => {
      if (body !== undefined) {
        const beyond = beyondMarkdown(view(key, "description")?.fields.description);
        if (beyond.length)
          throw new Refused(
            `${key}'s body has what new text would lose (${words(beyond)}): change it in Jira, ${browse(key)}`,
          );
      }
      const own = type === undefined ? undefined : typeIn(key.replace(/-\d+$/, ""), type);
      const args = [
        ...(title === undefined ? [] : ["--summary", title]),
        ...(body === undefined ? [] : describe(toAdf(body))),
        ...(own === undefined ? [] : ["--type", own]),
        ...(labels.length ? ["--labels", labels.join(",")] : []),
        ...(unlabels.length ? ["--remove-labels", unlabels.join(",")] : []),
      ];
      if (assign.length > 1) throw new Refused("Jira assigns a ticket to one person");
      const [name] = assign;
      if (!name && unassign.length) {
        // acli takes off whoever it is.
        const who = view(key, "assignee")?.fields.assignee ?? {};
        const names = [who.displayName, who.emailAddress, who.accountId].map((each) => each?.toLowerCase());
        const isWho = (each: string) => names.includes((each === "me" ? account().email : each).toLowerCase());
        if (!unassign.some(isWho))
          throw new Refused(`${key} is assigned to ${nameOf(who) || "nobody"}, not ${unassign.join(" or ")}`);
      }
      const whose = name ? ["--assignee", name === "me" ? "@me" : name] : unassign.length ? ["--remove-assignee"] : [];
      const assigns = () => send("workitem", "assign", "--key", key, ...whose, "--yes");
      if (args.length) send("workitem", "edit", "--key", key, ...args, "--yes");
      if (args.length && whose.length) atLast(REST, assigns);
      else if (whose.length) assigns();
    },
    addLine: ({ key }, line) => {
      // Onto what's there as it stands, since Jira's format holds more than Markdown.
      const now = view(key, "description")?.fields.description;
      const doc = now && typeof now !== "string" ? (now as Doc) : toAdf(now ?? "");
      send(
        "workitem",
        "edit",
        "--key",
        key,
        ...describe({ ...doc, content: [...(doc.content ?? []), paragraph(line)] }),
        "--yes",
      );
    },
    comment: (ticket, body) => {
      const doc = toAdf(body);
      send("workitem", "comment", "create", "--key", ticket.key, "--body", JSON.stringify(doc));
      // acli doesn't say where it went, and one that can't be read back is there all the same.
      let there: Note | undefined;
      triedTo(() => {
        there = notesOf(ticket).findLast((note) => note.mine && note.body === fromAdf(doc));
      });
      return there?.url ?? ticket.url;
    },
    editComment: ({ key }, note, body) => {
      const id = idOf(note);
      const now = commentsOf(key).find((each) => each.id === id);
      const beyond = beyondMarkdown(now?.body);
      const seenBy = now?.visibility?.value ?? (now?.jsdPublic === false ? "the team, not the customer" : undefined);
      const why = seenBy
        ? `is shown only to ${seenBy}, and an edit from here could show it to everyone`
        : beyond.length
          ? `has what new text would lose (${words(beyond)})`
          : undefined;
      if (why) throw new Refused(`that comment ${why}: change it in Jira, ${note.url}`);
      const folder = mkdtempSync(join(tmpdir(), "wbc-comment-"));
      try {
        const file = join(folder, "body.json");
        writeFileSync(file, JSON.stringify(toAdf(body)));
        send("workitem", "comment", "update", "--key", key, "--id", id, "--body-adf", file);
      } finally {
        rmSync(folder, { recursive: true });
      }
    },
    deleteComment: ({ key }, note) => {
      const id = idOf(note);
      send("workitem", "comment", "delete", "--key", key, "--id", id);
      if (commentsOf(key).some((each) => each.id === id))
        throw new Refused(`acli said it deleted the comment, and it's still there: ${note.url}`);
    },
    move: ({ key }, to, original) => {
      const [, project_ = ""] = /^(.+)-\d+$/.exec(key) ?? [];
      const word = to.toLowerCase();
      const status = word === "close" ? goal(project_, "Done") : word === "reopen" ? goal(project_, "To Do") : to;
      const goes = () => send("workitem", "transition", "--key", key, "--status", status, "--yes");
      if (!original) return void goes();
      link(key, original.key, linkType(/^duplicate/i, "a duplicate"));
      atLast(`it's linked as a duplicate of ${original.key}`, goes);
    },
    link: ({ key }, kin, other) => {
      if (kin === "related") link(key, other.key, linkType(/^relate/i, "related"));
      else {
        const type = linkType(/^block/i, "blocks");
        if (kin === "blocks") link(key, other.key, type);
        else link(other.key, key, type);
      }
    },
    unlink: ({ key }, { kin, id }) => {
      if (kin === "parent" || !id)
        throw new Refused(`acli can't take a ticket's parent off: do it in Jira, ${browse(key)}`);
      send("workitem", "link", "delete", "--id", id, "--yes");
    },
  };
}
