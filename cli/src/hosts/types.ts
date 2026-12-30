// What a code host or a tracker says, in one shape whichever it is. What it doesn't tell is "unknown", never fine.

/** `site`: its host name, as github.com. `path`: the repo's, as acme/shop, or a group's in GitLab, however deep. */
export type Repo = { host: "github" | "gitlab"; site: string; path: string };

/** Where the checks of a pull request stand: `none`, it has none. */
export type Standing = "pass" | "fail" | "pending" | "none" | "unknown";

/** Who or what is on a pull request, by login or name; `unknown`, the host didn't say. */
export type Names = string[] | "unknown";

/** A pull request, or GitLab's merge request. */
export type Pull = {
  number: number;
  /** As its host writes it: #7 on GitHub, !7 on GitLab. */
  name: string;
  url: string;
  title: string;
  body: string;
  author: string;
  mine: boolean;
  state: "open" | "merged" | "closed";
  draft: boolean;
  base: string;
  branch: string;
  /** The commit its branch is at there. */
  head: string;
  /** The commit it went in as. */
  mergedAs?: string;
  /** The commit of its base the host last compared it with, which stays when it merges. */
  onto?: string;
  /** Its branch is another repo's, so one here of that name isn't it. */
  fork: boolean;
  checks: Standing;
  review: "approved" | "changes" | "waiting" | "none" | "unknown";
  /** Whose review is waited for, a team's as org/name. GitLab doesn't tell those from `reviewers`. */
  asked: Names;
  /** Those, and whoever has reviewed it. */
  reviewers: Names;
  labels: Names;
  assignees: Names;
  conflicts: "yes" | "no" | "unknown";
  /** The issues the host itself has it closing, by URL. */
  closes: string[];
};

/** One whose base is another's branch: what naming it and moving it to a new base take. */
export type Stacked = Pick<Pull, "number" | "name" | "url" | "title" | "draft">;

/** One in a list of them. */
export type Seen = Stacked & Pick<Pull, "state" | "author" | "mine">;
/** What a list of pull requests asks for, `author` and `reviewer` logins, or `me`. */
export type Sought = {
  text?: string;
  state: Pull["state"] | "all";
  author?: string;
  /** Whoever was asked to review it or has. GitHub finds a team, as org/name, only while its review is waited for. */
  reviewer?: string;
  label?: string;
};

type Job = {
  name: string;
  url: string /** What `pr log` finds it by; none when its log isn't on the host. */;
  id?: string;
};
export type Checks = { standing: Standing; failed: Job[] };
/** A failed check that wasn't run again, with why. */
export type Left = { job: Job; why: string };

export type Note = {
  author: string;
  mine: boolean;
  body: string;
  url: string;
  at: string;
  /**
   * On a ticket, the conversation it's in; none where each comment stands alone. A tracker that has replies and doesn't
   * tell which they are gives every one the same, since any later one may be a reply.
   */
  thread?: string;
  /** The comment it answers, on a host that keeps an answer to a general comment as one of its own. */
  answers?: string;
};
/** A conversation on a pull request. Its first note's URL is what it's called by, there and in a review's file. */
export type Thread = {
  /** The host's own name for it, for its file alone. */
  id: string;
  url: string;
  /** A comment on the pull request as a whole, which nothing resolves. */
  general: boolean;
  resolved: boolean;
  /** Who resolved it, where the host tells. */
  resolver?: Pick<Note, "author" | "mine">;
  outdated?: boolean;
  path?: string;
  line?: number;
  notes: Note[];
  /** The host gave only its first notes. */
  more?: boolean;
};

/** A line of a diff, with where both sides stood at it: an added line has no old one, only the place it went in at. */
export type Line = { kind: "added" | "removed" | "same"; old: number; new: number };
/** Where a comment goes, on lines of the diff. `was`: the file's name before it was renamed, else the same. */
export type Place = { path: string; was: string; from: Line; to: Line };
export type Comment = { place?: Place; body: string };
export type Verdict = "comment" | "approve" | "request changes";
/**
 * The user's own verdict on a pull request, as it stands. `id`: the host's own name for it, for its file alone. `of`:
 * the commit it was given on, where the host tells. `lapses`: new comments of theirs take it away.
 */
export type Given = { verdict: Exclude<Verdict, "comment">; id: string; of?: string; lapses?: boolean };

