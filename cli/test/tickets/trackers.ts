import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hosted } from "../hosts/hosts.ts";

// A world whose tickets are on GitHub, GitLab or Jira, its answers saved in the shape each really gives.

export const TRACKERS = ["github", "gitlab", "jira"] as const;
export type TrackerName = (typeof TRACKERS)[number];
type Json = Record<string, unknown>;
const saved = (path: string) => JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers", path), "utf8"));

/** A ticket's state in words, as each tracker gives it. */
export type Ticketed = Partial<{
  number: number;
  title: string;
  /** Jira's own word for it, or the hosts' open and closed. */
  status: string;
  open: boolean;
  /** `dana`, the user, or nobody. */
  assignee: "dana" | "you" | "none";
  body: string;
  links: { kin: "blocks" | "blocked by" | "related"; number: number }[];
}>;

const FILES = { github: "github/issue.json", gitlab: "gitlab/issue.json", jira: "jira/workitem.json" };
const PEOPLE = {
  you: { login: "eval-user", id: 1, username: "eval-user", displayName: "Eval User", emailAddress: "eval@example.com" },
  dana: { login: "dana", id: 2, username: "dana", displayName: "Dana", emailAddress: "dana@example.com" },
};

const AS: Record<TrackerName, (json: Json, ticketed: Ticketed) => Json> = {
  github: (json, { number, title, open = true, assignee, body, links }) => {
    const other = (kin: string) => {
      const nodes = (links ?? []).filter((link) => link.kin === kin).map((link) => ({ number: link.number }));
      return { nodes, totalCount: nodes.length };
    };
    return {
      ...json,
      ...(number ? { number, url: `https://github.com/acme/shop/issues/${number}` } : {}),
      ...(title ? { title } : {}),
      state: open ? "OPEN" : "CLOSED",
      ...(assignee ? { assignees: assignee === "none" ? [] : [PEOPLE[assignee]] } : {}),
      ...(body === undefined ? {} : { body }),
      ...(links ? { parent: null, blocking: other("blocks"), blockedBy: other("blocked by") } : {}),
    };
  },
  gitlab: (json, { number, title, open = true, assignee, body }) => ({
    ...json,
    ...(number ? { iid: number, web_url: `https://gitlab.com/acme/shop/-/issues/${number}` } : {}),
    ...(title ? { title } : {}),
    state: open ? "opened" : "closed",
    ...(assignee ? { assignees: assignee === "none" ? [] : [PEOPLE[assignee]] } : {}),
    ...(body === undefined ? {} : { description: body }),
  }),
  jira: (json, { number, title, open = true, status, assignee, body, links }) => {
    const fields = json.fields as Json;
    const category = open ? (status === "To Do" ? "new" : "indeterminate") : "done";
    const type = { blocks: "Blocks", "blocked by": "Blocks", related: "Relates" };
    return {
      ...json,
      ...(number ? { key: `SHOP-${number}` } : {}),
      fields: {
        ...fields,
        ...(title ? { summary: title } : {}),
        status: { name: status ?? (open ? "In Progress" : "Done"), statusCategory: { key: category } },
        ...(assignee ? { assignee: assignee === "none" ? null : PEOPLE[assignee] } : {}),
        ...(body === undefined ? {} : { description: body }),
        ...(links
          ? {
              issuelinks: links.map((link, i) => ({
                id: `${20001 + i}`,
                type: { name: type[link.kin] },
                [link.kin === "blocked by" ? "inwardIssue" : "outwardIssue"]: { key: `SHOP-${link.number}` },
              })),
            }
          : {}),
      },
    };
  },
};

