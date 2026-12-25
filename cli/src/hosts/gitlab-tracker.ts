import { having, Refused } from "../shell.ts";
import { withLine } from "./body.ts";
import { gitlabCalls, NOT_THERE, queryOf } from "./gitlab.ts";
import { upTo } from "./tool.ts";
import type { Kin, Link, Note, Repo, Ticket, Tracker } from "./types.ts";

type Person = { id: number; username: string };
type IssueJson = {
  iid: number;
  title: string;
  description?: string | null;
  state: string;
  web_url: string;
  labels?: string[];
  assignees?: Person[];
  epic?: { id: number; iid: number; url: string } | null;
};
type LinkJson = { issue_link_id: number; iid: number; web_url: string; link_type: string };
const TYPES: Record<Exclude<Kin, "parent">, string> = {
  related: "relates_to",
  blocks: "blocks",
  "blocked by": "is_blocked_by",
};
type NoteJson = { id: number; body: string; system?: boolean; author: Person; created_at: string };
const EPIC = /^(.*)&(\d+)$/;

/** GitLab's issues, through its web service. */
export function gitlabTracker(repo: Repo, cwd: string): Tracker {
  const { site, path } = repo;
  const { glab, me, idsOf, find, read, send, needLabels } = gitlabCalls(repo, cwd);
  const issue = ({ key }: { key: string }) => `issues/${key.replace(/^#/, "")}`;
  const noteAt = (ticket: Ticket, { url }: Note) => `${issue(ticket)}/notes/${/#note_(\d+)$/.exec(url)?.[1] ?? ""}`;
  const put = (ticket: Ticket, body: unknown) => send("PUT", issue(ticket), body);

  const linkTo = (kin: Kin, number: number, url: string, id?: string): Link => {
    const [, project] = /^https?:\/\/[^/]+\/(.+?)\/-\/(?:issues|work_items)\/\d+$/.exec(url) ?? [];
    const key = project?.toLowerCase() === path.toLowerCase() ? `#${number}` : `${project}#${number}`;
    return { kin, key, url, ...having({ id }) };
  };
  const readIssue = (json: IssueJson, links: LinkJson[] = []): Ticket => {
    const assignees = (json.assignees ?? []).map(({ username }) => username);
    const isOpen = json.state === "opened";
    const kins = Object.entries(TYPES) as [Kin, string][];
    return {
      key: `#${json.iid}`,
      url: json.web_url,
      title: json.title,
      body: (json.description ?? "").replaceAll("\r\n", "\n"),
      open: isOpen,
      status: isOpen ? "open" : "closed",
      assignees,
      mine: assignees.length > 0 && assignees.includes(me().username),
      labels: json.labels ?? [],
      links: [
        ...(json.epic
          ? [{ kin: "parent" as const, key: `&${json.epic.iid}`, url: new URL(json.epic.url, `https://${site}`).href }]
          : []),
        ...links.map((link) => {
          const [kin = "related"] = kins.find(([, type]) => type === link.link_type) ?? [];
          return linkTo(kin, link.iid, link.web_url, `${link.issue_link_id}`);
        }),
      ],
    };
  };
  /** An epic, which a ticket here can have as its parent. `&5` is of the group the project is in. */
  const epic = (group: string, number: string): Ticket | undefined => {
    const route = `groups/${encodeURIComponent(group || path.replace(/\/[^/]*$/, ""))}/epics/${number}`;
    type EpicJson = { id: number; title: string; state: string; web_url: string };
    const json = glab.find<EpicJson>(["api", route, "--hostname", site], NOT_THERE);
    if (!json) return undefined;
    return {
      ...readIssue({ iid: 0, title: json.title, state: json.state, web_url: json.web_url }),
      key: `${group}&${number}`,
      id: `${json.id}`,
    };
  };

  return {
    name: "GitLab",
    ticket: (key) => {
      const [, group = "", number] = EPIC.exec(key) ?? [];
      if (number) return epic(group, number);
      const json = find<IssueJson>(issue({ key }));
      return json && readIssue(json, find<LinkJson[]>(`${issue({ key })}/links`));
    },
    comments: (ticket) =>
      read<{ id: string; notes: NoteJson[] }[]>(`${issue(ticket)}/discussions?per_page=100`, "--paginate")
        .flatMap(({ id: thread, notes }) => notes.map((note) => ({ ...note, thread })))
        // GitLab writes its own there too: a label added, a status changed.
        .filter(({ system }) => !system)
        .map(({ id, body, author, created_at, thread }) => ({
          author: author.username,
          mine: author.username === me().username,
          body,
          url: `${ticket.url}#note_${id}`,
          at: created_at,
          thread,
        }))
        .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)),
    find: ({ text, state, mine, assignee, label, parent, type, status }, most) => {
      if (type) throw new Refused("GitLab's tickets have their type in the title: search for `fix:`, say");
      if (status) throw new Refused("only Jira's tickets have statuses of their own: --state open, closed or all");
      if (parent && !EPIC.test(parent.key))
        throw new Refused(`GitLab's tickets have only an epic as their parent, and ${parent.key} isn't one`);
      const query = queryOf(most, {
        ...{ search: text, state },
        ...{ assignee_username: mine ? me().username : assignee, labels: label, epic_id: parent?.id },
      });
      return upTo(most, read<IssueJson[]>(`issues?${query}`), (json) => readIssue(json));
    },
    // Only an epic is a parent there.
    takes: (kin, other) => (EPIC.test(other.key) === (kin === "parent") ? "after" : "never"),
    statuses: () => "GitLab has: open, closed",

    file: ({ title, body, labels, type }) => {
      if (type) throw new Refused("GitLab's tickets have their type in the title, as `fix: …`: leave --type out");
      needLabels(labels);
      const made = send("POST", "issues", {
        title,
        description: body,
        assignee_ids: [me().id],
        labels: labels.join(",") || undefined,
      });
      const { iid, web_url } = glab.read<IssueJson>(made);
      return { key: `#${iid}`, url: web_url };
    },
    edit: (ticket, { title, body, type, labels, unlabels, assign, unassign }) => {
      if (type) throw new Refused("GitLab's tickets have their type in the title, as `fix: …`: change that");
      needLabels(labels);
      const ids = () => idsOf(find<IssueJson>(issue(ticket))?.assignees ?? [], assign, unassign);
      put(ticket, {
        ...{ title, description: body },
        ...{ add_labels: labels.join(",") || undefined, remove_labels: unlabels.join(",") || undefined },
        assignee_ids: assign.length || unassign.length ? ids() : undefined,
      });
    },
    addLine: (ticket, line) => {
      put(ticket, { description: withLine(ticket.body, line) });
    },
    comment: (ticket, body) =>
      `${ticket.url}#note_${glab.read<{ id: number }>(send("POST", `${issue(ticket)}/notes`, { body })).id}`,
    editComment: (ticket, note, body) => {
      send("PUT", noteAt(ticket, note), { body });
    },
    deleteComment: (ticket, note) => {
      send("DELETE", noteAt(ticket, note));
    },
    move: (ticket, to, original) => {
      const goal = to.toLowerCase();
      if (!["close", "closed", "reopen", "open"].includes(goal))
        throw new Refused("GitLab's tickets have no status of their own");
      // Its web service has no other way to say so; the note itself never shows, and it closes the ticket.
      if (original) send("POST", `${issue(ticket)}/notes`, { body: `/duplicate ${original.url}` });
      else put(ticket, { state_event: goal.startsWith("close") ? "close" : "reopen" });
    },
    link: (ticket, kin, other) => {
      if (kin === "parent") {
        put(ticket, { epic_id: Number(other.id) });
        return;
      }
      const [, project = path] = /^https?:\/\/[^/]+\/(.+?)\/-\//.exec(other.url) ?? [];
      send("POST", `${issue(ticket)}/links`, {
        target_project_id: project,
        target_issue_iid: Number(/\d+$/.exec(other.key)?.[0]),
        link_type: TYPES[kin],
      });
    },
    unlink: (ticket, { kin, id }) => {
      if (kin === "parent") put(ticket, { epic_id: 0 });
      else send("DELETE", `${issue(ticket)}/links/${id}`);
    },
  };
}
