import { ticketsOf } from "../pulls/pull.ts";
import { triedTo } from "../shell.ts";
import { lastWords, once, onDay, tally } from "./feeds.ts";
import { isUpdate } from "./github-feed.ts";
import { gitlab } from "./gitlab.ts";
import { gitlabReader } from "./reader.ts";
import type { CodeReads, Feed, Listed, Update } from "./types.ts";

type Person = { username: string };
type PullJson = {
  iid: number;
  title: string;
  web_url: string;
  source_branch: string;
  author: Person;
  created_at: string;
};
type TodoJson = {
  action_name: string;
  target_type: string;
  target_url: string;
  target: { title?: string; web_url?: string; author?: Person; created_at?: string };
  body?: string;
  created_at: string;
};
type NoteJson = { body: string; author: Person; system?: boolean; created_at: string };
type IssueJson = { iid: number; web_url: string; title: string; labels?: string[]; references?: { full: string } };
type EventJson = {
  action_name: string;
  project_id: number;
  target_type: string | null;
  target_iid: number | null;
  target_title: string | null;
  created_at: string;
  push_data?: { ref: string; ref_type: string; action: string };
  note?: { noteable_type: string; noteable_iid?: number };
};
const PATH = /^https?:\/\/[^/]+\/(.+?)\/-\//;
const PLACES: Record<string, string> = { MergeRequest: "merge_requests", Issue: "issues", WorkItem: "issues" };
/** To-dos about the user's own merge requests that the requests themselves tell. */
const OWN_STATE = ["build_failed", "unmergeable", "merge_train_removed"];
/** One a bot's token made: project_12_bot_ab, group_3_bot. */
const isBot = ({ author }: { author: string }) => /^(?:project|group)_\d+_bot|\[bot\]$/.test(author);

/** What waits on the user across a GitLab, and what they did there. */
export function gitlabFeed(site: string, cwd: string): Feed {
  const { get } = gitlabReader(site, cwd);
  const login = once(() => get<Person>("user", "once").username);
  const todos = once(() => get<TodoJson[]>("todos?state=pending&per_page=100"));
  const whole = <T>(items: T[]): Listed<T> => ({ items, more: false });
  const code = (url: string): CodeReads => gitlab({ host: "gitlab", site, path: PATH.exec(url)?.[1] ?? "" }, cwd);

  /** Whether one the user is a reviewer of waits on them: never answered, or pushed to since their last word on it. */
  const standsAt = ({ web_url, iid }: PullJson, asked: string | undefined): "asked" | "changed since" | undefined => {
    const project = encodeURIComponent(PATH.exec(web_url)?.[1] ?? "");
    const notes = get<NoteJson[]>(`projects/${project}/merge_requests/${iid}/notes?sort=desc&per_page=100`, "once");
    // An approval is a note GitLab writes in their name.
    const own = notes.find(({ author }) => author.username === login())?.created_at;
    if (!own || (asked && asked > own)) return "asked";
    const pushed = notes.find(({ system, body }) => system && /^added \d+ (?:new )?commits?/.test(body))?.created_at;
    return pushed && pushed > own ? "changed since" : undefined;
  };

  return {
    name: `GitLab ${site}`,
    reviews: () => {
      const asked = todos().filter(({ action_name }) => action_name === "review_requested");
      const mine = get<PullJson[]>(
        `merge_requests?scope=all&reviewer_username=${encodeURIComponent(login())}&state=opened&per_page=100`,
      ).filter(({ author }) => author.username !== login());
      const listed = mine.flatMap((json) => {
        const why = standsAt(json, asked.find(({ target_url }) => target_url === json.web_url)?.created_at);
        const { web_url: url, title, author, created_at: opened } = json;
        return why ? [{ url, title, author: author.username, opened, why }] : [];
      });
      return whole(listed);
    },
    owed: () =>
      whole(
        todos()
          .filter(({ action_name }) => action_name !== "review_requested" && !OWN_STATE.includes(action_name))
          .map(({ action_name, target_url, target, body, created_at }) => ({
            url: target_url,
            title: target.title ?? body ?? target_url,
            why: action_name.replaceAll("_", " "),
            at: created_at,
          })),
      ),
    pulls: () => {
      const own = get<PullJson[]>("merge_requests?scope=created_by_me&state=opened&per_page=100");
      return whole(
        own.flatMap(({ web_url, iid }) => {
          const host = code(web_url);
          const pull = host.pull(iid);
          if (!pull) return [];
          const threads = host.threads(pull).filter(({ general, notes }) => !(general && notes.every(isBot)));
          return [{ ...pull, tickets: ticketsOf(pull), owed: lastWords(threads) }];
        }),
      );
    },
    tickets: () =>
      whole(
        get<IssueJson[]>("issues?scope=assigned_to_me&state=opened&per_page=100").map(
          ({ iid, web_url: url, title, labels = [] }) => ({ key: `#${iid}`, url, title, status: "open", labels }),
        ),
      ),
    updates: (paths) =>
      paths.map((path) => {
        const route = `projects/${encodeURIComponent(path)}/merge_requests?state=opened&per_page=100`;
        let open: PullJson[] = [];
        const refused = triedTo(() => (open = get<PullJson[]>(route)));
        const items = open
          .filter(({ source_branch }) => isUpdate(source_branch))
          .map(({ web_url: url, title }): Update => ({ url, title }));
        return { path, found: refused?.message ?? whole(items) };
      }),
    did: (day) => {
      const near = (by: number) =>
        new Date(Date.parse(`${day}T12:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
      // Its days are its own time zone's, so a day more on each side is asked for, and each event's own time decides.
      const events = get<EventJson[]>(`events?after=${near(-2)}&before=${near(2)}&per_page=100`);
      const { add, all } = tally();
      type ProjectJson = { web_url: string; path_with_namespace: string };
      const projects = new Map<number, ProjectJson>();
      const projectOf = (id: number): ProjectJson => {
        // One that's gone since, or closed to the user, still has its number.
        let project = { web_url: `https://${site}/projects/${id}`, path_with_namespace: `project ${id}` };
        triedTo(() => (project = projects.get(id) ?? get<ProjectJson>(`projects/${id}`, "once")));
        projects.set(id, project);
        return project;
      };
      // Newest first, as it gives them.
      for (const event of events.filter(({ created_at }) => onDay(created_at, day)).reverse()) {
        const { project_id, action_name, push_data, note, target_title } = event;
        const project = projectOf(project_id);
        const kind = PLACES[note?.noteable_type ?? event.target_type ?? ""];
        const iid = note ? note.noteable_iid : event.target_iid;
        const word = note ? "commented" : action_name;
        if (push_data) {
          const { ref, ref_type, action } = push_data;
          const did = ref_type === "tag" ? `tagged ${ref}` : `pushed to ${ref}`;
          // A branch or tag taken away is an event of the same kind.
          if (action !== "removed") add(project.web_url, did, project.path_with_namespace);
        } else if (kind && iid) add(`${project.web_url}/-/${kind}/${iid}`, word, target_title ?? `${kind} ${iid}`);
        else add(project.web_url, word, project.path_with_namespace);
      }
      const items = all().map((each) => {
        const [, iid] = /\/-\/merge_requests\/(\d+)$/.exec(each.url) ?? [];
        const pull = iid ? code(each.url).pull(Number(iid)) : undefined;
        return pull ? { ...each, title: pull.title, tickets: pull.mine ? ticketsOf(pull) : [] } : each;
      });
      return whole(items);
    },
  };
}