/** What a host answers. Nothing here changes anything there. */
export interface CodeReads {
  /** The user's login there. */
  me(): string;
  /** A pull request by its number or its branch, the open one first; none → nothing. */
  pull(ref: number | string): Pull | undefined;
  /** The pull requests touched last first, or those a search fits best. */
  find(sought: Sought, most: number): Listed<Seen>;
  /** The open pull requests whose base is a branch of this repo, a fork's too. */
  stacked(branch: string): Stacked[];
  /** Whether it refuses to delete a branch, as a protected one. */
  keeps(branch: string): boolean;
  /** The titles merged last, newest first. */
  titles(): string[];
  checks(pull: Pull): Checks;
  /** What a job said, all of it. */
  log(job: string): string;
  threads(pull: Pull): Thread[];
  /** Why comments can't go out as a review now, if they can't: asked before any of a post is sent. */
  blocked(pull: Pull): string | undefined;
  /** The user's own approval or request for changes, unless it's been taken back or overtaken. */
  verdict(pull: Pull): Given | undefined;
  /** The ref a pull request's commits can be fetched by, from a fork's too. */
  ref(number: number): string;
  /** Why releases aren't published there, if they aren't. */
  unreleasable(): string | undefined;
  /** The page of the release under a tag; none → nothing. */
  release(tag: string): string | undefined;
  /** A link to lines of a file at a commit: a pull request's head, or any of the repo whose page `url` is. */
  link(at: Pick<Pull, "url" | "head">, path: string, from: number | string, to?: number | string): string;
}

export type Squash = { subject: string; body: string };
export type Edit = { title?: string; body?: string; base?: string; draft?: boolean };
/** Who and what to put on a pull request and take off it, by login and name. */
export type Tags = Record<"reviewers" | "labels" | "assignees", { on: string[]; off: string[] }>;
/** What else tagging did, to be told, and who the host won't show on a pull request whether they're on it or not. */
type Tagged = { also: string[]; unseen: string[] };

type Sent = (comments: Comment[], url?: string, isGiven?: boolean) => void;

/** What changes something there, each a call or two that nothing else in wbc makes. */
export interface CodeWrites {
  /** Its URL. */
  open(pull: { title: string; body: string; base: string; branch: string; draft: boolean }): string;
  edit(pull: Stacked, edit: Edit): void;
  /**
   * Puts people and labels on it and takes them off, whoever else is on it staying; what came of it is read back. A
   * reviewer there already is asked again.
   */
  tag(pull: Pull, tags: Tags): Tagged;
  /** Closes it or opens it again, its branch left as it is; whether it went is read back. */
  move(pull: Pull, to: "open" | "closed"): void;
  /** Runs its failed checks again, all it can, and gives those it couldn't. */
  rerun(pull: Pull, failed: Job[]): Left[];
  /** Asks for the merge of `pull.head` alone, its branch deleted there or not; whether it happened is read back. */
  merge(pull: Pull, squash: Squash | undefined, deletes: boolean): void;
  /**
   * Sends comments as one review. `sent` is told each as it goes out, with its URL where the host gives one and whether
   * the verdict went with it, so what had gone is known when a later one is refused. What carries the verdict goes last,
   * so none is given twice.
   */
  review(pull: Pull, comments: Comment[], verdict: Verdict, sent: Sent): void;
  /** Both give its URL. */
  comment(pull: Pull, body: string): string;
  reply(pull: Pull, thread: Thread, body: string): string;
  resolve(pull: Pull, thread: Thread): void;
  reopen(pull: Pull, thread: Thread): void;
  /** Takes the user's own verdict back; whether it went is read back. Says whether the host shows why. */
  dismiss(pull: Pull, given: Given, why: string): boolean;
  /** Both work on anyone's comment the user's login may change, so whoever calls them sees first that it's theirs. */
  editNote(pull: Pull, note: Note, body: string): void;
  deleteNote(pull: Pull, note: Note): void;
  /** Publishes a release under a tag the host has already. Its URL. */
  publish(tag: string, notes: string): string;
}

export type CodeHost = CodeReads & CodeWrites;

/** What a list gave; `more`: it was cut short, so there may be others. */
export type Listed<T> = { items: T[]; more: boolean };

