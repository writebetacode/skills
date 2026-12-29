import { ticketsOf } from "../pulls/pull.ts";
import { attempt } from "../shell.ts";
import { dayStart, onDay } from "../when.ts";
import { lastWords, once, tally } from "./feeds.ts";
import { conflictsOf, reviewOf } from "./github.ts";
import { githubReader } from "./reader.ts";
import type { Did, Feed, Listed, Own, Standing } from "./types.ts";

type Who = { login: string; __typename?: string } | null;
type Said = { author: Who; body: string; url: string; createdAt?: string; submittedAt?: string; state?: string };
type List<T> = { issueCount: number; nodes: T[] };
type Nodes<T> = { nodes: T[] };
type Asked = { url: string; title: string; createdAt: string; author: Who; headRefName: string };
type Reviewed = Asked & { headRefOid: string; viewerLatestReview?: { commit: { oid: string } | null } | null };
type Named = { url: string; title: string; body: string; headRefName: string; closingIssuesReferences: Nodes<Named> };
type OwnJson = Named & {
  isDraft: boolean;
  mergeable: string;
  reviewDecision: string | null;
  latestReviews: Nodes<{ state: string }>;
  commits: Nodes<{ commit: { statusCheckRollup: { state: string } | null } }>;
  reviewThreads: Nodes<{ isResolved: boolean; comments: Nodes<Said> }>;
  comments: Nodes<Said>;
  reviews: Nodes<Said>;
};
type IssueJson = { number: number; url: string; title: string; labels: Nodes<{ name: string }> };
type InboxJson = {
  viewer: { login: string };
  asked: List<Asked>;
  reviewed: List<Reviewed>;
  own: List<OwnJson>;
  tickets: List<IssueJson>;
};

const NAMED = "url title body headRefName closingIssuesReferences(first:10){nodes{url}}";
const SAID = "author{login __typename} body url";
const ASKED = "url title createdAt author{login} headRefName";
const search = (name: string, words: string, fields: string, most: number) =>
  `${name}:search(query:"is:open archived:false ${words}",type:ISSUE,first:${most}){issueCount nodes{${fields}}}`;
const pulls = (fields: string) => `... on PullRequest{${fields}}`;
/** Everything but notifications, in one call: a search each, one after another, tripped GitHub's limit. */
const INBOX = `query{viewer{login}
${search("asked", "is:pr review-requested:@me", pulls(ASKED), 100)}
${search("reviewed", "is:pr reviewed-by:@me -author:@me", pulls(`${ASKED} headRefOid viewerLatestReview{commit{oid}}`), 100)}
${search(
  "own",
  "is:pr author:@me",
  pulls(`${NAMED} isDraft mergeable reviewDecision latestReviews(first:20){nodes{state}}
    commits(last:1){nodes{commit{statusCheckRollup{state}}}}
    reviewThreads(last:50){nodes{isResolved comments(last:1){nodes{${SAID} createdAt}}}}
    comments(last:30){nodes{${SAID} createdAt}} reviews(last:30){nodes{${SAID} submittedAt state}}`),
  50,
)}
${search("tickets", "is:issue assignee:@me", "... on Issue{number url title labels(first:10){nodes{name}}}", 100)}}`;

const ROLLUP: Record<string, Standing> = { SUCCESS: "pass", FAILURE: "fail", ERROR: "fail" };
const listed = <T, U>({ issueCount, nodes }: List<T>, as: (json: T) => U): Listed<U> => ({
  // One a token can't see comes back as null.
  items: nodes.filter(Boolean).map(as),
  more: issueCount > nodes.length,
});

type Notice = {
  reason: string;
  updated_at: string;
  subject: { title: string; url: string | null };
  repository: { html_url: string };
};
/** Notices that ask nothing: a repo watched, a run that ended, something the user closed themselves. */
const IDLE = ["subscribed", "ci_activity", "state_change"];

