import { linked, ticketAt } from "../hosts/pick.ts";
import type { Note } from "../hosts/types.ts";
import { inset, pullOf, whoIs } from "../pulls/pull.ts";
import { isSameText } from "../pulls/thread.ts";
import { MARK } from "../reviews/entries.ts";
import { Refused, wordsIn } from "../shell.ts";
import { ticketOf } from "../tickets/ticket.ts";
import { UsageError } from "../usage.ts";

/** A comment as it is now, and what can be done to it, whatever it's on. */
type Posted = {
  note: Note;
  /** What others have written after it in its thread; `isCut`, the host gave only some of that. */
  replies: Note[];
  isCut: boolean;
  /** The command that answers there. */
  answer: string;
  edit: (body: string) => void;
  remove: () => void;
};

/**
 * How a comment's own link ends, which says which one it is on whatever page the link was copied from. GitHub's page of
 * changed files shortens a line comment's, and Jira's has it among what else the page is asked.
 */
function endOf(url: string): string | undefined {
  const [, id] = /[?&]focusedCommentId=(\d+)/.exec(url) ?? [];
  if (id) return `?focusedCommentId=${id}`;
  const [end] = /#(?:discussion_r|issuecomment-|pullrequestreview-|note_|r)\d+$/.exec(url) ?? [];
  return end?.replace(/^#r(?=\d)/, "#discussion_r");
}

function onPull(cwd: string, url: string, end: string): Posted {
  const { code, pull } = pullOf(cwd, url);
  const threads = code.threads(pull);
  const thread = threads.find(({ notes }) => notes.some((note) => note.url.endsWith(end)));
  const at = thread?.notes.findIndex((note) => note.url.endsWith(end)) ?? -1;
  const note = thread?.notes[at];
  if (!thread || !note) throw new Refused(`no comment at ${url}: \`wbc pr threads ${pull.number}\` lists them`);
  return {
    note,
    replies: thread.notes.slice(at + 1).filter(({ mine }) => !mine),
    // On a general comment it says there are more of those, none of them a reply.
    isCut: Boolean(thread.more) && !thread.general,
    answer: `wbc thread reply ${thread.url} --body-file <file>`,
    edit: (body) => code.editNote(pull, note, body),
    remove: () => code.deleteNote(pull, note),
  };
}

function onTicket(cwd: string, url: string, end: string): Posted {
  const { tracker, ticket } = ticketOf(cwd, url);
  const notes = tracker.comments(ticket);
  const at = notes.findIndex((note) => note.url.endsWith(end));
  const note = notes[at];
  if (!note) throw new Refused(`no comment at ${url}: \`wbc ticket view ${ticket.url} --comments\` lists them`);
  return {
    note,
    replies: notes.slice(at + 1).filter(({ mine, thread }) => !mine && thread !== undefined && thread === note.thread),
    isCut: false,
    answer: `wbc ticket comment ${ticket.url} --body-file <file>`,
    edit: (body) => tracker.editComment(ticket, note, body),
    remove: () => tracker.deleteComment(ticket, note),
  };
}

/** A comment by its link, only one of yours: a host lets some people change anyone's. */
function own(cwd: string, url: string): Posted {
  const end = endOf(url);
  const isPull = linked(url)?.kind === "pull";
  if (!end || (!isPull && !ticketAt(cwd, url))) throw new UsageError(`${url} isn't a link to a comment`);
  const posted = (isPull ? onPull : onTicket)(cwd, url, end);
  const { note } = posted;
  if (!note.mine) throw new Refused(`${note.url} is ${note.author}'s, and only your own can be changed`);
  return posted;
}

/** What it said, since no host gives back what's gone. */
const was = ({ body }: Note) => `it said:\n${inset(body.replace(MARK, ""))}`;

export function editComment(cwd: string, url: string, file: string): string {
  const words = wordsIn(cwd, file);
  const { note, edit } = own(cwd, url);
  // The next review ties a comment to its finding by the mark, which nobody sees to keep.
  const [mark] = MARK.exec(note.body) ?? [];
  const body = mark ? mark + words.replace(MARK, "") : words;
  if (isSameText(body, note.body)) return `${note.url}\nnothing to change: it says that already`;
  edit(body);
  return `edited ${note.url}\n${was(note)}`;
}

export function deleteComment(cwd: string, url: string, leavesReplies: boolean): string {
  const { note, replies, isCut, answer, remove } = own(cwd, url);
  if ((replies.length || isCut) && !leavesReplies)
    throw new Refused(
      [
        `${note.url} not deleted: others ${replies.length ? "have" : "may have"} written after it`,
        ...replies.map((reply) => `- ${whoIs(reply)}, ${reply.at}:\n${inset(reply.body)}`),
        ...(isCut ? ["- and more the host left out: open it"] : []),
        `\`${answer}\` can say it's withdrawn instead; --leave-replies deletes it, theirs staying`,
      ].join("\n"),
    );
  remove();
  return `deleted ${note.url}\n${was(note)}`;
}
