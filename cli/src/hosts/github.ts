import { Refused, triedTo } from "../shell.ts";
import { atLast, REST, tool } from "./tool.ts";
import type { Checks, CodeHost, Comment, Line, Names, Note, Pull, Repo, Seen, Standing, Thread } from "./types.ts";

type Who = { login: string } | null;
type Check = {
  __typename?: string;
  /** A run's, with its workflow's, or a status's own. */
  name?: string;
  workflowName?: string;
  context?: string;
  startedAt?: string;
  state?: string;
  status?: string;
  conclusion?: string;
};
type PullJson = {
  number: number;
  url: string;
  title: string;
  body?: string;
  author?: Who;
  state: string;
  isDraft?: boolean;
  baseRefName: string;
  headRefName: string;
  headRefOid: string;
  baseRefOid?: string;
  isCrossRepository?: boolean;
  mergeCommit?: { oid: string } | null;
  reviewDecision?: string;
  latestReviews?: { state: string; author?: Who }[];
  /** A person's login, or a team's org/name. */
  reviewRequests?: { login?: string; slug?: string }[];
  labels?: { name: string }[];
  assignees?: { login: string }[];
  mergeable?: string;
  statusCheckRollup?: Check[];
  closingIssuesReferences?: { url: string }[];
};
const PULL =
  "number,url,title,body,author,state,isDraft,baseRefName,headRefName,headRefOid,baseRefOid,isCrossRepository,mergeCommit,reviewDecision,latestReviews,reviewRequests,labels,assignees,mergeable,statusCheckRollup,closingIssuesReferences";
/** GitHub's own reviewer: gh takes it by one name, gives its reviews under another, and never shows it as asked. */
const COPILOT = /^copilot(-pull-request-reviewer|-swe-agent)?(\[bot\])?$/i;
const NO_PULL = /no pull requests found|could not resolve to a pullrequest/i;

type Said = { author: Who; body: string; url: string; createdAt?: string; submittedAt?: string };
type ThreadsJson = {
  data: {
    repository: {
      pullRequest: {
        reviewThreads: {
          nodes: {
            id: string;
            isResolved: boolean;
            resolvedBy?: Who;
            isOutdated?: boolean;
            path?: string;
            line?: number | null;
            originalLine?: number | null;
            comments: { totalCount?: number; nodes: Said[] };
          }[];
        };
        comments?: { totalCount?: number; nodes: Said[] };
        reviews?: { totalCount?: number; nodes: Said[] };
      };
    };
  };
}[];
// gh follows the one pageInfo it finds, so only the threads have it, and the rest say how many there are.
const THREADS = `query($owner:String!,$name:String!,$n:Int!,$endCursor:String){repository(owner:$owner,name:$name){pullRequest(number:$n){
reviewThreads(first:100,after:$endCursor){pageInfo{hasNextPage endCursor} nodes{id isResolved resolvedBy{login} isOutdated path line originalLine
comments(first:100){totalCount nodes{author{login} body url createdAt}}}}
comments(last:100){totalCount nodes{author{login} body url createdAt}}
reviews(last:100){totalCount nodes{author{login} body url submittedAt}}}}}`;
const RESOLVE = "mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{isResolved}}}";
const REOPEN = "mutation($id:ID!){unresolveReviewThread(input:{threadId:$id}){thread{isResolved}}}";
// Its list of every review keeps the state of one overtaken since; this has each person's as it stands.
const VERDICTS = `query($owner:String!,$name:String!,$n:Int!){repository(owner:$owner,name:$name){pullRequest(number:$n){
latestOpinionatedReviews(first:100){nodes{id state author{login}commit{oid}}}}}}`;
const DISMISS =
  "mutation($id:ID!,$why:String!){dismissPullRequestReview(input:{pullRequestReviewId:$id,message:$why}){pullRequestReview{state}}}";
type VerdictJson = { id: string; state: string; author: Who; commit?: { oid: string } | null };
type VerdictsJson = {
  data: {
    repository: {
      pullRequest: { latestOpinionatedReviews: { nodes: VerdictJson[] } | null };
    };
  };
};

