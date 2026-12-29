import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { COMMANDS } from "../../src/commands.ts";
import { githubReader } from "../../src/hosts/reader.ts";
import { localDay } from "../../src/when.ts";
import { type Hosted, hosted } from "../hosts/hosts.ts";
import { ranIn } from "../world.ts";

const GH = "https://github.com/acme";
const GL = "https://gitlab.acme.test/acme";
/** What a reply no standup has listed yet says. */
const SINCE = `(since ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })})`;

/** A world whose user works in the repo, their sources as given. */
function working(daily: string | undefined, host: "github" | "gitlab" = "github") {
  const w = hosted(host);
  if (daily !== undefined)
    writeFileSync(join(w.home, ".claude/CLAUDE.md"), `## Vault\n- Knowledge: ~/my vault\n\n## Daily\n${daily}\n`);
  ranIn(w, w.repo);
  const inbox = () => says(w, ["day", "inbox"]);
  return { ...w, inbox };
}
const says = (w: Hosted, args: string[]) => {
  const { status, stdout, stderr } = w.wbc(args);
  assert.equal(status, 0, stderr);
  return stdout.trimEnd();
};

type Json = Record<string, unknown>;
const nodes = (list: unknown[]) => ({ nodes: list });
const found = (list: unknown[], issueCount = list.length) => ({ issueCount, nodes: list });
const own = (number: number, title: string, more: Json = {}) => ({
  ...{
    url: `${GH}/shop/pull/${number}`,
    title,
    body: "",
    headRefName: `feat/${title.toLowerCase().replaceAll(" ", "-")}`,
  },
  ...{ closingIssuesReferences: nodes([]), isDraft: false, mergeable: "MERGEABLE", reviewDecision: "REVIEW_REQUIRED" },
  latestReviews: nodes([]),
  commits: nodes([{ commit: { statusCheckRollup: { state: "SUCCESS" } } }]),
  ...{ reviewThreads: nodes([]), comments: nodes([]), reviews: nodes([]) },
  ...more,
});
const by = (login: string, body: string, at: string, more: Json = {}) => ({
  ...{ author: { login, __typename: "User" }, body, url: `${GH}/shop/pull/7#${login}-${at}`, createdAt: at },
  ...more,
});
/** What GitHub says waits on the user; the rest of it, nothing. */
function github(w: Hosted, waits: Json = {}, notices: Json[] = []) {
  const none = {
    viewer: { login: "eval-user" },
    asked: found([]),
    reviewed: found([]),
    own: found([]),
    tickets: found([]),
  };
  w.answer("gh", "api graphql *review-requested:@me*", { data: { ...none, ...waits } });
  w.answer("gh", "api --method GET *notifications*", [notices]);
}

