import { inTracker, type Place, placeOf, repoOf, ticketAt, trackerFor } from "../hosts/pick.ts";
import type { Kin, Ticket, TicketEdit, Tracker, Wanted } from "../hosts/types.ts";
import { inset, listing, MOST, whoIs } from "../pulls/pull.ts";
import { Refused, triedTo, wordsIn } from "../shell.ts";
import { UsageError } from "../usage.ts";

type Found = { tracker: Tracker; ticket: Ticket; place: Place };

/** A ticket by its key or link, on whichever tracker that is. */
function found(cwd: string, given: string): Found {
  const at = ticketAt(cwd, given);
  if (!at) throw new UsageError(`${given} is neither a ticket's key nor its link`);
  const tracker = trackerFor(at.place, cwd);
  const ticket = tracker.ticket(at.key);
  if (!ticket) throw new Refused(`no ticket ${at.key} there`);
  return { tracker, ticket, place: at.place };
}

/** The same, for all but another's parent, which an epic can be. */
export function ticketOf(cwd: string, given: string): Found {
  const there = found(cwd, given);
  if (there.ticket.key.includes("&"))
    throw new Refused(`${there.ticket.key} is an epic, which can only be a ticket's parent here: ${there.ticket.url}`);
  return there;
}

const stateOf = ({ open, status }: Ticket) => {
  const word = open ? "open" : "closed";
  return status.toLowerCase() === word ? word : `${word}, ${status}`;
};

export function viewTicket(cwd: string, given: string, comments: boolean): string {
  const { tracker, ticket } = ticketOf(cwd, given);
  const { key, title, url, type, priority, assignees, mine, labels, links, body } = ticket;
  const lines = [
    `${key} ${title}`,
    `url: ${url}`,
    `state: ${stateOf(ticket)}`,
    ...(type ? [`type: ${type}`] : []),
    ...(priority ? [`priority: ${priority}`] : []),
    `assigned: ${assignees.length ? `${mine ? "you (" : ""}${assignees.join(", ")}${mine ? ")" : ""}` : "nobody"}`,
    ...(labels.length ? [`labels: ${labels.join(", ")}`] : []),
    ...(links.length ? [`links: ${links.map((link) => `${link.kin} ${link.key}`).join(", ")}`] : []),
  ];
  const said = comments
    ? tracker.comments(ticket).map((note) => `- ${whoIs(note)}, ${note.at}, ${note.url}:\n${inset(note.body)}`)
    : [];
  return [
    lines.join("\n"),
    ...(body.trim() ? [body.trimEnd()] : []),
    ...(comments ? [`comments:${said.length ? `\n${said.join("\n")}` : " none"}`] : []),
  ].join("\n\n");
}

/** Where to look when only the parent says so: beside it, or here for an epic, which is a group's and in no repo. */
const beside = (cwd: string, { ticket, place }: Found): Place => (ticket.key.includes("&") ? repoOf(cwd) : place);

export type Finding = Omit<Wanted, "parent"> & { parent?: string };
export function findTickets(cwd: string, { parent, ...finding }: Finding, where: string | undefined): string {
  const above = parent === undefined ? undefined : found(cwd, parent);
  const place = above && where === undefined ? beside(cwd, above) : placeOf(cwd, where);
  const tracker = trackerFor(place, cwd);
  if (above && !inTracker(place, above.place, "site"))
    throw new Refused(`${above.ticket.key} isn't on ${tracker.name}, so nothing there is under it`);
  const wanted: Wanted = { ...finding, ...(above ? { parent: above.ticket } : {}) };
  const { text, mine, assignee, label, status } = finding;
  const isNarrow = !!(text || mine || assignee || label || status || above);
  if (place.host === "jira" && !place.project && !isNarrow)
    throw new UsageError("all of Jira is too much to list: say what to look for, or a project");
  const { items, more } = tracker.find(wanted, MOST);
  const lines = items.map(({ key, title, url, status, assignees, mine }) => {
    const whose = mine ? "you" : assignees.join(", ") || "nobody";
    return `${key} ${title} (${status}, ${whose}) ${url}`;
  });
  return listing(lines, more);
}

export const KINS: Record<string, Kin> = {
  blocks: "blocks",
  "blocked-by": "blocked by",
  related: "related",
  parent: "parent",
};
type Wish = { kin: Kin; to: Found };

