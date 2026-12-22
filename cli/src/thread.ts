import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { CodeHost, Pull, Thread } from "./hosts/types.ts";
import { type Found, pullOf, whoIs } from "./pull.ts";
import { Refused } from "./shell.ts";

/** Text as it reads, so a host's own line endings or trailing spaces don't make the same words new ones. */
const plain = (text: string) => text.replaceAll(/[ \t]*\r?\n/g, "\n").trim();
/** Your note that says a text already, wherever on the pull request it is, or in one thread. */
export const alreadySaid = (threads: Thread[], text: string) =>
  threads.flatMap(({ notes }) => notes).find(({ mine, body }) => mine && plain(body) === plain(text));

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
    (note) =>
      `- ${whoIs(note)}, ${note.at}:\n${note.body
        .trim()
        .replaceAll(/\r?\n/g, "\n")
        .replaceAll(/^(?=.)/gm, "  ")}`,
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
  let body = "";
  try {
    body = readFileSync(resolve(cwd, file), "utf8").trim();
  } catch {
    throw new Refused(`no such file: ${file}`);
  }
  if (!body) throw new Refused(`${file} is empty`);
  const { code, pull, thread } = threadOf(cwd, url);
  const there = alreadySaid([thread], body);
  if (there) throw new Refused(`you said that there already: ${there.url}`);
  return code.reply(pull, thread, body);
}

export function resolveThread(cwd: string, url: string): string {
  const { code, pull, thread } = threadOf(cwd, url);
  return resolveOwn(code, pull, thread);
}

/** Resolves a thread, only one you opened: whoever asked a question says when it's answered. */
export function resolveOwn(code: CodeHost, pull: Pull, thread: Thread): string {
  const [first] = thread.notes;
  if (!first?.mine)
    throw new Refused(`${thread.url} was opened by ${first?.author ?? "someone else"}: theirs to resolve`);
  if (thread.general) throw new Refused(`${thread.url} is a general comment, with nothing to resolve`);
  if (thread.resolved) return `resolved already: ${thread.url}`;
  code.resolve(pull, thread);
  return `resolved ${thread.url}`;
}