const FAILED = ["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED", "STARTUP_FAILURE"];
const PASSED = ["SUCCESS", "NEUTRAL", "SKIPPED"];

/** What every call to gh about one repo takes. Each names its site, so one on GitHub Enterprise goes there. */
export function githubCalls({ site, path }: Repo, cwd: string) {
  const gh = tool("gh", site, cwd);
  const here = ["--repo", `${site}/${path}`];
  /** Its web service, for what gh has no command for. */
  const send = (method: string, route: string, body?: unknown): string =>
    gh.asks(
      [
        ...["api", "--method", method, "--hostname", site, `repos/${path}/${route}`],
        ...(body === undefined ? [] : ["--input", "-"]),
      ],
      body === undefined ? undefined : JSON.stringify(body),
    );
  let login: string | undefined;
  const me = () => (login ??= gh.json<{ login: string }>(["api", "user", "--hostname", site]).login);
  return { gh, here, send, me };
}

/** GitHub, through gh. */
export function github(repo: Repo, cwd: string): CodeHost {
  const { site, path } = repo;
  const { gh, here, send, me } = githubCalls(repo, cwd);
  const [owner = "", name = ""] = path.split("/");
  const isMe = (who?: Who) => who?.login === me();
  const post = <T>(route: string, body: unknown): T => gh.read(send("POST", route, body));
  const graphql = ["api", "graphql", "--hostname", site];
  const about = (pull: Pull) => ["-f", `owner=${owner}`, "-f", `name=${name}`, "-F", `n=${pull.number}`];

  const askedOf = ({ reviewRequests }: PullJson): Names =>
    reviewRequests?.map(({ login = "", slug }) => slug ?? login) ?? "unknown";
  const reviewersOf = (json: PullJson): Names => {
    const asked = askedOf(json);
    if (asked === "unknown" || !json.latestReviews) return "unknown";
    const reviewed = json.latestReviews.map(({ author }) => (author?.login ?? "ghost").replace(COPILOT, "copilot"));
    return [...new Set([...asked, ...reviewed])];
  };
  const seenOf = (json: PullJson): Seen => ({
    number: json.number,
    name: `#${json.number}`,
    url: json.url,
    title: json.title,
    draft: json.isDraft ?? false,
    author: json.author?.login ?? "ghost",
    mine: json.author?.login === me(),
    state: json.state.toLowerCase() as Pull["state"],
  });
  const readPull = (json: PullJson): Pull => ({
    number: json.number,
    name: `#${json.number}`,
    url: json.url,
    title: json.title,
    body: json.body ?? "",
    author: json.author?.login ?? "ghost",
    mine: isMe(json.author),
    state: json.state === "MERGED" ? "merged" : json.state === "CLOSED" ? "closed" : "open",
    draft: json.isDraft ?? false,
    base: json.baseRefName,
    branch: json.headRefName,
    head: json.headRefOid,
    ...(json.mergeCommit ? { mergedAs: json.mergeCommit.oid } : {}),
    ...(json.baseRefOid ? { onto: json.baseRefOid } : {}),
    fork: json.isCrossRepository ?? false,
    checks: standingOf(json.statusCheckRollup),
    review: reviewOf(json),
    asked: askedOf(json),
    reviewers: reviewersOf(json),
    labels: json.labels?.map((label) => label.name) ?? "unknown",
    assignees: json.assignees?.map((each) => each.login) ?? "unknown",
    conflicts: json.mergeable === "CONFLICTING" ? "yes" : json.mergeable === "MERGEABLE" ? "no" : "unknown",
    closes: (json.closingIssuesReferences ?? []).map(({ url }) => url),
  });

  const comment = (pull: Pull, body: string) =>
    urlIn(gh.asks(["pr", "comment", `${pull.number}`, ...here, "--body-file", "-"], body)) ?? pull.url;

  return {
    me,
    pull: (ref) => {
      // gh takes a branch named by digits for the number.
      if (typeof ref === "string" && /^#?\d+$/.test(ref)) {
        const list = ["pr", "list", ...here, "--head", ref, "--state", "all", "--json", PULL];
        const own = gh.json<PullJson[]>(list).filter(({ isCrossRepository }) => !isCrossRepository);
        const json = own.find(({ state }) => state === "OPEN") ?? own[0];
        return json && readPull(json);
      }
      const ran = gh.tries(["pr", "view", `${ref}`, ...here, "--json", PULL]);
      if (ran.code && NO_PULL.test(ran.err)) return undefined;
      if (ran.code) throw gh.failed(ran);
      return readPull(gh.read(ran.out));
    },
    find: ({ text, state, author, reviewer, label }, most) => {
      const login = (name: string) => (name === "me" ? "@me" : name);
      // A review that's in takes its request away, and answering a thread on your own counts as reviewing it.
      const reviewedBy = (who: string) =>
        who.includes("/")
          ? `team-review-requested:${who}`
          : `(review-requested:${who} OR (reviewed-by:${who} -author:${who}))`;
      const search = [
        ...(text ? [text] : []),
        // To GitHub a merged one is closed too.
        ...(state === "closed" ? ["is:unmerged"] : []),
        ...(reviewer ? [reviewedBy(login(reviewer))] : []),
        ...(text ? [] : ["sort:updated-desc"]),
      ];
      const found = gh.json<PullJson[]>([
        ...["pr", "list", ...here, "--search", search.join(" "), "--state", state],
        ...(author ? ["--author", login(author)] : []),
        ...(label ? ["--label", label] : []),
        ...["--limit", `${most + 1}`, "--json", "number,url,title,isDraft,state,author"],
      ]);
      return { items: found.slice(0, most).map(seenOf), more: found.length > most };
    },
    stacked: (branch) =>
      gh
        .json<Pick<PullJson, "number" | "url" | "title" | "isDraft">[]>([
          ...["pr", "list", ...here, "--state", "open", "--base", branch, "--limit", "1000"],
          ...["--json", "number,url,title,isDraft"],
        ])
        .map(({ number, url, title, isDraft: draft = false }) => ({ number, name: `#${number}`, url, title, draft })),
    // `protected` is told of a branch under any rule at all, such as one that only asks for a pull request.
    keeps: (branch) => {
      const about = (route: string) => [
        "api",
        "--hostname",
        site,
        `repos/${path}/${route}/${encodeURIComponent(branch)}`,
      ];
      const { protection } = gh.json<{ protection?: { enabled?: boolean } }>(about("branches"));
      return (
        !!protection?.enabled ||
        gh.json<{ type: string }[]>(about("rules/branches")).some(({ type }) => type === "deletion")
      );
    },
    titles: () =>
      gh
        .json<{ title: string }[]>(["pr", "list", ...here, "--state", "merged", "--limit", "20", "--json", "title"])
        .map(({ title }) => title),
    unreleasable: () => undefined,
    release: (tag) => {
      const ran = gh.tries(["release", "view", tag, ...here, "--json", "url"]);
      if (ran.code && /release not found/i.test(ran.err)) return undefined;
      if (ran.code) throw gh.failed(ran);
      return gh.read<{ url: string }>(ran.out).url;
    },
    checks: (pull): Checks => {
      const ran = gh.tries(["pr", "checks", `${pull.number}`, ...here, "--json", "name,bucket,link"]);
      if (/^no checks reported/m.test(ran.err)) return { standing: "none", failed: [] };
      if (ran.code && !ran.out.startsWith("[")) throw gh.failed(ran);
      const checks: { name: string; bucket: string; link: string }[] = gh.read(ran.out);
      const failed = checks.filter(({ bucket }) => bucket === "fail" || bucket === "cancel");
      const isRunning = checks.some(({ bucket }) => bucket === "pending");
      return {
        standing: failed.length ? "fail" : isRunning ? "pending" : checks.length ? "pass" : "none",
        // Only GitHub's own jobs have a log there.
        failed: failed.map(({ name, link }) => {
          const [, id] = /\/actions\/runs\/\d+\/job\/(\d+)/.exec(link) ?? [];
          return { name, url: link, ...(id ? { id } : {}) };
        }),
      };
    },
    log: (job) => {
      const failed = gh.asks(["run", "view", ...here, "--job", job, "--log-failed"]);
      return failed.trim() ? failed : gh.asks(["run", "view", ...here, "--job", job, "--log"]);
    },
    threads: (pull) => {
      const pages = gh.json<ThreadsJson>([
        ...[...graphql, "--paginate", "--slurp", ...about(pull)],
        ...["-f", `query=${THREADS}`],
      ]);
      const read = pages.map(({ data }) => data.repository.pullRequest);
      const note = ({ author, body, url, createdAt, submittedAt }: Said) => ({
        author: author?.login ?? "ghost",
        mine: isMe(author),
        body,
        url,
        at: createdAt ?? submittedAt ?? "",
      });
      const lines = read
        .flatMap(({ reviewThreads }) => reviewThreads.nodes)
        .map((thread): Thread => {
          const line = thread.line ?? thread.originalLine;
          const { totalCount = 0, nodes } = thread.comments;
          return {
            id: thread.id,
            url: nodes[0]?.url ?? pull.url,
            general: false,
            resolved: thread.isResolved,
            ...(thread.isResolved && thread.resolvedBy
              ? { resolver: { author: thread.resolvedBy.login, mine: isMe(thread.resolvedBy) } }
              : {}),
            outdated: thread.isOutdated ?? false,
            ...(thread.path ? { path: thread.path } : {}),
            ...(line ? { line } : {}),
            notes: nodes.map(note),
            ...(totalCount > nodes.length ? { more: true } : {}),
          };
        });
      // A review's own words, above its comments, are as general as a comment of their own.
      const general = [read[0]?.comments, read[0]?.reviews].flatMap((list) =>
        (list?.nodes ?? [])
          .filter(({ body }) => body.trim())
          .map(
            (said, i): Thread => ({
              id: "",
              url: said.url,
              general: true,
              resolved: false,
              notes: [note(said)],
              ...(i === 0 && (list?.totalCount ?? 0) > 100 ? { more: true } : {}),
            }),
          ),
      );
      return [...lines, ...general.sort((a, b) => ((a.notes[0]?.at ?? "") < (b.notes[0]?.at ?? "") ? -1 : 1))];
    },
    blocked: () => undefined,
    verdict: (pull) => {
      const { data } = gh.json<VerdictsJson>([...graphql, ...about(pull), "-f", `query=${VERDICTS}`]);
      const all = data.repository.pullRequest.latestOpinionatedReviews?.nodes ?? [];
      const own = all.find(({ state, author }) => /^(?:APPROVED|CHANGES_REQUESTED)$/.test(state) && isMe(author));
      const verdict = own?.state === "APPROVED" ? "approve" : "request changes";
      return own && { id: own.id, verdict, ...(own.commit ? { of: own.commit.oid } : {}) };
    },
    ref: (number) => `refs/pull/${number}/head`,
    link: ({ url, head }, file, from, to) =>
      `${url.replace(/\/pull\/\d+$/, "")}/blob/${head}/${file}#L${from}${to !== undefined && to !== from ? `-L${to}` : ""}`,

    open: ({ title, body, base, branch, draft }) => {
      const made = gh.asks(
        [
          ...["pr", "create", ...here, "--title", title, "--body-file", "-", "--base", base, "--head", branch],
          ...["--assignee", "@me", ...(draft ? ["--draft"] : [])],
        ],
        body,
      );
      return urlIn(made) ?? made.trim();
    },
    edit: ({ number }, { title, body, base, draft }) => {
      const args = [
        ...(title === undefined ? [] : ["--title", title]),
        ...(body === undefined ? [] : ["--body-file", "-"]),
        ...(base === undefined ? [] : ["--base", base]),
      ];
      if (args.length) gh.asks(["pr", "edit", `${number}`, ...here, ...args], body);
      if (draft === undefined) return;
      const ready = () => gh.asks(["pr", "ready", `${number}`, ...here, ...(draft ? ["--undo"] : [])]);
      if (args.length) atLast(REST, ready);
      else ready();
    },
    tag: ({ number }, { reviewers, labels, assignees }) => {
      const all = (option: string, names: string[]) =>
        names.flatMap((each) => [option, each.replace(COPILOT, "@copilot")]);
      gh.asks([
        ...["pr", "edit", `${number}`, ...here],
        ...[...all("--add-reviewer", reviewers.on), ...all("--remove-reviewer", reviewers.off)],
        ...labels.on.flatMap((label) => ["--add-label", label]),
        ...labels.off.flatMap((label) => ["--remove-label", label]),
        ...[...all("--add-assignee", assignees.on), ...all("--remove-assignee", assignees.off)],
      ]);
      const people = [...reviewers.on, ...reviewers.off, ...assignees.on, ...assignees.off];
      const unseen = people.filter((name) => COPILOT.test(name));
      return { also: unseen.length ? ["whether copilot is on it can't be read back: gh doesn't show it"] : [], unseen };
    },
    move: ({ number }, to) => {
      gh.asks(["pr", to === "closed" ? "close" : "reopen", `${number}`, ...here]);
    },
    rerun: (_, failed) => {
      // A run holds several jobs, and all that failed in it go again at once.
      const runOf = (url: string) => /\/actions\/runs\/(\d+)\/job\/\d+/.exec(url)?.[1];
      const runs = new Set(failed.flatMap(({ url }) => runOf(url) ?? []));
      const refused = new Map(
        [...runs].map((run) => [run, triedTo(() => gh.asks(["run", "rerun", run, ...here, "--failed"]))]),
      );
      return failed.flatMap((job) => {
        const run = runOf(job.url);
        const why = run ? refused.get(run)?.message.replaceAll("\n", " ") : "not one GitHub runs";
        return why ? [{ job, why }] : [];
      });
    },
    // With --repo, --delete-branch leaves the local branch and its checkout be, which `wbc branch prune` checks first.
    merge: ({ number, head }, squash, deletes) => {
      const how = squash ? ["--squash", "--subject", squash.subject, "--body-file", "-"] : ["--merge"];
      const args = ["pr", "merge", `${number}`, ...here, ...how, "--match-head-commit", head];
      const ran = gh.tries([...args, ...(deletes ? ["--delete-branch"] : [])], squash?.body);
      // A base with a merge queue takes it only without that flag, and queues it.
      if (ran.code && /merge queue/i.test(ran.err)) gh.asks(args, squash?.body);
      else if (ran.code) throw gh.failed(ran);
    },
    review: (pull, comments, verdict, sent) => {
      const placed = comments.filter(({ place }) => place);
      const general = comments.filter(({ place }) => !place);
      const event = { comment: "COMMENT", approve: "APPROVE", "request changes": "REQUEST_CHANGES" }[verdict];
      // GitHub takes no request for changes without a word: with none on a line, a general one is the review's own.
      const own = verdict === "request changes" && !placed.length ? general.shift() : undefined;
      for (const each of general) sent([each], comment(pull, each.body));
      if (!placed.length && verdict === "comment") return;
      // One call, which GitHub takes whole or not at all, and last, so a post tried again never repeats the verdict.
      const said = { commit_id: pull.head, event, ...(own && { body: own.body }), comments: placed.map(asComment) };
      const { html_url } = post<{ html_url?: string }>(`pulls/${pull.number}/reviews`, said);
      if (own) sent([own], html_url);
      else sent(placed);
    },
    comment,
    // A general comment has no thread to answer in.
    reply: (pull, thread, body) => {
      const [, id] = /#discussion_r(\d+)$/.exec(thread.url) ?? [];
      if (!id) return comment(pull, body);
      return post<{ html_url: string }>(`pulls/${pull.number}/comments/${id}/replies`, { body }).html_url;
    },
    publish: (tag, notes) => {
      // Without --verify-tag it makes the tag itself, at whatever main is then.
      const args = ["release", "create", tag, ...here, "--title", tag, "--notes-file", "-", "--verify-tag"];
      const said = gh.asks(args, notes);
      return urlIn(said) ?? said.trim();
    },
    resolve: (_, { id }) => {
      gh.asks([...graphql, "-f", `id=${id}`, "-f", `query=${RESOLVE}`]);
    },
    reopen: (_, { id }) => {
      gh.asks([...graphql, "-f", `id=${id}`, "-f", `query=${REOPEN}`]);
    },
    dismiss: (_, { id }, why) => {
      gh.asks([...graphql, "-f", `id=${id}`, "-f", `why=${why}`, "-f", `query=${DISMISS}`]);
      return true;
    },
    editNote: (pull, note, body) => {
      const { route, isReview } = routeOf(pull, note);
      send(isReview ? "PUT" : "PATCH", route, { body });
    },
    deleteNote: (pull, note) => {
      const { route, isReview } = routeOf(pull, note);
      if (isReview)
        throw new Refused(
          `GitHub never deletes a review's own words once it's sent: \`wbc comment edit\` rewords them\n${note.url}`,
        );
      send("DELETE", route);
    },
  };
}