/** What a ticket is called from another's tracker: its key where that says which one, else its link. */
const calledFrom = (place: Place, { ticket, place: its }: Found) => (inTracker(place, its) ? ticket.key : ticket.url);
/** The line that says a link in a body, which trackers turn into one to follow. */
const asLine = (place: Place, { kin, to }: Wish) =>
  `${kin.charAt(0).toUpperCase()}${kin.slice(1)}: ${calledFrom(place, to)}`;

/** Links a ticket the tracker's own way, or in a line of its body when it has none or won't. Says which. */
function join(tracker: Tracker, place: Place, ticket: Ticket, wish: Wish): string {
  const line = asLine(place, wish);
  const isAfter = canTake(tracker, place, wish) === "after";
  const refused = isAfter ? triedTo(() => tracker.link(ticket, wish.kin, wish.to.ticket)) : undefined;
  if (isAfter && !refused) return `linked: ${wish.kin} ${calledFrom(place, wish.to)}`;
  if (ticket.body.split("\n").includes(line)) return `in its body already: ${line}`;
  const failed = triedTo(() => tracker.addLine(ticket, line));
  if (failed)
    return `not linked, so do it by hand: ${line}\n${[refused, failed]
      .map((each) => each?.message)
      .filter(Boolean)
      .join("\n")}`;
  // The next line goes after this one.
  ticket.body = `${ticket.body.trimEnd()}\n\n${line}`;
  return refused
    ? `in its body, since ${tracker.name} refused the link: ${line}\n${refused.message}`
    : `in its body, since ${tracker.name} ${wish.kin === "parent" ? "takes no such parent" : "has no such link"}: ${line}`;
}

const canTake = (tracker: Tracker, place: Place, { kin, to }: Wish) =>
  inTracker(place, to.place, "site") ? tracker.takes(kin, to.ticket) : "never";

export type Asked = {
  title: string;
  file: string;
  where: string | undefined;
  type: string | undefined;
  labels: string[];
  links: { kin: Kin; key: string }[];
};

/** Files a ticket, once each it's linked to is seen to be there. */
export function createTicket(cwd: string, { title, file, where, type, labels, links }: Asked): string {
  const body = wordsIn(cwd, file);
  const place = placeOf(cwd, where);
  const tracker = trackerFor(place, cwd);
  const wishes = links.map(({ kin, key }): Wish => ({ kin, to: found(cwd, key) }));
  const how = (way: string) => wishes.filter((wish) => canTake(tracker, place, wish) === way);
  const [parent] = how("filing");
  const lines = how("never").map((wish) => asLine(place, wish));
  const whole = [body, ...(lines.length ? [lines.join("\n")] : [])].join("\n\n");
  const { key, url } = tracker.file({
    ...{ title, body: whole, labels },
    ...(type === undefined ? {} : { type }),
    ...(parent ? { parent: parent.to.ticket } : {}),
  });
  const made: Ticket = {
    ...{ key, url, title, labels, body: whole, open: true, status: "open", assignees: [], mine: true, links: [] },
  };
  const said = how("after").map((wish) => join(tracker, place, made, wish));
  const linked = said.filter((each) => each.startsWith("linked: ")).map((each) => each.slice(8));
  if (parent) linked.unshift(`parent ${calledFrom(place, parent.to)}`);
  return [
    `filed ${key}: ${url}`,
    ...(linked.length ? [`linked: ${linked.join(", ")}`] : []),
    ...said.filter((each) => !each.startsWith("linked: ")),
    ...lines.map((line) => `in its body, since ${tracker.name} has no such link: ${line}`),
  ].join("\n");
}

export type Editing = Omit<TicketEdit, "body"> & { file?: string };

