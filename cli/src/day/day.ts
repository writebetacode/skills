import { githubFeed } from "../hosts/github-feed.ts";
import { gitlabFeed } from "../hosts/gitlab-feed.ts";
import { jiraFeed } from "../hosts/jira-feed.ts";
import { repoOf, ticketAt, trackerFor } from "../hosts/pick.ts";
import { loggedIn } from "../hosts/tool.ts";
import type { Assigned, Feed, Listed, Note, Owed, Own, Repo, Review, TrackerReads, Update } from "../hosts/types.ts";
import { originOf } from "../repo/repo.ts";
import { triedTo } from "../shell.ts";
import { localDay } from "../vault/check.ts";
import { globalSection } from "../vault/root.ts";
import { sinceSaid, waitsOn } from "./owed.ts";
import { activeRepos } from "./repos.ts";
import { leftOutSaid } from "./session-log.ts";

const FEEDS = { github: githubFeed, gitlab: gitlabFeed };

type Sources = { feeds: Feed[]; others: string[]; note?: string };

/** Where to look: the lines of `## Daily` in the user's global instructions, else wherever they're logged in. */
function sourcesOf(cwd: string): Sources {
  const { lines } = globalSection("Daily");
  if (!lines) {
    const { github, gitlab, jira } = loggedIn(cwd);
    const feeds = [
      ...github.map((site) => githubFeed(site, cwd)),
      ...gitlab.map((site) => gitlabFeed(site, cwd)),
      ...(jira ? [jiraFeed(cwd)] : []),
    ];
    const where = feeds.map(({ name }) => name).join(", ") || "nowhere";
    const note = `no \`## Daily\` section says where to look, so this is where you're logged in: ${where}. /wbc:setup adds one`;
    return { feeds, others: [], note };
  }
  const feeds: Feed[] = [];
  const others: string[] = [];
  for (const line of lines) {
    const [, source] = /^\s*(?:(?:[-*+]|\d+[.)]) +)?(\S.*?)\s*$/.exec(line) ?? [];
    if (!source) continue;
    const [, name = ""] = /^(GitHub|GitLab|Jira)\b/i.exec(source) ?? [];
    const sites = source.match(/[\w-]+(?:\.[\w-]+)+/g);
    if (/^github/i.test(name)) feeds.push(...(sites ?? ["github.com"]).map((site) => githubFeed(site, cwd)));
    else if (/^gitlab/i.test(name)) feeds.push(...(sites ?? ["gitlab.com"]).map((site) => gitlabFeed(site, cwd)));
    else if (name) feeds.push(jiraFeed(cwd));
    else others.push(source);
  }
  return { feeds, others };
}

/** What was asked of each source, with what couldn't be read and what was cut short kept to be said. */
function asking() {
  const failed: { from: string; what: string; why: string }[] = [];
  const cut: string[] = [];
  const part = <T>(from: string, what: string, ask: (() => Listed<T>) | undefined): T[] => {
    let got: Listed<T> = { items: [], more: false };
    const refused = ask && triedTo(() => (got = ask()));
    if (refused) failed.push({ from, what, why: refused.message });
    if (got.more) cut.push(`${from}, ${what}`);
    return got.items;
  };
  /** A source that failed one way in everything asked of it is said once, by its name alone. */
  const unread = (from: string, asked: number): string[] => {
    const own = failed.filter((each) => each.from === from);
    return [...new Set(own.map(({ why }) => why))].map((why) => {
      const what = own.filter((each) => each.why === why).map((each) => each.what);
      const which = what.length === asked && asked > 0 ? "" : `, ${what.join(", ")}`;
      return `- ${from}${which}: ${why.replaceAll(/\s*\n\s*/g, " ")}`;
    });
  };
  return { part, unread, failed, cut };
}