/** How one ticket stands to another: `parent`, the other is its parent; `blocks`, it blocks the other. */
export type Kin = "parent" | "blocks" | "blocked by" | "related";
/** Another ticket, as this one's tracker writes it from here. `id`: the tracker's own name for the link. */
export type Link = { kin: Kin; key: string; url: string; id?: string };
export type Ticket = {
  /** As its tracker writes it: #42, or SHOP-42 in Jira. */
  key: string;
  /** The tracker's own name for it, for its file alone, where that's another. */
  id?: string;
  url: string;
  title: string;
  body: string;
  open: boolean;
  /** Its tracker's own word for where it stands. */
  status: string;
  type?: string;
  priority?: string;
  assignees: string[];
  mine: boolean;
  labels: string[];
  links: Link[];
};
/** What a list asks for. */
export type Wanted = {
  text?: string;
  state: "open" | "closed" | "all";
  mine: boolean;
  /** A login; in Jira, an email or a name. */
  assignee?: string;
  label?: string;
  /** What they're under, on the same tracker. */
  parent?: Ticket;
  /** Jira's own, both. */
  type?: string;
  status?: string;
};
type Filing = { title: string; body: string; labels: string[]; type?: string; parent?: Ticket };
/** `assign` and `unassign` hold logins, or `me`. */
export type TicketEdit = {
  title?: string;
  body?: string;
  type?: string;
  labels: string[];
  unlabels: string[];
  assign: string[];
  unassign: string[];
};

/** What a tracker answers of the tickets of one repo, or one Jira project. Nothing here changes anything there. */
export interface TrackerReads {
  /** What people call it: GitHub, GitLab or Jira. */
  name: string;
  /** A ticket by its key there; none → nothing. */
  ticket(key: string): Ticket | undefined;
  comments(ticket: Ticket): Note[];
  /** How a comment reads once it's there, where that isn't as it was written. */
  asKept?(text: string): string;
  /** The tickets touched last first, or those a search fits best. */
  find(wanted: Wanted, most: number): Listed<Ticket>;
  /** How it takes a link to a ticket of its own: as the new one is filed, on one that's there, or not at all. */
  takes(kin: Kin, other: Ticket): "filing" | "after" | "never";
  /** The statuses a ticket can be moved to by name, as far as it tells. */
  statuses(): string;
}

/** What changes a ticket, one at a time. Nothing deletes one. */
export interface TrackerWrites {
  /** Files it, assigned to the user. What's wrong with what was asked is said before anything is filed. */
  file(filing: Filing): { key: string; url: string };
  edit(ticket: Ticket, edit: TicketEdit): void;
  /** Adds a line at the end of its body, every other line as it was. */
  addLine(ticket: Ticket, line: string): void;
  /** Its URL. */
  comment(ticket: Ticket, body: string): string;
  /** As on a pull request: whoever calls them sees first that it's theirs. */
  editComment(ticket: Ticket, note: Note, body: string): void;
  deleteComment(ticket: Ticket, note: Note): void;
  /** `to`: close, reopen, or a status of its tracker's. Whether it moved is read back. */
  move(ticket: Ticket, to: string, duplicateOf?: Ticket): void;
  link(ticket: Ticket, kin: Kin, other: Ticket): void;
  unlink(ticket: Ticket, link: Link): void;
}

export type Tracker = TrackerReads & TrackerWrites;

/** A pull request someone else opened that waits on the user's review. */
export type Review = {
  url: string;
  title: string;
  author: string;
  opened: string;
  why: "asked" | "changed since";
};
/** Something said to the user, or asked of them. */
export type Owed = { url: string; title: string; why: string; at: string };
/** One of the user's own open pull requests. */
export type Own = Pick<Pull, "url" | "title" | "draft" | "checks" | "review" | "conflicts"> & {
  /** Every ticket it may belong to, by link or key. */
  tickets: string[];
  /** What someone else said last, in each thread still open and on it as a whole. */
  owed: Note[];
};
export type Assigned = Pick<Ticket, "key" | "url" | "title" | "status" | "labels" | "priority">;
/** What the user did to one thing on a day: a pull request, a ticket, or a repo itself. */
export type Did = { url: string; title: string; did: string[]; tickets: string[] };

/**
 * What waits on the user across a whole host or tracker, and what they did there. It has no way to change anything, so
 * nothing `daily` runs can. A part it doesn't have is left out.
 */
export interface Feed {
  /** As the user would say it: GitHub, GitLab with its site, or Jira. */
  name: string;
  /** Those Dependabot or Renovate opened are left out, and out of `owed` but for what a person asks on one. */
  reviews?(): Listed<Review>;
  owed?(): Listed<Owed>;
  pulls?(): Listed<Own>;
  tickets?(): Listed<Assigned>;
  /** A day in the user's own time zone, as YYYY-MM-DD. */
  did(day: string): Listed<Did>;
}
