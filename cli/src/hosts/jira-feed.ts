import { localDay } from "../vault/check.ts";
import { minutesSince } from "./feeds.ts";
import { type IssueJson, jiraCalls, quoted } from "./jira.ts";
import type { Feed, Listed } from "./types.ts";

const MOST = 100;

/** The user's tickets across Jira, and those they touched on a day. */
export function jiraFeed(cwd: string): Feed {
  const { search, browse } = jiraCalls(cwd);
  const list = <T>(jql: string, as: (json: IssueJson) => T): Listed<T> => {
    const found = search(jql, "key,summary,status,priority,labels", MOST + 1);
    return { items: found.slice(0, MOST).map(as), more: found.length > MOST };
  };
  /** The user's own id, which only a ticket that names them tells. */
  const account = (): string | undefined => {
    for (const who of ["assignee", "reporter"] as const) {
      const [found] = search(`${who} = currentUser() ORDER BY updated DESC`, who, 1);
      const id = found?.fields[who]?.accountId;
      if (id) return id;
    }
    return undefined;
  };

  return {
    name: "Jira",
    tickets: () =>
      list("assignee = currentUser() AND statusCategory != Done ORDER BY priority DESC, updated DESC", (json) => ({
        ...{ key: json.key, url: browse(json.key), title: json.fields.summary ?? "" },
        ...{ status: json.fields.status?.name ?? "unknown", labels: json.fields.labels ?? [] },
        ...(json.fields.priority ? { priority: json.fields.priority.name } : {}),
      })),
    did: (day) => {
      // Jira reads a date in the time zone of the user's profile there, but minutes ago are the same everywhere.
      const start = minutesSince(day);
      const end = minutesSince(localDay(1, new Date(`${day}T12:00:00`)));
      const id = account();
      const touched = id
        ? `issuekey in updatedBy(${quoted(id)}, "${day}", "${day}") AND updated >= "-${start}m"`
        : `(assignee = currentUser() OR reporter = currentUser() OR status CHANGED BY currentUser()) AND updated >= "-${start}m"${end > 0 ? ` AND updated < "-${end}m"` : ""}`;
      return list(`${touched} ORDER BY updated DESC`, (json) => ({
        ...{ url: browse(json.key), title: `${json.key} ${json.fields.summary ?? ""}`, tickets: [] },
        did: [`updated, now ${json.fields.status?.name ?? "unknown"}`],
      }));
    },
  };
}
