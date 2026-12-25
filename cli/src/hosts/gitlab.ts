import { createHash } from "node:crypto";
import { Refused, triedTo } from "../shell.ts";
import { atLast, REST, tool, UNANSWERED } from "./tool.ts";
import type { CodeHost, Line, Note, Place, Pull, Repo, Seen, Stacked, Standing, Thread } from "./types.ts";

type Person = { id: number; username: string };
type Pipeline = { id: number; status: string; web_url: string };
type PullJson = {
  iid: number;
  web_url: string;
  title: string;
  description?: string | null;
  author: { username: string };
  state: string;
  draft?: boolean;
  target_branch: string;
  source_branch: string;
  source_project_id?: number;
  target_project_id?: number;
  sha: string;
  merge_commit_sha?: string | null;
  squash_commit_sha?: string | null;
  detailed_merge_status?: string;
  has_conflicts?: boolean;
  reviewers?: Person[];
  assignees?: Person[];
  labels?: string[];
  head_pipeline?: Pipeline | null;
  diff_refs?: { base_sha: string; start_sha: string; head_sha: string };
};
type NoteJson = {
  id: number;
  type: string | null;
  body: string;
  author: { username: string };
  created_at: string;
  system?: boolean;
  resolvable?: boolean;
  resolved?: boolean;
  resolved_by?: { username: string } | null;
  position?: { new_path?: string; old_path?: string; new_line?: number | null; old_line?: number | null };
};

const isFork = ({ source_project_id: from, target_project_id: to }: PullJson) => from !== to;

/** GitLab keeps a draft in its title. */
const DRAFT = /^\s*(?:\[draft\]|\(draft\)|draft:)\s*/i;
const PIPELINE: Record<string, Standing> = {
  success: "pass",
  skipped: "pass",
  failed: "fail",
  canceled: "fail",
  // Nothing more runs until someone starts a job by hand.
  manual: "fail",
};

/** glab's plain calls to GitLab's web service, whose shapes GitLab documents, about one project. */
export function gitlabCalls({ site, path }: Repo, cwd: string) {
  const glab = tool("glab", site, cwd);
  const project = `projects/${encodeURIComponent(path)}`;
  const at = (route: string) => [`${project}/${route}`, "--hostname", site];
  const read = <T>(route: string, ...more: string[]) => glab.json<T>(["api", ...at(route), ...more]);
  const send = (method: string, route: string, body: unknown = {}) =>
    glab.asks(
      ["api", "--method", method, ...at(route), "--header", "Content-Type: application/json", "--input", "-"],
      JSON.stringify(body),
    );
  /** What's at a route, or nothing when GitLab says there's no such thing. */
  const find = <T>(route: string): T | undefined => {
    const ran = glab.tries(["api", ...at(route)]);
    if (ran.code && /\b404\b/.test(ran.err + ran.out)) return undefined;
    if (ran.code) throw glab.failed(ran);
    return glab.read(ran.out);
  };
  let known: Person | undefined;
  const me = () => (known ??= glab.json<Person>(["api", "user", "--hostname", site]));
  /** GitLab's number for someone, by login or as `me`. */
  const idOf = (name: string): number => {
    if (name === "me") return me().id;
    const username = name.replace(/^@/, "");
    const [found] = glab.json<Person[]>(["api", `users?username=${encodeURIComponent(username)}`, "--hostname", site]);
    if (!found) throw new Refused(`GitLab has nobody called ${username}`);
    return found.id;
  };
  /** Refuses a label the project lacks: GitLab makes a new one of any name it doesn't know, a mistyped one too. */
  const needLabels = (labels: string[]) => {
    const isKnown = (label: string) =>
      read<{ name: string }[]>(`labels?search=${encodeURIComponent(label)}&per_page=100`).some(
        ({ name }) => name === label,
      );
    const unknown = labels.filter((label) => !isKnown(label));
    if (unknown.length)
      throw new Refused(
        `${path} has no label ${unknown.join(" or ")}, and GitLab would make a new one: its own are on https://${site}/${path}/-/labels`,
      );
  };
  return { glab, at, read, send, find, me, idOf, needLabels };
}