/** Where GitHub keeps a comment, which its link's end tells: on a line, on the pull request, or a review's own words. */
function routeOf({ number }: Pull, { url }: Note): { route: string; isReview: boolean } {
  const [, kind, id] = /#(discussion_r|issuecomment-|pullrequestreview-)(\d+)$/.exec(url) ?? [];
  if (!kind) throw new Refused(`${url} isn't a link to a comment on GitHub`);
  const isReview = kind === "pullrequestreview-";
  const folder = isReview ? `pulls/${number}/reviews` : kind === "discussion_r" ? "pulls/comments" : "issues/comments";
  return { route: `${folder}/${id}`, isReview };
}

const urlIn = (text: string) => /https:\/\/\S+/.exec(text)?.[0];

function standingOf(checks?: Check[]): Standing {
  if (!checks) return "unknown";
  // One run again is there twice, and the latest counts.
  const latest = new Map<string, Check>();
  for (const check of checks) {
    const key = [check.workflowName, check.name, check.context].join("\0");
    if ((latest.get(key)?.startedAt ?? "") <= (check.startedAt ?? "")) latest.set(key, check);
  }
  const states = [...latest.values()].map((check) =>
    check.__typename === "StatusContext" || check.status === undefined
      ? check.state
      : check.status === "COMPLETED"
        ? check.conclusion
        : "PENDING",
  );
  if (!states.length) return "none";
  if (states.some((state) => FAILED.includes(state ?? ""))) return "fail";
  return states.every((state) => PASSED.includes(state ?? "")) ? "pass" : "pending";
}

/** GitHub's own decision, which it gives only where a review is required, else what the latest reviews say. */
export function reviewOf({
  reviewDecision,
  latestReviews,
}: Pick<PullJson, "reviewDecision" | "latestReviews">): Pull["review"] {
  if (reviewDecision === undefined && !latestReviews) return "unknown";
  const states = (latestReviews ?? []).map(({ state }) => state);
  const says = (state: string) => reviewDecision === state || (!reviewDecision && states.includes(state));
  if (says("CHANGES_REQUESTED")) return "changes";
  if (says("APPROVED")) return "approved";
  return reviewDecision || states.length ? "waiting" : "none";
}

/** A comment as a review's call takes it: on a line, or from one to another. */
function asComment({ place, body }: Comment) {
  if (!place) return { body };
  const side = (line: Line) => (line.kind === "removed" ? "LEFT" : "RIGHT");
  const at = (line: Line) => (line.kind === "removed" ? line.old : line.new);
  const { path, from, to } = place;
  const start = at(from) === at(to) ? {} : { start_line: at(from), start_side: side(from) };
  return { path, ...start, line: at(to), side: side(to), body };
}