export function tracked(tracker: TrackerName) {
  const w = hosted(tracker === "gitlab" ? "gitlab" : "github");
  const cli = tracker === "jira" ? "acli" : w.cli;
  const json = (ticketed: Ticketed = {}) => AS[tracker](saved(FILES[tracker]), ticketed);
  const project = "api projects/acme%2Fshop/issues";
  const view = { github: "issue view 42 *", gitlab: `${project}/42 *`, jira: "jira workitem view SHOP-42 *" }[tracker];
  const list = { github: "issue list *", gitlab: `${project}[?]*`, jira: "jira workitem search *" }[tracker];
  /** #42, or SHOP-42, as its tracker has it from now on, or the next time alone. */
  const ticket = (ticketed: Ticketed = {}, once = false) => {
    if (tracker === "gitlab") {
      const kinds = { blocks: "blocks", "blocked by": "is_blocked_by", related: "relates_to" };
      const links = (ticketed.links ?? [{ kin: "blocks", number: 12 }]) as NonNullable<Ticketed["links"]>;
      const linked = links.map(({ kin, number }, i) => ({
        iid: number,
        issue_link_id: 20001 + i,
        link_type: kinds[kin],
        web_url: `https://gitlab.com/acme/shop/-/issues/${number}`,
        references: { full: `acme/shop#${number}` },
      }));
      w.answer(cli, `${project}/42/links *`, linked, once ? "0 once" : 0);
    }
    w.answer(cli, view, json(ticketed), once ? "0 once" : 0);
  };
  const lists = (tickets: Ticketed[]) => w.answer(cli, list, tickets.map(json));
  const key = (number: number) => (tracker === "jira" ? `SHOP-${number}` : `#${number}`);
  const url = (number: number) =>
    ({
      github: `https://github.com/acme/shop/issues/${number}`,
      gitlab: `https://gitlab.com/acme/shop/-/issues/${number}`,
      jira: `https://acme.atlassian.net/browse/SHOP-${number}`,
    })[tracker];

  if (tracker === "jira") {
    const status = "✓ Authenticated\n  Site: acme.atlassian.net\n  Email: eval@example.com\n";
    w.answer("acli", "jira auth status*", status);
    w.answer("acli", "jira project view --key SHOP *", saved("jira/project.json"));
    w.answer("acli", "jira workitem link type *", [
      { id: "10000", name: "Blocks", inward: "is blocked by", outward: "blocks" },
      { id: "10002", name: "Duplicate", inward: "is duplicated by", outward: "duplicates" },
      { id: "10003", name: "Relates", inward: "relates to", outward: "relates to" },
    ]);
    w.answer(
      "acli",
      "jira workitem create *",
      "✓ Work item SHOP-43 created: https://acme.atlassian.net/browse/SHOP-43\n",
    );
    for (const verb of ["edit", "assign", "transition", "comment create", "link create", "link delete"])
      w.answer("acli", `jira workitem ${verb} *`, "✓ Done\n");
  } else if (tracker === "gitlab") {
    w.answer("glab", `api --method POST projects/acme%2Fshop/issues --hostname *`, json({ number: 43 }));
    w.answer("glab", `api --method PUT projects/acme%2Fshop/issues/4? *`, json());
    w.answer("glab", `api --method POST projects/acme%2Fshop/issues/4?/notes *`, { id: 9100 });
    w.answer("glab", `api --method POST projects/acme%2Fshop/issues/4?/links *`, {});
    w.answer("glab", `api --method DELETE projects/acme%2Fshop/issues/4?/links/* *`, {});
    const note = { type: null, author: { username: "dana" }, created_at: "2026-12-15T10:00:00.000Z" };
    w.answer("glab", `${project}/42/discussions[?]*`, [
      { id: "t0", individual_note: true, notes: [{ ...note, id: 1, body: "added bug label", system: true }] },
      { id: "t1", individual_note: true, notes: [{ ...note, id: 8001, body: "Seen on mobile too.", system: false }] },
    ]);
  } else {
    w.answer("gh", "issue create *", "https://github.com/acme/shop/issues/43\n");
    w.answer("gh", "issue comment *", "https://github.com/acme/shop/issues/42#issuecomment-9100\n");
    for (const verb of ["edit", "close", "reopen"]) w.answer("gh", `issue ${verb} *`, "");
  }
  /** Another ticket, linked to none. */
  const there = (number: number) => {
    if (tracker === "gitlab") w.answer("glab", `${project}/${number}/links *`, []);
    w.answer(cli, view.replace("42", `${number}`), json({ number, title: `Ticket ${number}`, links: [] }));
  };
  const gone = (number: number) => {
    const says = {
      github: `GraphQL: Could not resolve to an issue or pull request with the number of ${number}. (repository.issue)\n`,
      gitlab: "ERROR\n\n  404 Not found (HTTP 404)\n",
      jira: "✗ Error: Issue does not exist or you do not have permission to see it.\n",
    };
    w.answer(cli, view.replace("42", `${number}`), says[tracker], 1);
  };
  there(43);
  ticket();
  /** How a command says which tracker, when no key does. */
  const place = tracker === "jira" ? ["--in", "SHOP"] : ["--in", tracker];
  return { ...w, tracker, cli, ticket, there, gone, lists, key, url42: url(42), link: url, place };
}
export type Tracked = ReturnType<typeof tracked>;