type EventJson = {
  type: string;
  created_at: string;
  repo: { name: string };
  payload: {
    action?: string;
    ref?: string | null;
    ref_type?: string;
    number?: number;
    issue?: { number: number };
    pull_request?: { number: number };
    release?: { name?: string; tag_name: string; html_url: string };
  };
};

/** What waits on the user across GitHub, and what they did there. */
export function githubFeed(site: string, cwd: string): Feed {
  const { get, query } = githubReader(site, cwd);
  const web = `https://${site}`;
  const inbox = once(() => query<InboxJson>(INBOX));

  const asOwn = (json: OwnJson, me: string): Own => {
    const note = ({ author, body, url, createdAt, submittedAt }: Said) => ({
      ...{ author: author?.login ?? "ghost", mine: author?.login === me, body, url },
      at: createdAt ?? submittedAt ?? "",
    });
    const isPerson = ({ author, body }: Said) => author?.__typename !== "Bot" && body.trim() !== "";
    const rollup = json.commits.nodes[0]?.commit.statusCheckRollup;
    return {
      ...{ url: json.url, title: json.title, draft: json.isDraft },
      checks: rollup ? (ROLLUP[rollup.state] ?? "pending") : "none",
      review: reviewOf({ reviewDecision: json.reviewDecision ?? "", latestReviews: json.latestReviews.nodes }),
      conflicts: conflictsOf(json.mergeable),
      tickets: ticketsIn(json),
      owed: lastWords([
        ...json.reviewThreads.nodes.map(({ isResolved, comments }) => ({
          ...{ general: false, resolved: isResolved, notes: comments.nodes.map(note) },
        })),
        ...[...json.comments.nodes, ...json.reviews.nodes]
          .filter(isPerson)
          .map((said) => ({ general: true, resolved: false, notes: [note(said)] })),
      ]),
    };
  };

  return {
    name: site === "github.com" ? "GitHub" : `GitHub ${site}`,
    reviews: () => {
      const { asked, reviewed } = inbox();
      const as = (why: "asked" | "changed since") => (json: Asked) =>
        isUpdate(json.headRefName)
          ? []
          : [{ url: json.url, title: json.title, author: json.author?.login ?? "ghost", opened: json.createdAt, why }];
      const again = reviewed.nodes.filter(
        (json) => json?.viewerLatestReview?.commit && json.viewerLatestReview.commit.oid !== json.headRefOid,
      );
      const first = listed(asked, as("asked"));
      const urls = new Set(asked.nodes.map((json) => json?.url));
      const items = [...first.items.flat(), ...again.filter(({ url }) => !urls.has(url)).flatMap(as("changed since"))];
      return { items, more: first.more || reviewed.issueCount > reviewed.nodes.length };
    },
    owed: () => {
      const items = get<Notice[]>("notifications?per_page=100")
        .filter(({ reason }) => !IDLE.includes(reason))
        .map(({ reason, updated_at, subject, repository }) => ({
          url: pageOf(subject.url, web) ?? repository.html_url,
          title: subject.title,
          why: reason.replaceAll("_", " "),
          at: updated_at,
        }));
      const updates = updatesIn(items.filter(({ why }) => why === "assign").map(({ url }) => url));
      return { items: items.filter(({ why, url }) => why !== "assign" || !updates.includes(url)), more: false };
    },
    pulls: () => {
      const { own, viewer } = inbox();
      return listed(own, (json) => asOwn(json, viewer.login));
    },
    tickets: () =>
      listed(inbox().tickets, ({ number, url, title, labels }) => ({
        ...{ key: `#${number}`, url, title, status: "open", labels: labels.nodes.map(({ name }) => name) },
      })),
    did: (day) => {
      const { login } = get<{ login: string }[]>("user")[0] ?? { login: "" };
      const events = get<EventJson[]>(`users/${login}/events?per_page=100`);
      const oldest = events.at(-1)?.created_at;
      const { add, all } = tally();
      // It gives them newest first.
      for (const { type, repo, payload } of events.filter(({ created_at }) => onDay(created_at, day)).reverse()) {
        const { action = "", ref, ref_type } = payload;
        const number = payload.pull_request?.number ?? payload.issue?.number;
        const place = `${web}/${repo.name}${number ? `/issues/${number}` : ""}`;
        if (type === "PushEvent") add(place, `pushed to ${ref?.replace(/^refs\/heads\//, "")}`);
        else if (type === "CreateEvent" && ref_type === "tag") add(place, `tagged ${ref}`);
        else if (type === "ReleaseEvent" && payload.release)
          add(payload.release.html_url, "released", payload.release.name || payload.release.tag_name);
        else if (/^PullRequestReview/.test(type)) add(place, "reviewed");
        else if (type === "IssueCommentEvent") add(place, "commented");
        else if (/^(?:opened|closed|merged|reopened)$/.test(action)) add(place, action);
      }
      return { items: titled(all()), more: events.length >= 300 && !!oldest && new Date(oldest) >= dayStart(day) };
    },
  };

  /** Which of these addresses are pull requests Dependabot or Renovate opened, which a notice doesn't say. */
  function updatesIn(urls: string[]): string[] {
    const asks = urls.flatMap((url, i) => {
      const [, owner, name, number] = /([^/]+)\/([^/]+)\/pull\/(\d+)$/.exec(url) ?? [];
      return number ? [`p${i}:${repository(owner, name)}{pullRequest(number:${number}){headRefName}}`] : [];
    });
    type Found = Record<string, { pullRequest: { headRefName: string } | null } | null>;
    // Not told, each is listed: one too many is better than one missed.
    const answer = (asks.length && attempt(() => query<Found>(`query{${asks.join(" ")}}`)).got) || {};
    return urls.filter((_, i) => isUpdate(answer[`p${i}`]?.pullRequest?.headRefName ?? ""));
  }

  /** Its events name a pull request or an issue by number alone, so their titles are asked for, all at once. */
  function titled(did: Did[]): Did[] {
    const places = did.map(({ url }) => /^https:\/\/[^/]+\/([^/]+)\/([^/]+)\/issues\/(\d+)$/.exec(url));
    const asks = places.flatMap((place, i) => {
      const [, owner, name, number] = place ?? [];
      if (!number) return [];
      const fields = `... on PullRequest{${NAMED} state viewerDidAuthor} ... on Issue{url title}`;
      return `d${i}:${repository(owner, name)}{issueOrPullRequest(number:${number}){${fields}}}`;
    });
    type FoundJson = Named & { state?: string; viewerDidAuthor?: boolean };
    type Found = Record<string, { issueOrPullRequest: FoundJson | null } | null>;
    const answer = asks.length ? query<Found>(`query{${asks.join(" ")}}`) : {};
    return did.map((each, i) => {
      if (!places[i]) return { ...each, title: each.title || each.url.slice(web.length + 1) };
      const found = answer[`d${i}`]?.issueOrPullRequest;
      if (!found) return { ...each, title: each.url.slice(web.length + 1) };
      // An event says a merge as a close.
      const did_ = each.did.map((word) => (word === "closed" && found.state === "MERGED" ? "merged" : word));
      const tickets = found.viewerDidAuthor ? ticketsIn(found) : [];
      return { url: found.url, title: found.title, did: [...new Set(did_)], tickets };
    });
  }
}

const repository = (owner?: string, name?: string) =>
  `repository(owner:${JSON.stringify(owner)},name:${JSON.stringify(name)})`;

const ticketsIn = (json: Named): string[] =>
  ticketsOf({ ...json, branch: json.headRefName, closes: json.closingIssuesReferences.nodes.map(({ url }) => url) });

export const isUpdate = (branch: string) => /^(?:dependabot|renovate)\//.test(branch);

/** The page of what an address in the web service names. */
function pageOf(url: string | null, web: string): string | undefined {
  const [, path] = /\/repos\/(.+)$/.exec(url ?? "") ?? [];
  return path && `${web}/${path.replace(/\/pulls\/(\d+)$/, "/pull/$1")}`;
}