export function editTicket(cwd: string, given: string, { file, title, ...edit }: Editing): string {
  const body = file === undefined ? undefined : wordsIn(cwd, file);
  const { tracker, ticket } = ticketOf(cwd, given);
  const change: TicketEdit = {
    ...edit,
    ...(title !== undefined && title !== ticket.title ? { title } : {}),
    ...(body !== undefined && body !== ticket.body.trim() ? { body } : {}),
  };
  const changed = [
    ...(change.title === undefined ? [] : ["its title"]),
    ...(change.body === undefined ? [] : ["its body"]),
    ...(change.type === undefined ? [] : [`its type, now ${change.type}`]),
    ...(change.labels.length || change.unlabels.length ? ["its labels"] : []),
    ...(change.assign.length || change.unassign.length ? ["who it's assigned to"] : []),
  ];
  if (!changed.length) return `${ticket.url}\nnothing to change: it says that already`;
  tracker.edit(ticket, change);
  return `${ticket.url}\nchanged: ${changed.join(", ")}`;
}

export function commentOn(cwd: string, given: string, file: string): string {
  const body = wordsIn(cwd, file);
  const { tracker, ticket } = ticketOf(cwd, given);
  // One whose answer was lost, so the same command came again.
  const last = tracker.comments(ticket).at(-1);
  if (last?.mine && last.body.trim() === (tracker.asKept?.(body) ?? body).trim())
    return `${last.url}\nthere already, so not posted again`;
  return tracker.comment(ticket, body);
}

/** Moves a ticket, and says so only once it's read back as moved: a tracker can take a move and not make it. */
export function moveTicket(cwd: string, given: string, where: string, duplicate: string | undefined): string {
  const to = /^(?:close|reopen)$/i.test(where) ? where.toLowerCase() : where;
  const { tracker, ticket } = ticketOf(cwd, given);
  const original = duplicate === undefined ? undefined : ticketOf(cwd, duplicate).ticket;
  if (original?.url === ticket.url) throw new UsageError("a ticket can't be a duplicate of itself");
  const isThere = (now: Ticket) =>
    to === "close" ? !now.open : to === "reopen" ? now.open : now.status.toLowerCase() === to.toLowerCase();
  const says = (now: Ticket) => `${now.key} is ${stateOf(now)}`;
  if (isThere(ticket) && original)
    throw new Refused(
      `${says(ticket)} already, so it wasn't marked a duplicate of ${original.key}: \`wbc ticket link '${given}' related '${duplicate}'\` ties the two\n${ticket.url}`,
    );
  if (isThere(ticket)) return `${says(ticket)} already: ${ticket.url}`;
  const refused = triedTo(() => tracker.move(ticket, to, original));
  const now = tracker.ticket(ticket.key) ?? ticket;
  if (isThere(now)) return `${says(now)}: ${now.url}`;
  const goal = { close: "closed", reopen: "reopened" }[to] ?? `moved to ${to}`;
  let statuses = "";
  // Only a name can be the wrong one.
  if (to !== "close" && to !== "reopen") triedTo(() => (statuses = `\n${tracker.statuses()}`));
  throw new Refused(
    `${ticket.key} not ${goal}: ${refused?.message ?? `it's still ${now.status}`}${statuses}\n${ticket.url}`,
  );
}

const SAYS: Record<Kin, [is: string, isnt: string]> = {
  blocks: ["blocks", "no longer blocks"],
  "blocked by": ["is blocked by", "is no longer blocked by"],
  related: ["is related to", "is no longer related to"],
  parent: ["is under", "is no longer under"],
};

export function linkTicket(cwd: string, given: string, kin: Kin, other: string, remove: boolean): string {
  const { tracker, ticket, place } = ticketOf(cwd, given);
  const to = found(cwd, other);
  if (to.ticket.url === ticket.url) throw new UsageError("a ticket can't be linked to itself");
  const link = ticket.links.find((each) => each.kin === kin && each.url === to.ticket.url);
  const [is, isnt] = SAYS[kin];
  const says = (how: string) => `${ticket.key} ${how} ${calledFrom(place, to)}`;
  if (remove) {
    if (!link) {
      const line = asLine(place, { kin, to });
      const inBody = ticket.body.split("\n").includes(line) ? `, only a line in its body: ${line}` : "";
      throw new Refused(`${ticket.key} has no such link${inBody}`);
    }
    tracker.unlink(ticket, link);
    return `${says(isnt)}: ${ticket.url}`;
  }
  if (link) return `${says(is)} already: ${ticket.url}`;
  const how = join(tracker, place, ticket, { kin, to });
  return how.startsWith("linked: ") ? `${says(is)} now: ${ticket.url}` : `${how}\n${ticket.url}`;
}