test("what waits on you on GitHub: reviews, replies, your PRs under their tickets, and your tickets", () => {
  const w = working("- GitHub");
  github(
    w,
    {
      asked: found([
        {
          url: `${GH}/web/pull/12`,
          title: "Add saved carts",
          createdAt: "2026-12-14T10:00:00Z",
          author: { login: "dana" },
        },
      ]),
      reviewed: found([
        {
          ...{
            url: `${GH}/web/pull/3`,
            title: "Sort by price",
            createdAt: "2026-12-01T10:00:00Z",
            author: { login: "sam" },
          },
          ...{ headRefOid: "new", viewerLatestReview: { commit: { oid: "old" } } },
        },
        {
          ...{
            url: `${GH}/web/pull/4`,
            title: "Same as I left it",
            createdAt: "2026-12-01T10:00:00Z",
            author: { login: "sam" },
          },
          ...{ headRefOid: "same", viewerLatestReview: { commit: { oid: "same" } } },
        },
      ]),
      own: found([
        own(20, "Waits"),
        own(7, "Speed up checkout", {
          commits: nodes([{ commit: { statusCheckRollup: { state: "FAILURE" } } }]),
          closingIssuesReferences: nodes([{ url: `${GH}/shop/issues/4` }]),
          reviewThreads: nodes([
            {
              isResolved: false,
              comments: nodes([by("dana", "Is the cached total\ncleared?", "2026-12-15T10:00:00Z")]),
            },
            { isResolved: true, comments: nodes([by("dana", "Settled", "2026-12-15T10:00:00Z")]) },
            { isResolved: false, comments: nodes([by("eval-user", "Fixed", "2026-12-15T11:00:00Z")]) },
          ]),
        }),
        own(21, "Approved one", { reviewDecision: "APPROVED" }),
        own(22, "A draft", { isDraft: true }),
      ]),
      tickets: found([
        { number: 4, url: `${GH}/shop/issues/4`, title: "Faster checkout", labels: nodes([{ name: "perf" }]) },
        { number: 5, url: `${GH}/shop/issues/5`, title: "Gift cards", labels: nodes([]) },
      ]),
    },
    [
      notice("mention", "Refunds", "issues/9", "2026-12-16T10:00:00Z"),
      // Each is told already: a review asked for, one of their PRs, and one of their tickets assigned.
      notice("review_requested", "Add saved carts", "pulls/12", "2026-12-16T10:00:00Z", "web"),
      notice("author", "Speed up checkout", "pulls/7", "2026-12-16T10:00:00Z"),
      notice("assign", "Gift cards", "issues/5", "2026-12-16T10:00:00Z"),
      notice("subscribed", "Noise", "issues/8", "2026-12-16T10:00:00Z"),
      notice("ci_activity", "CI ran", "issues/8", "2026-12-16T10:00:00Z"),
    ],
  );
  assert.equal(
    w.inbox(),
    `# For others

## Reviews, oldest first

- [Sort by price](${GH}/web/pull/3): sam's, opened 2026-12-01, pushed to since your review. \`/wbc:review ${GH}/web/pull/3\`
- [Add saved carts](${GH}/web/pull/12): dana's, opened 2026-12-14, your review asked for. \`/wbc:review ${GH}/web/pull/12\`

## Replies owed

- [Refunds](${GH}/shop/issues/9): mention ${SINCE}

# Mine

## Your PRs, closest to merging first

- [#4 Faster checkout](${GH}/shop/issues/4): open, perf. \`/wbc:build ${GH}/shop/pull/7\`
  - [Speed up checkout](${GH}/shop/pull/7): checks fail, waiting on review
  - reply owed: [dana's comment](${GH}/shop/pull/7#dana-2026-12-15T10:00:00Z): Is the cached total cleared? ${SINCE}
- [Approved one](${GH}/shop/pull/21): checks pass, approved. \`/wbc:build ${GH}/shop/pull/21\`
- [A draft](${GH}/shop/pull/22): a draft, checks pass, waiting on review. \`/wbc:build ${GH}/shop/pull/22\`

## Your tickets, by priority

- [#5 Gift cards](${GH}/shop/issues/5): open. \`/wbc:plan ${GH}/shop/issues/5\`

# Blockers: your PRs waiting on someone's review

- [Waits](${GH}/shop/pull/20): checks pass, waiting on review`,
  );
  assert.deepEqual(w.writes(), []);
});

const notice = (reason: string, title: string, path: string, at: string, repo = "shop") => ({
  ...{ reason, updated_at: at, repository: { html_url: `${GH}/${repo}` } },
  subject: { title, url: `https://api.github.com/repos/acme/${repo}/${path}` },
});

test("with nothing waiting it says so, and names what's only yours to read", () => {
  const w = working("- GitHub\n- Slack: the `slack` command; review requests in #shop-dev");
  github(w);
  assert.equal(
    w.inbox(),
    "nothing is waiting on you there\n\n# Read these yourself\n\n- Slack: the `slack` command; review requests in #shop-dev",
  );
});