const NO_RELEASES = "releases are published only on GitHub, and this repo is on GitLab";

/** GitLab, through glab. */
export function gitlab(repo: Repo, cwd: string): CodeHost {
  const { glab, at, read, send, find, me, idOf, needLabels } = gitlabCalls(repo, cwd);
  const web = `https://${repo.site}/${repo.path}`;
  const single = (number: number) => find<PullJson>(`merge_requests/${number}`);

  type Reviewer = { user: { username: string }; state?: string };
  const approvalsOf = (number: number) =>
    find<{ approved_by?: Reviewer[]; approvals_left?: number }>(`merge_requests/${number}/approvals`);
  const isMe = ({ user }: Reviewer) => user.username === me().username;
  /** Those who ask for changes still. */
  const askers = (number: number) =>
    read<Reviewer[]>(`merge_requests/${number}/reviewers`).filter(({ state }) => state === "requested_changes");
  const reviewOf = (json: PullJson): Pull["review"] => {
    // Its merge status names only the first thing in the way.
    if (json.reviewers?.length && askers(json.iid).length) return "changes";
    const said = approvalsOf(json.iid);
    if (!said) return "unknown";
    if (said.approved_by?.length && !said.approvals_left) return "approved";
    return said.approved_by?.length || said.approvals_left || json.reviewers?.length ? "waiting" : "none";
  };
  const stackedOf = (json: Pick<PullJson, "iid" | "web_url" | "title" | "draft">): Stacked => ({
    number: json.iid,
    name: `!${json.iid}`,
    url: json.web_url,
    title: json.title.replace(DRAFT, ""),
    draft: json.draft ?? DRAFT.test(json.title),
  });
  const seenOf = (json: PullJson): Seen => ({
    ...stackedOf(json),
    author: json.author.username,
    mine: json.author.username === me().username,
    // `locked` is one being merged right now.
    state: json.state === "merged" || json.state === "closed" ? json.state : "open",
  });
  const readPull = (json: PullJson): Pull => {
    const mergedAs = json.merge_commit_sha ?? json.squash_commit_sha ?? json.sha;
    const isTold = !["checking", "unchecked", "preparing", undefined].includes(json.detailed_merge_status);
    return {
      ...seenOf(json),
      body: json.description ?? "",
      base: json.target_branch,
      branch: json.source_branch,
      head: json.sha,
      ...(json.state === "merged" ? { mergedAs } : {}),
      ...(json.diff_refs ? { onto: json.diff_refs.base_sha } : {}),
      fork: isFork(json),
      checks: standingOf(json.head_pipeline),
      review: reviewOf(json),
      asked: json.reviewers?.map(({ username }) => username) ?? "unknown",
      reviewers: json.reviewers?.map(({ username }) => username) ?? "unknown",
      labels: json.labels ?? "unknown",
      assignees: json.assignees?.map(({ username }) => username) ?? "unknown",
      conflicts: json.has_conflicts ? "yes" : isTold ? "no" : "unknown",
      closes: [],
    };
  };
  const noteUrl = (pull: Pull, id: number) => `${pull.url}#note_${id}`;
  const noteAt = ({ number }: Pull, { url }: Note) =>
    `merge_requests/${number}/notes/${/#note_(\d+)$/.exec(url)?.[1] ?? ""}`;

  // Publishing a review sends every draft there is, one of the user's own too.
  const blocked = ({ number, url }: Pull) => {
    const waiting = read<unknown[]>(`merge_requests/${number}/draft_notes?per_page=100`).length;
    return waiting
      ? `${waiting} comments of yours are drafts on ${url} already, and publishing sends every draft: publish or delete them there first`
      : undefined;
  };

  return {
    me: () => me().username,
    pull: (ref) => {
      let number = ref;
      if (typeof number === "string") {
        const query = `merge_requests?source_branch=${encodeURIComponent(number)}&order_by=created_at&sort=desc&per_page=20`;
        // A fork's branch of that name isn't this repo's.
        const found = read<PullJson[]>(query).filter((each) => !isFork(each));
        const first = found.find(({ state }) => state === "opened") ?? found[0];
        if (!first) return undefined;
        number = first.iid;
      }
      // Only this one tells its pipeline.
      const json = single(number);
      return json && readPull(json);
    },
    find: ({ text, state, author, reviewer, label }, most) => {
      const login = (name: string) => encodeURIComponent(name === "me" ? me().username : name);
      const query = [
        ...(text ? [`search=${encodeURIComponent(text)}`] : []),
        ...(state === "all" ? [] : [`state=${state === "open" ? "opened" : state}`]),
        ...(author ? [`author_username=${login(author)}`] : []),
        ...(reviewer ? [`reviewer_username=${login(reviewer)}`] : []),
        ...(label ? [`labels=${encodeURIComponent(label)}`] : []),
        `order_by=updated_at&sort=desc&per_page=${most + 1}`,
      ];
      const found = read<PullJson[]>(`merge_requests?${query.join("&")}`);
      return { items: found.slice(0, most).map(seenOf), more: found.length > most };
    },
    stacked: (branch) =>
      read<PullJson[]>(
        `merge_requests?state=opened&target_branch=${encodeURIComponent(branch)}&per_page=100`,
        "--paginate",
      ).map(stackedOf),
    keeps: (branch) => !!find<{ protected?: boolean }>(`repository/branches/${encodeURIComponent(branch)}`)?.protected,
    titles: () =>
      read<PullJson[]>("merge_requests?state=merged&order_by=updated_at&sort=desc&per_page=20").map(
        ({ title }) => title,
      ),
    checks: ({ number }) => {
      const pipeline = single(number)?.head_pipeline;
      const standing = standingOf(pipeline);
      if (!pipeline || standing !== "fail") return { standing, failed: [] };
      const failed = read<{ id: number; name: string; web_url: string; allow_failure?: boolean }[]>(
        `pipelines/${pipeline.id}/jobs?scope[]=failed&per_page=100`,
      ).filter((job) => !job.allow_failure);
      const why =
        pipeline.status === "manual" ? "a job someone has to start by hand" : `the pipeline (${pipeline.status})`;
      return {
        standing,
        failed: failed.length
          ? failed.map(({ id, name, web_url }) => ({ id: `${id}`, name, url: web_url }))
          : [{ name: why, url: pipeline.web_url }],
      };
    },
    log: (job) => glab.asks(["ci", "trace", job, "--repo", web]),
    unreleasable: () => NO_RELEASES,
    release: () => undefined,
    threads: (pull) =>
      read<{ id: string; notes: NoteJson[] }[]>(
        `merge_requests/${pull.number}/discussions?per_page=100`,
        "--paginate",
      ).flatMap(({ id, notes: all }): Thread[] => {
        // GitLab writes its own there too: a label added, a push.
        const notes = all.filter(({ system }) => !system);
        const [first] = notes;
        if (!first) return [];
        const { position } = first;
        const file = position?.new_path ?? position?.old_path;
        const line = position?.new_line ?? position?.old_line;
        const canResolve = notes.filter(({ resolvable }) => resolvable);
        const resolved = canResolve.length > 0 && canResolve.every((note) => note.resolved);
        const by = resolved ? canResolve.find((note) => note.resolved_by)?.resolved_by?.username : undefined;
        return [
          {
            id,
            url: noteUrl(pull, first.id),
            general: !position && !canResolve.length,
            resolved,
            ...(by ? { resolver: { author: by, mine: by === me().username } } : {}),
            ...(file ? { path: file } : {}),
            ...(line ? { line } : {}),
            notes: notes.map((note) => ({
              author: note.author.username,
              mine: note.author.username === me().username,
              body: note.body,
              url: noteUrl(pull, note.id),
              at: note.created_at,
            })),
          },
        ];
      }),
    blocked,
    verdict: ({ number }) => {
      if (approvalsOf(number)?.approved_by?.some(isMe)) return { id: "", verdict: "approve" };
      return askers(number).some(isMe) ? { id: "", verdict: "request changes" } : undefined;
    },
    ref: (number) => `refs/merge-requests/${number}/head`,
    link: ({ url, head }, file, from, to) =>
      `${url.replace(/\/merge_requests\/\d+$/, "")}/blob/${head}/${file}#L${from}${to !== undefined && to !== from ? `-${to}` : ""}`,

    open: ({ title, body, base, branch, draft }) => {
      const made = send("POST", "merge_requests", {
        source_branch: branch,
        target_branch: base,
        title: `${draft ? "Draft: " : ""}${title}`,
        description: body,
        assignee_id: me().id,
      });
      return glab.read<{ web_url: string }>(made).web_url;
    },
    edit: (pull, { title = pull.title, body, base, draft = pull.draft }) => {
      send("PUT", `merge_requests/${pull.number}`, {
        ...(title !== pull.title || draft !== pull.draft ? { title: `${draft ? "Draft: " : ""}${title}` } : {}),
        ...(body === undefined ? {} : { description: body }),
        ...(base === undefined ? {} : { target_branch: base }),
      });
    },
    tag: ({ number, url }, { reviewers, labels, assignees }) => {
      needLabels(labels.on);
      const now = single(number);
      // It takes a list of people whole, so whoever else is on it is named again.
      const ids = (there: Person[] | undefined, what: string, on: string[], off: string[]) => {
        if (!there)
          throw new Refused(`GitLab didn't say who its ${what} are, and takes only the whole list: do it on ${url}`);
        const has = new Set(there.map(({ id }) => id));
        for (const name of on) has.add(idOf(name));
        for (const name of off) has.delete(idOf(name));
        return has.size ? [...has] : [0];
      };
      const isThere = (name: string) =>
        !!now?.reviewers?.some(({ username }) => username.toLowerCase() === name.toLowerCase());
      const [again, fresh] = [reviewers.on.filter(isThere), reviewers.on.filter((name) => !isThere(name))];
      const body = {
        ...(fresh.length || reviewers.off.length
          ? { reviewer_ids: ids(now?.reviewers, "reviewers", fresh, reviewers.off) }
          : {}),
        ...(labels.on.length ? { add_labels: labels.on.join(",") } : {}),
        ...(labels.off.length ? { remove_labels: labels.off.join(",") } : {}),
        ...(assignees.on.length || assignees.off.length
          ? { assignee_ids: ids(now?.assignees, "assignees", assignees.on, assignees.off) }
          : {}),
      };
      const isMore = Object.keys(body).length > 0;
      if (isMore) send("PUT", `merge_requests/${number}`, body);
      if (!again.length) return { also: [], unseen: [] };
      const ask = () => glab.asks(["mr", "update", `${number}`, "--repo", web, "--re-request-review", again.join(",")]);
      if (isMore) atLast(REST, ask);
      else ask();
      return { also: [`asked again: ${again.join(", ")}, which takes off an approval they gave`], unseen: [] };
    },
    move: ({ number }, to) => {
      send("PUT", `merge_requests/${number}`, { state_event: to === "closed" ? "close" : "reopen" });
    },
    rerun: ({ number }, failed) => {
      const pipeline = single(number)?.head_pipeline;
      const why =
        pipeline?.status === "manual"
          ? "it didn't fail, it waits"
          : triedTo(() => send("POST", `pipelines/${pipeline?.id}/retry`))?.message.replaceAll("\n", " ");
      return why ? failed.map((job) => ({ job, why })) : [];
    },
    merge: ({ number, head }, squash, deletes) => {
      send("PUT", `merge_requests/${number}/merge`, {
        sha: head,
        // Else it may only promise to merge once its checks pass.
        auto_merge: false,
        should_remove_source_branch: deletes,
        squash: squash !== undefined,
        ...(squash ? { squash_commit_message: `${squash.subject}\n\n${squash.body}`.trimEnd() } : {}),
      });
    },
    // Each a draft only you see, then all of them published at once, so one refused leaves nothing half sent.
    review: (pull, comments, verdict, sent) => {
      const drafts = `merge_requests/${pull.number}/draft_notes`;
      if (comments.length) {
        const refs = single(pull.number)?.diff_refs;
        const made: number[] = [];
        try {
          for (const { place, body } of comments) {
            const position = place && refs ? { position: { ...refs, ...asPosition(place) } } : {};
            made.push(glab.read<{ id: number }>(send("POST", drafts, { note: body, ...position })).id);
          }
          send(
            "POST",
            `${drafts}/bulk_publish`,
            verdict === "request changes" ? { reviewer_state: "requested_changes" } : {},
          );
        } catch (error) {
          if (!(error instanceof Refused)) throw error;
          // With no answer, they may be published all the same, and are drafts no longer.
          const isLost = made.length === comments.length && UNANSWERED.test(error.message);
          let there: { id: number }[] = [];
          if (isLost && triedTo(() => (there = read(`${drafts}?per_page=100`))))
            throw new Refused(`${error.message}\nwhether its comments were published is unknown: look on ${pull.url}`);
          if (!isLost || there.length) {
            const left = made.filter((id) => glab.tries(["api", "--method", "DELETE", ...at(`${drafts}/${id}`)]).code);
            const kept = `\n${left.length} drafts are still there, seen only by you: delete them on ${pull.url}`;
            throw new Refused(`${error.message}${left.length ? kept : ""}`);
          }
        }
        sent(comments);
      }
      // Tied to what was reviewed: GitLab refuses it once the branch has moved.
      if (verdict === "approve") send("POST", `merge_requests/${pull.number}/approve`, { sha: pull.head });
    },
    comment: (pull, body) =>
      noteUrl(pull, glab.read<{ id: number }>(send("POST", `merge_requests/${pull.number}/notes`, { body })).id),
    reply: (pull, { id }, body) =>
      noteUrl(
        pull,
        glab.read<{ id: number }>(send("POST", `merge_requests/${pull.number}/discussions/${id}/notes`, { body })).id,
      ),
    publish: () => {
      throw new Refused(NO_RELEASES);
    },
    resolve: ({ number }, { id }) => {
      send("PUT", `merge_requests/${number}/discussions/${id}`, { resolved: true });
    },
    reopen: ({ number }, { id }) => {
      send("PUT", `merge_requests/${number}/discussions/${id}`, { resolved: false });
    },
    // Neither call takes a reason.
    dismiss: (pull, { verdict }) => {
      const route = `merge_requests/${pull.number}`;
      if (verdict === "approve") {
        send("POST", `${route}/unapprove`);
        return false;
      }
      const why = blocked(pull);
      if (why) throw new Refused(why);
      // An empty review saying only that they've looked again.
      send("POST", `${route}/draft_notes/bulk_publish`, { reviewer_state: "reviewed" });
      if (askers(pull.number).some(isMe))
        throw new Refused(
          `your request for changes still stands: a GitLab from before July 2026 clears one only by your approval\n${pull.url}`,
        );
      return false;
    },
    editNote: (pull, note, body) => {
      send("PUT", noteAt(pull, note), { body });
    },
    deleteNote: (pull, note) => {
      send("DELETE", noteAt(pull, note));
    },
  };
}

const standingOf = (pipeline?: Pipeline | null): Standing =>
  pipeline ? (PIPELINE[pipeline.status] ?? "pending") : pipeline === null ? "none" : "unknown";

/** A place as GitLab names one: an added line by its new number, a removed one by its old, any other by both. */
function asPosition({ path, was, from, to }: Place) {
  const sides = ({ kind, old, new: now }: Line) => ({
    ...(kind === "removed" ? {} : { new_line: now }),
    ...(kind === "added" ? {} : { old_line: old }),
  });
  const file = createHash("sha1").update(path).digest("hex");
  const end = (line: Line) => ({
    line_code: `${file}_${line.old}_${line.new}`,
    ...(line.kind === "same" ? {} : { type: line.kind === "added" ? "new" : "old" }),
    ...sides(line),
  });
  const isRange = from.old !== to.old || from.new !== to.new;
  return {
    position_type: "text",
    old_path: was,
    new_path: path,
    ...sides(to),
    ...(isRange ? { line_range: { start: end(from), end: end(to) } } : {}),
  };
}