/** One thing's address however its host writes it: GitLab gives an issue two, and adds a comment's place to either. */
const sameUrl = (url: string) => url.replace(/#.*$/, "").replace("/-/work_items/", "/-/issues/").toLowerCase();
/** The user's own day a moment falls on, since hosts give theirs in UTC. */
const day = (at: string) => {
  const moment = new Date(at);
  return Number.isNaN(moment.getTime()) ? at.slice(0, 10) : localDay(0, moment);
};
const link = (title: string, url: string) => `[${title.replaceAll(/([[\]])/g, "\\$1")}](${url})`;
/** How a ticket is named beside its title: Jira's key says which it is by itself. */
const called = ({ key, title }: { key: string; title: string }) => `${key} ${title}`;

/** The user's pull requests on one ticket, or one on none, with what's owed on them. */
type Work = { ticket?: Assigned; pulls: Own[]; owed: Owed[] };

const OWED = 4;
/** How near merging a pull request is, by what stands in its way that's the user's to do; none when it isn't theirs. */
function rank({ checks, review, conflicts, owed, draft }: Own): number | undefined {
  if (draft) return 6;
  if (checks === "fail") return 0;
  if (review === "changes") return 1;
  if (conflicts === "yes") return 2;
  if (review === "approved") return 3;
  if (owed.length) return OWED;
  // No one was asked, so no one is being waited for.
  return review === "none" ? 5 : undefined;
}

const REVIEW = {
  approved: "approved",
  changes: "changes requested",
  waiting: "waiting on review",
  none: "no review yet",
};
const standing = ({ draft, checks, review, conflicts }: Own) =>
  [
    ...(draft ? ["a draft"] : []),
    ...{ pass: ["checks pass"], fail: ["checks fail"], pending: ["checks running"], none: [], unknown: [] }[checks],
    ...(conflicts === "yes" ? ["conflicts"] : []),
    ...(review === "unknown" ? [] : [REVIEW[review]]),
  ].join(", ");

const EXCERPT = 200;
/** Whether someone waits for an answer: an assignment, or an approval asked for, is no conversation, and never ages. */
const isTalk = ({ why }: Owed) => /mention|addressed|comment|author|manual/.test(why);
const owedOn = ({ author, url, body }: Note, since: string) => {
  const said = body
    .replaceAll(/<!--[\s\S]*?-->/g, "")
    .replaceAll(/\s+/g, " ")
    .trim();
  return `  - reply owed: ${link(`${author}'s comment`, url)}: ${said.length > EXCERPT ? `${said.slice(0, EXCERPT)}…` : said} ${since}`;
};

type Asked = { url: string; at: string };
function workSaid({ ticket, pulls, owed }: Work, sinceOf: (asked: Asked) => string, withCommand: boolean): string[] {
  const [first] = [...pulls].sort((a, b) => (rank(a) ?? 9) - (rank(b) ?? 9));
  const command = withCommand && first ? `. \`/wbc:build ${first.url}\`` : "";
  const notes = pulls.flatMap((pull) => pull.owed.map((note) => owedOn(note, sinceOf(note))));
  if (!ticket)
    return pulls.flatMap((pull) => [`- ${link(pull.title, pull.url)}: ${standing(pull)}${command}`, ...notes]);
  return [
    `- ${link(called(ticket), ticket.url)}: ${stateOf(ticket)}${command}`,
    ...pulls.map((pull) => `  - ${link(pull.title, pull.url)}: ${standing(pull)}`),
    ...notes,
    ...owed.map((each) =>
      isTalk(each)
        ? `  - reply owed: ${link("there", each.url)}, ${each.why} ${sinceOf(each)}`
        : `  - ${each.why}, ${day(each.at)}: ${link("there", each.url)}`,
    ),
  ];
}

const stateOf = ({ status, priority, labels }: Assigned) =>
  [status, ...(priority ? [priority] : []), ...labels].join(", ");

/** Everything waiting on the user, in the order a standup lists it. */
export function inbox(cwd: string): string {
  const { feeds, others, note } = sourcesOf(cwd);
  const { part, unread, failed, cut } = asking();
  const reviews: Review[] = [];
  const owed: Owed[] = [];
  const all: Own[] = [];
  const tickets: Assigned[] = [];
  const missed: string[] = [];
  for (const { name, ...feed } of feeds) {
    reviews.push(...part(name, "reviews", feed.reviews));
    owed.push(...part(name, "replies owed", feed.owed));
    all.push(...part(name, "your PRs", feed.pulls));
    tickets.push(...part(name, "your tickets", feed.tickets));
    const asked = [feed.reviews, feed.owed, feed.pulls, feed.tickets].filter(Boolean).length;
    missed.push(...unread(name, asked));
  }
  const updates = updatePulls(cwd, cut, missed);
  const waitsFrom = waitsOn(localDay());
  const waitOn = ({ url, at }: Asked) => waitsFrom(url, day(at));
  const sinceOf = (asked: Asked) => sinceSaid(waitOn(asked));
  const aged = new Set<string>();
  /** Whether a reply is still one to give; what's aged out since the last standup is named one more time. */
  const isDue = (asked: Asked, name: string) => {
    const what = waitOn(asked).do;
    if (what === "name") aged.add(`- ${name}`);
    return what === "list";
  };

  const pulls = all.map((pull) => {
    const on = `, on ${link(pull.title, pull.url)}`;
    return { ...pull, owed: pull.owed.filter((note) => isDue(note, link(`${note.author}'s comment`, note.url) + on)) };
  });

  // Each thing shows once: a dependency update isn't a review too, nor a review a reply.
  const isIn = (list: { url: string }[]) => {
    const urls = new Set(list.map(({ url }) => sameUrl(url)));
    return ({ url }: { url: string }) => urls.has(sameUrl(url));
  };
  const asked = reviews.filter((review) => !isIn(updates)(review)).sort((a, b) => (a.opened < b.opened ? -1 : 1));
  const couldReview = !failed.some(({ what }) => what === "reviews");
  const replies = owed
    .filter((each) => !isIn(reviews)(each) && !isIn(pulls)(each) && !(couldReview && each.why === "review requested"))
    .filter((each) => !isTalk(each) || isDue(each, link(each.title, each.url)));
  const isOwn = isIn(tickets);
  const works = worksOf(
    pulls,
    tickets,
    replies.filter((each) => isOwn(each) && !/^assign/.test(each.why)),
  );
  const near = ({ pulls, owed }: Work) => Math.min(...pulls.map((pull) => rank(pull) ?? 9), owed.length ? OWED : 9);
  const mine = works.filter((work) => work.pulls.length && near(work) < 9).sort((a, b) => near(a) - near(b));
  const waiting = works.filter((work) => work.pulls.length && near(work) === 9);
  const idle = works.filter((work) => !work.pulls.length);

  const section = (title: string, lines: string[]) => (lines.length ? [`${title}\n\n${lines.join("\n")}`] : []);
  const group = (title: string, sections: string[]) => (sections.length ? [title, ...sections] : []);
  const WHY = { asked: "your review asked for", "changed since": "pushed to since your review" };
  const waits = [
    ...group("# For others", [
      ...section(
        "## Reviews, oldest first",
        asked.map(
          ({ url, title, author, opened, why }) =>
            `- ${link(title, url)}: ${author}'s, opened ${day(opened)}, ${WHY[why]}. \`/wbc:review ${url}\``,
        ),
      ),
      ...section(
        "## Replies owed",
        once(replies.filter((each) => !isOwn(each))).map((each) => {
          const { url, title, why, at } = each;
          return `- ${link(title, url)}: ${why}${isTalk(each) ? ` ${sinceOf(each)}` : `, ${day(at)}`}`;
        }),
      ),
    ]),
    ...group("# Mine", [
      ...section(
        "## Update PRs",
        updates.map(({ url, title }) => `- ${link(title, url)}. \`/wbc:build ${url}\``),
      ),
      ...section(
        "## Your PRs, closest to merging first",
        mine.flatMap((work) => workSaid(work, sinceOf, true)),
      ),
      ...section(
        "## Your tickets, by priority",
        idle.flatMap((work) => {
          const [first = "", ...rest] = workSaid(work, sinceOf, false);
          const ticket = work.ticket;
          return [`${first}. \`/wbc:plan ${ticket?.key.startsWith("#") ? ticket.url : ticket?.key}\``, ...rest];
        }),
      ),
    ]),
    ...section(
      "# Blockers: your PRs waiting on someone's review",
      waiting.flatMap((work) => workSaid(work, sinceOf, false)),
    ),
  ];
  return [
    ...(waits.length ? waits : ["nothing is waiting on you there"]),
    ...section("# Aged out: name each once in your reply, and list it nowhere", [...aged]),
    ...section(
      "# Read these yourself",
      others.map((each) => `- ${each}`),
    ),
    ...section("# Not checked", missed),
    ...section(
      "# There may be more than shows here",
      cut.map((each) => `- ${each}`),
    ),
    ...(note ? [note] : []),
    ...leftOutSaid(),
  ].join("\n\n");
}

const once = (list: Owed[]) =>
  list.filter(({ url }, i) => list.findIndex((each) => sameUrl(each.url) === sameUrl(url)) === i);

/** The user's work: each ticket with the pull requests that name it, each other pull request by itself. */
function worksOf(pulls: Own[], tickets: Assigned[], owed: Owed[]): Work[] {
  const works = new Map<Assigned, Work>(
    tickets.map((ticket) => {
      const own = owed.filter(({ url }) => sameUrl(url) === sameUrl(ticket.url));
      return [ticket, { ticket, pulls: [], owed: own }];
    }),
  );
  const alone: Work[] = [];
  for (const pull of pulls) {
    // The first it names that's one of theirs, since a word shaped like a key (UTF-8) can come before it.
    const ticket = pull.tickets
      .map((named) => tickets.find(({ key, url }) => key === named || sameUrl(url) === sameUrl(named)))
      .find(Boolean);
    const work = ticket && works.get(ticket);
    if (work) work.pulls.push(pull);
    else alone.push({ pulls: [pull], owed: [] });
  }
  return [...alone, ...works.values()];
}

/** The open update PRs in the repos the user is active in, whichever sources they named: each repo's own host. */
function updatePulls(cwd: string, cut: string[], missed: string[]): Update[] {
  const say = (what: string, why: string) => missed.push(`- ${what}: ${why.replaceAll(/\s*\n\s*/g, " ")}`);
  let checkouts: string[] = [];
  const none = triedTo(() => (checkouts = activeRepos()));
  if (none) say("update PRs", none.message);
  const sites = new Map<string, Repo[]>();
  for (const checkout of checkouts) {
    // One on no host has no pull requests.
    if (!originOf(checkout)) continue;
    const lost = triedTo(() => {
      const repo = repoOf(checkout);
      const key = `${repo.host} ${repo.site}`;
      const there = sites.get(key) ?? [];
      if (!there.some(({ path }) => path.toLowerCase() === repo.path.toLowerCase())) there.push(repo);
      sites.set(key, there);
    });
    if (lost) say(`${checkout}, update PRs`, lost.message);
  }
  return [...sites.values()].flatMap((repos) => {
    const [{ host, site } = { host: "github", site: "" } as const] = repos;
    const feed = FEEDS[host](site, cwd);
    let found: ReturnType<NonNullable<Feed["updates"]>> = [];
    const refused = triedTo(() => (found = feed.updates?.(repos.map(({ path }) => path)) ?? []));
    if (refused) say(`${feed.name}, update PRs`, refused.message);
    return found.flatMap(({ path, found: updates }) => {
      if (typeof updates === "string") {
        say(`${path}, update PRs`, updates);
        return [];
      }
      if (updates.more) cut.push(`${path}, update PRs`);
      return updates.items;
    });
  });
}

/** What the user did on a day, a source at a time, each of their pull requests under its ticket. */
export function activity(cwd: string, on: string): string {
  const { feeds, others, note } = sourcesOf(cwd);
  const { part, unread, cut } = asking();
  const hasJira = feeds.some(({ name }) => name === "Jira");
  const known = new Map<string, { title: string; url: string } | undefined>();
  /** A ticket a pull request names, once it's seen to be there and theirs. */
  const ticketOf = (named: string) => {
    if (!known.has(named))
      triedTo(() => {
        known.set(named, undefined);
        const at = ticketAt(cwd, named);
        if (!at || (at.place.host === "jira" && !hasJira)) return;
        const tracker: TrackerReads = trackerFor(at.place, cwd);
        const ticket = tracker.ticket(at.key);
        if (ticket?.mine) known.set(named, { title: called(ticket), url: ticket.url });
      });
    return known.get(named);
  };
  const said = feeds.flatMap(({ name, did }) => {
    const items = part(name, "what you did", () => did(on));
    const heads = new Map<string, string[]>();
    for (const { url, title, did: words, tickets } of items) {
      const line = `- ${link(title, url)}: ${words.join(", ")}`;
      const ticket = tickets.map(ticketOf).find(Boolean);
      const head = ticket ? `- ${link(ticket.title, ticket.url)}` : line;
      heads.set(head, [...(heads.get(head) ?? []), ...(ticket ? [`  ${line}`] : [])]);
    }
    const lines = [...heads].flatMap(([head, under]) => [head, ...under]);
    return lines.length ? [`## ${name}\n\n${lines.join("\n")}`] : [];
  });
  const missed = feeds.flatMap(({ name }) => unread(name, 1));
  return [
    `# What you did on ${on}`,
    ...(said.length ? said : ["nothing there"]),
    ...(others.length ? [`# Read these yourself\n\n${others.map((each) => `- ${each}`).join("\n")}`] : []),
    ...(missed.length ? [`# Not checked\n\n${missed.join("\n")}`] : []),
    ...(cut.length ? [`# There may be more than shows here\n\n${cut.map((each) => `- ${each}`).join("\n")}`] : []),
    ...(note ? [note] : []),
  ].join("\n\n");
}