test("a comment on your PR as a whole is owed an answer until you've said something after it, a bot's never", () => {
  const w = working("- GitHub");
  const bot = by("coverage", "80%", "2026-12-17T10:00:00Z", { author: { login: "coverage", __typename: "Bot" } });
  const comments = [
    by("dana", "First?", "2026-12-14T10:00:00Z"),
    by("eval-user", "Answered", "2026-12-15T10:00:00Z"),
    by("sam", "One", "2026-12-16T09:00:00Z"),
    by("sam", "Two", "2026-12-16T10:00:00Z"),
    bot,
  ];
  github(w, { own: found([own(7, "Speed up checkout", { comments: nodes(comments) })]) });
  const said = w.inbox();
  assert.match(said, /\[sam's comment\]\(\S+\): Two \(since /);
  assert.doesNotMatch(said, /First|One|80%/);
  // Someone waits on an answer, so it isn't only waiting on them.
  assert.match(said, /## Your PRs[\s\S]*Speed up checkout/);
});

test("GitLab: reviews never answered or pushed to since, to-dos, your merge requests and your tickets", () => {
  const w = working("- GitLab: gitlab.acme.test");
  const mr = (iid: number, title: string, author = "dana") => ({
    ...{ iid, title, web_url: `${GL}/shop/-/merge_requests/${iid}`, source_branch: "feat/4-x", target_branch: "main" },
    ...{ author: { username: author }, created_at: `2026-12-${10 + iid}T10:00:00.000Z`, state: "opened", sha: "abc" },
    ...{ draft: false, has_conflicts: false, detailed_merge_status: "mergeable", reviewers: [{}], description: "" },
    head_pipeline: { id: 1, status: "failed", web_url: "" },
  });
  const note = (author: string, body: string, at: string, system = false) => ({
    author: { username: author },
    body,
    system,
    created_at: at,
  });
  const get = (route: string, says: unknown) =>
    w.answer("glab", `api --method GET ${route} --hostname gitlab.acme.test*`, says);
  get("user", { username: "eval-user" });
  w.answer("glab", "api user --hostname gitlab.acme.test", { username: "eval-user" });
  get("todos[?]*", [
    {
      action_name: "review_requested",
      target_type: "MergeRequest",
      target_url: `${GL}/shop/-/merge_requests/1`,
      target: {},
      created_at: "2026-12-11T10:00:00.000Z",
    },
    {
      action_name: "directly_addressed",
      target_type: "Issue",
      target_url: `${GL}/shop/-/issues/9`,
      target: { title: "Refunds" },
      created_at: "2026-12-16T10:00:00.000Z",
    },
    {
      action_name: "build_failed",
      target_type: "MergeRequest",
      target_url: `${GL}/shop/-/merge_requests/7`,
      target: { title: "x" },
      created_at: "2026-12-16T10:00:00.000Z",
    },
    {
      action_name: "assigned",
      target_type: "MergeRequest",
      target_url: `${GL}/shop/-/merge_requests/6`,
      target: { title: "Bump express", source_branch: "renovate/express" },
      created_at: "2026-12-16T10:00:00.000Z",
    },
  ]);
  get("merge_requests[?]scope=all&reviewer_username=eval-user*", [
    mr(1, "Never answered"),
    mr(2, "Pushed since"),
    mr(3, "Waits on them"),
    { ...mr(5, "Bump lodash"), source_branch: "renovate/lodash" },
  ]);
  get("projects/acme%2Fshop/merge_requests/1/notes[?]*", [note("sam", "Hm", "2026-12-12T10:00:00.000Z")]);
  get("projects/acme%2Fshop/merge_requests/2/notes[?]*", [
    note("dana", "added 2 commits\n\n<ul></ul>", "2026-12-15T10:00:00.000Z", true),
    note("eval-user", "approved this merge request", "2026-12-14T10:00:00.000Z", true),
  ]);
  get("projects/acme%2Fshop/merge_requests/3/notes[?]*", [
    note("eval-user", "Rename it?", "2026-12-15T10:00:00.000Z"),
    note("dana", "added 1 commit", "2026-12-14T10:00:00.000Z", true),
  ]);
  get("merge_requests[?]scope=created_by_me*", [mr(7, "Speed up checkout", "eval-user")]);
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7 *", mr(7, "Speed up checkout", "eval-user"));
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7/approvals *", { approved_by: [], approvals_left: 1 });
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7/reviewers *", []);
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7/discussions[?]*", [
    {
      id: "d",
      notes: [
        {
          id: 5,
          type: "DiffNote",
          body: "Why?",
          author: { username: "dana" },
          created_at: "2026-12-16T10:00:00.000Z",
          resolvable: true,
          resolved: false,
        },
      ],
    },
  ]);
  get("issues[?]scope=assigned_to_me*", [
    { iid: 4, web_url: `${GL}/shop/-/work_items/4`, title: "Faster checkout", labels: [] },
  ]);
  assert.equal(
    w.inbox(),
    `# For others

## Reviews, oldest first

- [Never answered](${GL}/shop/-/merge_requests/1): dana's, opened 2026-12-11, your review asked for. \`/wbc:review ${GL}/shop/-/merge_requests/1\`
- [Pushed since](${GL}/shop/-/merge_requests/2): dana's, opened 2026-12-12, pushed to since your review. \`/wbc:review ${GL}/shop/-/merge_requests/2\`

## Replies owed

- [Refunds](${GL}/shop/-/issues/9): directly addressed ${SINCE}

# Mine

## Your PRs, closest to merging first

- [#4 Faster checkout](${GL}/shop/-/work_items/4): open. \`/wbc:build ${GL}/shop/-/merge_requests/7\`
  - [Speed up checkout](${GL}/shop/-/merge_requests/7): checks fail, waiting on review
  - reply owed: [dana's comment](${GL}/shop/-/merge_requests/7#note_5): Why? ${SINCE}`,
  );
  assert.deepEqual(w.writes(), []);
});

test("a mention on your own merge request or ticket shows there alone, a comment's address and all", () => {
  const w = working("- GitLab: gitlab.acme.test");
  github(w);
  const get = (route: string, says: unknown) =>
    w.answer("glab", `api --method GET ${route} --hostname gitlab.acme.test*`, says);
  const mr = { iid: 7, title: "Speed up checkout", web_url: `${GL}/shop/-/merge_requests/7`, source_branch: "feat/x" };
  const todo = (target_url: string) => ({
    ...{ action_name: "mentioned", target_type: "MergeRequest", target_url, target: { title: "x" } },
    created_at: "2026-12-16T10:00:00.000Z",
  });
  get("user", { username: "eval-user" });
  w.answer("glab", "api user --hostname gitlab.acme.test", { username: "eval-user" });
  get("todos[?]*", [todo(`${mr.web_url}#note_5`), todo(`${GL}/shop/-/issues/4#note_77`)]);
  get("merge_requests[?]scope=all*", []);
  get("merge_requests[?]scope=created_by_me*", [mr]);
  const whole = { ...mr, author: { username: "eval-user" }, state: "opened", sha: "abc", target_branch: "main" };
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7 *", {
    ...whole,
    draft: true,
    reviewers: [],
    description: "",
  });
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7/approvals *", { approved_by: [], approvals_left: 1 });
  w.answer("glab", "api projects/acme%2Fshop/merge_requests/7/discussions[?]*", []);
  get("issues[?]scope=assigned_to_me*", [
    { iid: 4, web_url: `${GL}/shop/-/work_items/4`, title: "Faster", labels: [] },
  ]);
  const said = w.inbox();
  assert.doesNotMatch(said, /# For others/);
  assert.match(said, /\[#4 Faster\][^\n]*\n {2}- reply owed: \[there\]\(\S+\/issues\/4#note_77\), mentioned \(since /);
});

test("a repo named for what a reader never sends is read like any other", () => {
  const w = working("- GitHub");
  w.answer("gh", "api --method GET * user", [[{ login: "eval-user" }]]);
  const opened = { action: "opened", number: 7, pull_request: { number: 7 } };
  w.answer("gh", "api --method GET * users/eval-user/events*", [
    [event("PullRequestEvent", "2026-12-15T12:00:00Z", opened, "acme/mutation-testing")],
  ]);
  const pull = { url: `${GH}/mutation-testing/pull/7`, title: "Kill more mutants", body: "", headRefName: "feat/x" };
  w.answer("gh", "api graphql *issueOrPullRequest*", {
    data: { d0: { issueOrPullRequest: { ...pull, closingIssuesReferences: nodes([]), state: "OPEN" } } },
  });
  assert.match(says(w, ["day", "activity", "2026-12-15"]), /\[Kill more mutants\]\(\S+\): opened$/);
  assert.match(w.log(), /name:"mutation-testing"/);
  assert.deepEqual(w.writes(), []);
  assert.throws(() => githubReader("github.com", w.repo).query("mutation{x}"), /changes nothing/);
});

test("the days it gives are yours, not the host's", () => {
  const w = working("- GitHub");
  const night = "2026-12-15T03:00:00Z";
  const asked = { url: `${GH}/web/pull/12`, title: "Saved carts", createdAt: night, author: { login: "dana" } };
  const said = own(7, "Speed up checkout", { isDraft: true, comments: nodes([by("dana", "Why?", night)]) });
  github(w, { asked: found([asked]), own: found([said]) }, [notice("assign", "Refunds", "issues/9", night)]);
  const there = inZone(w, "America/New_York", "day inbox");
  for (const words of [/opened 2026-12-14/, /assign, 2026-12-14/]) assert.match(there, words);
  assert.match(inZone(w, "Asia/Tokyo", "day inbox"), /opened 2026-12-15/);
});

test("a reply owed says since when, and once it's aged out is named a last time, then left out", () => {
  const w = working("- GitHub");
  const [asked, named, gone] = ["Asked", "Named", "Gone"].map((body, i) =>
    by("dana", body, `2026-11-0${i + 2}T10:00:00Z`),
  );
  const thread = (note: unknown) => ({ isResolved: false, comments: nodes([note]) });
  const mine = own(7, "Speed up checkout", { reviewThreads: nodes([asked, named, gone].map(thread)) });
  github(w, { own: found([mine]) }, [
    notice("mention", "Old mention", "issues/9", "2026-11-02T10:00:00Z"),
    // An assignment is no conversation: it stays until it's dealt with.
    notice("assign", "Old assignment", "issues/8", "2026-11-02T10:00:00Z"),
  ]);
  const standup = (back: number, ...urls: (string | undefined)[]) => {
    const day = localDay(-back);
    const lines = urls.map((url) => `- [x](${url}): why (since then)\n`).join("");
    w.write(`daily/${day}.md`, `---\ntype: day\n---\n\n## Standup\n\n${lines}`, w.vault);
  };
  standup(40, named?.url, gone?.url, `${GH}/shop/issues/9`, `${GH}/shop/issues/8`);
  standup(3, asked?.url);
  standup(1, asked?.url, named?.url);
  const said = w.inbox();
  const listed = new Date(`${localDay(-3)}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  assert.match(said, new RegExp(`dana's comment\\]\\(\\S+\\): Asked \\(since ${listed}\\)`));
  assert.match(said, /\[Old assignment\]\(\S+\): assign, 2026-11-02$/m);
  assert.doesNotMatch(said, /: Named|: Gone|Old mention/);
  assert.equal(
    said.split("# Aged out: name each once in your reply, and list it nowhere\n\n")[1],
    `- [dana's comment](${named?.url}), on [Speed up checkout](${GH}/shop/pull/7)`,
  );
});

test("a reply asked for again after a standup that no longer listed it is a new wait, that day and after", () => {
  const w = working("- GitHub");
  const at = (back: number) => new Date(`${localDay(-back)}T12:00:00`).toISOString();
  const short = (back: number) =>
    new Date(`${localDay(-back)}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const standup = (back: number, ...issues: number[]) => {
    const lines = issues.map((issue) => `- [x](${GH}/shop/issues/${issue}): mention (since then)\n`).join("");
    w.write(`daily/${localDay(-back)}.md`, `---\ntype: day\n---\n\n## Standup\n\n- One\n${lines}`, w.vault);
  };
  github(w, {}, [
    notice("mention", "Today's", "issues/1", at(0)),
    notice("mention", "Listed since", "issues/2", at(4)),
    notice("mention", "The same morning's", "issues/3", at(5)),
    // Someone wrote there again, and it was listed all along.
    notice("mention", "Never answered", "issues/4", at(0)),
    notice("mention", "Not since", "issues/5", at(80)),
  ]);
  standup(90, 1, 2, 3, 5);
  standup(6, 4);
  standup(5, 4);
  standup(3, 2, 4);
  standup(1, 2, 4);
  const said = w.inbox();
  const since = (title: string) => new RegExp(`\\[${title}\\]\\(\\S+\\): mention \\(since ([^)]+)\\)`).exec(said)?.[1];
  assert.deepEqual(["Today's", "Listed since", "The same morning's", "Never answered", "Not since"].map(since), [
    ...[short(0), short(3), short(0), short(6)],
    undefined,
  ]);
});

test("a reply owed on a ticket is yours to give, even while its PR waits on a review", () => {
  const w = working("- GitHub");
  const ticket = { number: 4, url: `${GH}/shop/issues/4`, title: "Faster checkout", labels: nodes([]) };
  const pull = own(7, "Speed up checkout", { closingIssuesReferences: nodes([{ url: ticket.url }]) });
  const waits = { own: found([pull]), tickets: found([ticket]) };
  github(w, waits);
  assert.match(w.inbox(), /^# Blockers/);
  github(w, waits, [notice("mention", "Faster checkout", "issues/4", new Date().toISOString())]);
  const said = w.inbox();
  assert.match(said, /^# Mine\n\n## Your PRs, closest to merging first\n\n- \[#4 Faster checkout\]/);
  assert.match(said, /reply owed: \[there\]/);
  assert.doesNotMatch(said, /# Blockers/);
});

test("sources are read however their lines are written", () => {
  for (const daily of [
    "GitHub\n\nSlack's #shop-dev",
    "* GitHub\n+ Slack's #shop-dev",
    "1. GitHub\n2. Slack's #shop-dev",
  ]) {
    const w = working(daily);
    github(w, { own: found([own(7, "Speed up checkout", { isDraft: true })]) });
    const said = w.inbox();
    assert.match(said, /\[Speed up checkout\]/, daily);
    assert.match(said, /# Read these yourself\n\n- Slack's #shop-dev$/, daily);
  }
});

test("Jira's tickets come by priority, and one heads the PR that names its key, a word only shaped like a key passed over", () => {
  const w = working("- GitHub\n- Jira");
  github(w, { own: found([own(7, "Speed up UTF-8 checkout", { body: "For SHOP-4.", isDraft: true })]) });
  w.answer("acli", "jira auth status*", "Site: acme.atlassian.net\n");
  const issue = (key: string, summary: string, priority: string) => ({
    key,
    fields: { summary, status: { name: "To Do" }, priority: { name: priority }, labels: [] },
  });
  w.answer("acli", "jira workitem search *", [
    issue("SHOP-5", "Gift cards", "High"),
    issue("SHOP-4", "Faster checkout", "Low"),
  ]);
  const said = w.inbox();
  assert.match(
    said,
    /- \[SHOP-4 Faster checkout\]\(https:\/\/acme\.atlassian\.net\/browse\/SHOP-4\): To Do, Low\. `\/wbc:build \S+\/pull\/7`\n {2}- \[Speed up UTF-8/,
  );
  assert.match(
    said,
    /## Your tickets, by priority\n\n- \[SHOP-5 Gift cards\]\(\S+\): To Do, High\. `\/wbc:plan SHOP-5`$/,
  );
  assert.match(w.log(), /--jql assignee = currentUser\(\) AND statusCategory != Done ORDER BY priority DESC/);
});

test("a source that can't be read is named with why, once, and the rest still shows", () => {
  const w = working("- GitHub\n- GitLab: gitlab.acme.test\n- Jira");
  github(w, {
    asked: found([
      { url: `${GH}/web/pull/12`, title: "Add saved carts", createdAt: "2026-12-14T10:00:00Z", author: null },
    ]),
  });
  w.answer("gh", "api --method GET *notifications*", "gh: Resource not accessible by token (HTTP 403)\n", 1);
  w.answer("glab", "auth status *", "x No token found\n", 1);
  w.answer("acli", "jira workitem search *", "✗ Error: rate limited\n", 1);
  w.answer("acli", "jira auth status*", "Site: acme.atlassian.net\n");
  const said = w.inbox();
  assert.match(said, /## Reviews, oldest first\n\n- \[Add saved carts\]/);
  const [, unread = ""] = said.split("# Not checked\n\n");
  assert.equal(
    unread,
    `- GitHub, replies owed: gh gh: Resource not accessible by token (HTTP 403)
- GitLab gitlab.acme.test: glab isn't logged in to gitlab.acme.test: \`glab auth login --hostname gitlab.acme.test --web\`
- Jira: acli ✗ Error: rate limited`,
  );
});

test("a list the host cut short says there may be more", () => {
  const w = working("- GitHub");
  github(w, {
    tickets: found([{ number: 5, url: `${GH}/shop/issues/5`, title: "Gift cards", labels: nodes([]) }], 140),
  });
  assert.match(w.inbox(), /# There may be more than shows here\n\n- GitHub, your tickets$/);
});

test("a PR Dependabot or Renovate opened isn't a review to give, and only what a person asks on it is told", () => {
  const w = working("- GitHub");
  const bump = (number: number, branch: string) => ({
    ...{ url: `${GH}/shop/pull/${number}`, title: `Bump ${number}`, headRefName: branch },
    ...{ createdAt: "2026-12-14T10:00:00Z", author: { login: "dependabot" } },
  });
  github(
    w,
    {
      asked: found([bump(9, "dependabot/pip/requests"), bump(10, "feat/bump")]),
      reviewed: found([
        { ...bump(11, "renovate/lodash"), headRefOid: "new", viewerLatestReview: { commit: { oid: "old" } } },
      ]),
    },
    [
      notice("assign", "Bump 9", "pulls/9", "2026-12-16T10:00:00Z"),
      notice("mention", "Bump 11", "pulls/11", "2026-12-16T10:00:00Z"),
      notice("assign", "Bump 12", "pulls/12", "2026-12-16T10:00:00Z"),
      notice("assign", "Refunds", "pulls/13", "2026-12-16T10:00:00Z", "web"),
    ],
  );
  const branch = (headRefName: string) => ({ pullRequest: { headRefName } });
  w.answer("gh", "api graphql *pullRequest(number:12)*", {
    data: { p0: branch("dependabot/pip/requests"), p1: branch("dependabot/pip/flask"), p2: branch("feat/refunds") },
  });
  const said = w.inbox();
  assert.match(
    said,
    /## Reviews, oldest first\n\n- \[Bump 10\]\(\S+\): .*\n\n## Replies owed\n\n- \[Bump 11\]\(\S+\): mention .*\n- \[Refunds\]\(\S+\/web\/pull\/13\): assign, /,
  );
  assert.doesNotMatch(said, /Bump 9|Bump 12|Not checked/);
  assert.equal(w.log().match(/query\{p0:repository/g)?.length, 1);
  for (const search of ["review-requested:@me", "reviewed-by:@me"])
    assert.match(w.log(), new RegExp(`${search}[^"]*"[^"]*headRefName`));
});

test("with no Daily section it looks where you're logged in, and says how to choose", () => {
  const w = working(undefined);
  github(w);
  w.answer("glab", "auth status --all*", "gitlab.acme.test\n  x No token found\n", 1);
  w.answer("acli", "jira auth status*", "✗ Error: unauthorized\n", 1);
  assert.match(
    w.inbox(),
    /^nothing is waiting on you there\n\nno `## Daily` section says where to look, so this is where you're logged in: GitHub\. \/wbc:setup adds one$/,
  );
  assert.doesNotMatch(w.log(), /jira workitem|merge_requests/);
});

const event = (type: string, at: string, payload: Json, repo = "acme/shop") => ({
  type,
  created_at: at,
  repo: { name: repo },
  payload,
});
/** The real command, in a time zone. */
const inZone = (w: Hosted, zone: string, args: string) => {
  const { status, stdout, stderr } = w.sh(`TZ=${zone} '${w.bin}' ${args}`);
  assert.equal(status, 0, stderr);
  return stdout.trimEnd();
};

test("what you did on a day is that day where you are, on GitHub and GitLab alike, by pull request and ticket", () => {
  const w = working("- GitHub\n- GitLab: gitlab.acme.test");
  // Three in the morning in UTC: still the 14th in New York, the 15th in Tokyo.
  const night = "2026-12-15T03:00:00Z";
  w.answer("gh", "api --method GET * user", [[{ login: "eval-user" }]]);
  w.answer("gh", "api --method GET * users/eval-user/events*", [
    [
      event("PullRequestEvent", night, { action: "closed", number: 7, pull_request: { number: 7 } }),
      event("PullRequestEvent", night, { action: "assigned", number: 7, pull_request: { number: 7 } }),
      event("PullRequestEvent", night, { action: "opened", number: 7, pull_request: { number: 7 } }),
      event("PullRequestReviewEvent", night, { action: "created", pull_request: { number: 12 } }, "acme/web"),
      event("IssueCommentEvent", night, { action: "created", issue: { number: 12 } }, "acme/web"),
      event("PushEvent", night, { ref: "refs/heads/main" }),
      event("WatchEvent", night, { action: "started" }),
      event("PushEvent", "2026-12-14T23:00:00Z", { ref: "refs/heads/evening" }),
    ],
  ]);
  const named = (number: number, title: string, repo: string, more: Json) => ({
    issueOrPullRequest: {
      url: `${GH}/${repo}/pull/${number}`,
      title,
      body: "",
      headRefName: "feat/4-x",
      closingIssuesReferences: nodes([]),
      ...more,
    },
  });
  w.answer("gh", "api graphql *issueOrPullRequest*", {
    data: {
      d1: named(12, "Saved carts", "web", { state: "OPEN" }),
      d2: named(7, "Speed up checkout", "shop", { state: "MERGED", viewerDidAuthor: true }),
    },
  });
  w.answer("gh", "issue view 4 *", {
    number: 4,
    title: "Faster checkout",
    url: `${GH}/shop/issues/4`,
    state: "CLOSED",
    assignees: [{ login: "eval-user" }],
  });
  const get = (route: string, says: unknown) => w.answer("glab", `api --method GET ${route} --hostname *`, says);
  get("events[?]*", [
    {
      project_id: 3,
      action_name: "commented on",
      target_type: "Note",
      target_iid: 88,
      target_title: "Refunds",
      note: { noteable_type: "Issue", noteable_iid: 9 },
      created_at: "2026-12-15T03:00:00.000Z",
    },
    {
      project_id: 3,
      action_name: "pushed to",
      target_type: null,
      push_data: { ref: "evening", ref_type: "branch" },
      created_at: "2026-12-14T23:00:00.000Z",
    },
  ]);
  get("projects/3", { web_url: `${GL}/shop`, path_with_namespace: "acme/shop" });
  assert.equal(
    inZone(w, "Asia/Tokyo", "day activity 2026-12-15"),
    `# What you did on 2026-12-15

## GitHub

- [acme/shop](${GH}/shop): pushed to evening, pushed to main
- [Saved carts](${GH}/web/pull/12): commented, reviewed
- [#4 Faster checkout](${GH}/shop/issues/4)
  - [Speed up checkout](${GH}/shop/pull/7): opened, merged

## GitLab gitlab.acme.test

- [acme/shop](${GL}/shop): pushed to evening
- [Refunds](${GL}/shop/-/issues/9): commented`,
  );
  // In New York all of it was the day before.
  assert.equal(
    inZone(w, "America/New_York", "day activity 2026-12-15"),
    "# What you did on 2026-12-15\n\nnothing there",
  );
  assert.match(
    inZone(w, "America/New_York", "day activity 2026-12-14"),
    /pushed to evening, pushed to main[\s\S]*opened, merged[\s\S]*commented/,
  );
  assert.match(w.log(), /events\?after=2026-12-13&before=2026-12-17/);
  assert.deepEqual(w.writes(), []);
});

test("on GitLab a tag is one, and a branch taken away is no push", () => {
  const w = working("- GitLab: gitlab.acme.test");
  const pushed = (action_name: string, ref: string, ref_type: string, action: string) => ({
    ...{ project_id: 3, action_name, target_type: null, created_at: "2026-12-15T12:00:00.000Z" },
    push_data: { ref, ref_type, action },
  });
  w.answer("glab", "api --method GET events[?]* --hostname *", [
    pushed("deleted", "feat/x", "branch", "removed"),
    pushed("pushed new", "v1.2.0", "tag", "created"),
    pushed("pushed new", "feat/y", "branch", "created"),
  ]);
  w.answer("glab", "api --method GET projects/3 --hostname *", {
    web_url: `${GL}/shop`,
    path_with_namespace: "acme/shop",
  });
  assert.match(
    says(w, ["day", "activity", "2026-12-15"]),
    /- \[acme\/shop\]\(\S+\): pushed to feat\/y, tagged v1\.2\.0$/,
  );
});

test("a project that's gone since doesn't hide the rest of the day", () => {
  const w = working("- GitLab: gitlab.acme.test");
  const at = "2026-12-15T12:00:00.000Z";
  const get = (route: string, says: unknown, code = 0) =>
    w.answer("glab", `api --method GET ${route} --hostname *`, says, code);
  get("events[?]*", [
    {
      project_id: 3,
      action_name: "opened",
      target_type: "Issue",
      target_iid: 9,
      target_title: "Refunds",
      created_at: at,
    },
    {
      project_id: 4,
      action_name: "pushed to",
      target_type: null,
      push_data: { ref: "main", ref_type: "branch" },
      created_at: at,
    },
  ]);
  get("projects/3", { web_url: `${GL}/shop`, path_with_namespace: "acme/shop" });
  get("projects/4", "glab: 404 Project Not Found (HTTP 404)\n", 1);
  w.answer("glab", "auth status *", "Logged in\n");
  const said = says(w, ["day", "activity", "2026-12-15"]);
  assert.match(said, /- \[project 4\]\(https:\/\/gitlab\.acme\.test\/projects\/4\): pushed to main/);
  assert.match(said, /- \[Refunds\]\(\S+\/shop\/-\/issues\/9\): opened/);
});

test("Jira is asked by the day and by minutes ago, which no time zone moves, and by who touched it", () => {
  const w = working("- Jira");
  w.answer("acli", "jira auth status*", "Site: acme.atlassian.net\n");
  w.answer("acli", "jira workitem search *updatedBy*", [
    { key: "SHOP-42", fields: { summary: "Empty carts", status: { name: "Done" } } },
  ]);
  w.answer("acli", "jira workitem search --jql assignee = currentUser() ORDER*", [
    { key: "SHOP-1", fields: { assignee: { accountId: "5b:10" } } },
  ]);
  assert.equal(
    says(w, ["day", "activity", "2026-12-15"]),
    "# What you did on 2026-12-15\n\n## Jira\n\n- [SHOP-42 Empty carts](https://acme.atlassian.net/browse/SHOP-42): updated, now Done",
  );
  assert.match(w.log(), /updatedBy\("5b:10", "2026-12-15", "2026-12-15"\) AND updated >= "-\d+m"/);
  // With no id to go by, the tickets that are theirs.
  w.answer("acli", "jira workitem search --jql * = currentUser() ORDER*", []);
  says(w, ["day", "activity", "2026-12-15"]);
  assert.match(w.log(), /status CHANGED BY currentUser\(\)\) AND updated >= "-\d+m" AND updated < "-\d+m"/);
  assert.equal(w.wbc(["day", "activity", "yesterday"]).status, 2);
});

test("nothing daily runs can change anything on a host: no command that sends, and feeds that can't", () => {
  const skill = join(import.meta.dirname, "../../../skills/daily");
  const text = readdirSync(skill)
    .map((file) => readFileSync(join(skill, file), "utf8"))
    .join("\n");
  const run = Object.entries(COMMANDS).filter(([name]) => new RegExp(`wbc"?\\s+${name}\\b`).test(text));
  assert.ok(run.some(([name]) => name === "day inbox"));
  assert.deepEqual(
    run.filter(([, { sends }]) => sends).map(([name]) => name),
    [],
  );
  const source = (file: string) => readFileSync(join(import.meta.dirname, "../../src", file), "utf8");
  for (const file of ["github-feed", "gitlab-feed", "jira-feed"].map((name) => `hosts/${name}.ts`))
    assert.doesNotMatch(source(file), /from "\.\/tool\.ts"|CodeHost|CodeWrites|TrackerWrites|\bacli\b/);
  // The door they read through names GET, or asks a question with no mutation in it.
  assert.doesNotMatch(source("hosts/reader.ts"), /POST|PUT|PATCH|DELETE|"--input"/);
});
