import type { CodeHost, Pull, Thread } from "../hosts/types.ts";
import { inOrder, Refused, wordsIn } from "../shell.ts";
import { type Found, inset, pullOf, whoIs } from "./pull.ts";

/** Text as it reads, so a host's own line endings or trailing spaces don't make the same words new ones. */
const plain = (text: string) => text.replaceAll(/[ \t]*\r?\n/g, "\n").trim();
export const isSameText = (one: string, other: string): boolean => plain(one) === plain(other);
/** Your note that says a text already, wherever on the pull request it is, or in one thread. */
export const alreadySaid = (threads: Thread[], text: string) =>
  threads.flatMap(({ notes }) => notes).find(({ mine, body }) => mine && isSameText(body, text));

export const threadAt = (threads: Thread[], url: string): Thread | undefined =>
  threads.find(({ notes }) => notes.some((note) => note.url === url));

export function showThreads(cwd: string, given: string | undefined, onlyOpen: boolean): string {
  const { code, pull } = pullOf(cwd, given);
  const all = code.threads(pull);
  const shown = onlyOpen ? all.filter(({ resolved }) => !resolved) : all;
  const open = all.filter(({ general, resolved }) => !general && !resolved).length;
  const general = all.filter((thread) => thread.general).length;
  const count = `${pull.name}: ${open} unresolved threads, ${general} general comments`;
  return [count, ...shown.map(shownAs)].join("\n\n");
}

function shownAs({ url, general, resolved, outdated, path, line, notes, more }: Thread): string {
  const place = general ? "general" : `on ${path ?? "the whole pull request"}${line ? `:${line}` : ""}`;
  const state = general && !resolved ? "" : `, ${resolved ? "resolved" : "unresolved"}${outdated ? ", outdated" : ""}`;
  const said = notes.map(
    // An edit needs the link of one of yours, and the first has the thread's.
    (note, i) => `- ${whoIs(note)}, ${note.at}${note.mine && i ? `, ${note.url}` : ""}:\n${inset(note.body)}`,
  );
  return [
    `thread: ${url}`,
    `${place}${state}`,
    ...said,
    ...(more ? ["- and more the host left out: open it"] : []),
  ].join("\n");
}

/** The thread a link is in, on its pull request. */
function threadOf(cwd: string, url: string): Found & { thread: Thread; threads: Thread[] } {
  const found = pullOf(cwd, url);
  const threads = found.code.threads(found.pull);
  const thread = threadAt(threads, url);
  if (!thread) throw new Refused(`no thread at ${url}: \`wbc pr threads ${found.pull.number}\` lists them`);
  return { ...found, threads, thread };
}

export function replyTo(cwd: string, url: string, file: string): string {
  const body = wordsIn(cwd, file);
  const { code, pull, thread, threads } = threadOf(cwd, url);
  const answers = threads.filter(({ notes }) => notes[0]?.answers === thread.url);
  const there = alreadySaid([thread, ...answers], body);
  if (there) throw new Refused(`you said that there already: ${there.url}`);
  return code.reply(pull, thread, body);
}

/**
 * Resolves a thread you opened, or anyone's on your own pull request once you've had the last word there: its author
 * settles what they fixed, but never without saying so to whoever asked.
 */
export function resolveThread(cwd: string, url: string): string {
  const { code, pull, thread } = threadOf(cwd, url);
  const [first] = thread.notes;
  if (!pull.mine || first?.mine) return resolveOwn(code, pull, thread);
  if (thread.general || thread.resolved) return settle(code, pull, thread);
  const opened = `${thread.url} was opened by ${first?.author ?? "someone else"}`;
  // The last note here isn't the last one there.
  if (thread.more)
    throw new Refused(`${opened}, and is too long to read whole here: read its end, then resolve it, on the host`);
  if (!thread.notes.at(-1)?.mine)
    throw new Refused(`${opened}, who's still waiting for your reply there: \`wbc thread reply\` first`);
  return settle(code, pull, thread);
}

/** Says something on a pull request as a whole, not twice in a row: a run tried again finds its own words last there. */
export function commentOnPull(cwd: string, given: string | undefined, file: string): string {
  const body = wordsIn(cwd, file);
  const { code, pull } = pullOf(cwd, given);
  const general = code.threads(pull).flatMap(({ general, notes }) => (general ? notes : []));
  const last = general.toSorted((a, b) => inOrder(a.at, b.at)).at(-1);
  if (last?.mine && isSameText(last.body, body)) throw new Refused(`you said that there last already: ${last.url}`);
  return code.comment(pull, body);
}

/** Reopens a thread, one you opened or one you resolved: nobody else's word that it's settled is undone. */
export function reopenThread(cwd: string, url: string): string {
  const { code, pull, thread } = threadOf(cwd, url);
  const [first] = thread.notes;
  if (thread.general) throw new Refused(`${thread.url} is a general comment, with nothing to reopen`);
  if (!thread.resolved) return `open already: ${thread.url}`;
  if (!first?.mine && !thread.resolver?.mine)
    throw new Refused(
      `${thread.url} was opened by ${first?.author ?? "someone else"} and resolved by ${thread.resolver?.author ?? "someone else"}: theirs to reopen`,
    );
  code.reopen(pull, thread);
  return `reopened ${thread.url}`;
}

/** Resolves a thread, only one you opened: on someone else's pull request, whoever asked says when it's answered. */
export function resolveOwn(code: CodeHost, pull: Pull, thread: Thread): string {
  const [first] = thread.notes;
  if (!first?.mine)
    throw new Refused(`${thread.url} was opened by ${first?.author ?? "someone else"}: theirs to resolve`);
  return settle(code, pull, thread);
}

function settle(code: CodeHost, pull: Pull, thread: Thread): string {
  if (thread.general) throw new Refused(`${thread.url} is a general comment, with nothing to resolve`);
  if (thread.resolved) return `resolved already: ${thread.url}`;
  code.resolve(pull, thread);
  return `resolved ${thread.url}`;
}
