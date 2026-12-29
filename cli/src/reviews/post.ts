import { basename } from "node:path";
import { ask, hasCommit } from "../git.ts";
import { linked } from "../hosts/pick.ts";
import type { Comment, Pull, Thread, Verdict } from "../hosts/types.ts";
import { type Found, fetchPull, pullHere } from "../pulls/pull.ts";
import { alreadySaid, resolveOwn, threadAt } from "../pulls/thread.ts";
import { attempt, codeOf, Refused, readText, whyOf, writeWhole } from "../shell.ts";
import { readNote } from "../vault/files.ts";
import { localDay } from "../when.ts";
import { hunksOf, placeOf } from "./diff.ts";
import { type Entry, entriesIn, MARK, plain, titleLink } from "./entries.ts";
import { removeCode, reviewAt } from "./file.ts";

type Review = { file: string; found: Found; entries: Entry[]; comments: Map<Entry, Comment>; moved?: string };

/** A review's file with its pull request, and each entry as it would post. */
function read(cwd: string, given: string): Review {
  const file = reviewAt(cwd, given);
  const lines = readText(file).split("\n");
  const url = titleLink(lines);
  if (!url || linked(url)?.kind !== "pull")
    throw new Refused(`${basename(file)}: its first heading links no pull request: # [PR #7](<url>): <title>`);
  const entries = entriesIn(lines);
  const found = pullHere(cwd, url);
  const { code, pull } = found;
  const { base } = fetchPull(cwd, found);
  const at = readNote(file).properties.reviewed_at?.[0] ?? "";
  const isKnown = at !== "" && hasCommit(at, cwd);
  const seen = isKnown ? ask(["rev-parse", `${at}^{commit}`], cwd) : "";
  const hunks = hunksOf(cwd, base, pull.head);
  const comments = new Map<Entry, Comment>();
  for (const entry of entries) {
    if (entry.kind !== "comment") continue;
    const { path, from, to, body } = entry;
    const place = placeOf(hunks, path, from, to);
    const lines = from === to ? `${from}` : `${from}-${to}`;
    // A host refuses a comment outside the diff, so there it goes on the pull request, linking its lines.
    const address = encodeURI(path).replaceAll(/[?#()]/g, (each) => `%${each.charCodeAt(0).toString(16)}`);
    const link = `\n\nOn [${path}:${lines}](${code.link(pull, address, from, to)}).`;
    comments.set(entry, place ? { place, body } : { body: body + link });
  }
  return { file, found, entries, comments, ...(seen === pull.head ? {} : { moved: at }) };
}

const isOld = ({ name, head }: Pull, at: string) =>
  `${name} is at ${head} now, and this review at ${at || "no commit"}: review it again before posting`;

/** What a post would send, entry by entry, each word for word. */
export function listReview(cwd: string, given: string): string {
  const { found, entries, comments, moved } = read(cwd, given);
  const { pull } = found;
  const left = entries.filter(({ walked }) => !walked).length;
  const count = entries.length
    ? `${entries.length} would post on ${pull.url}, ${left ? `${left} not walked yet` : "all walked"}`
    : `nothing would post on ${pull.url}`;
  const shown = entries.map((entry, i) => {
    const { heading, walked, doubt } = entry;
    const comment = comments.get(entry);
    const body = (comment?.body ?? entry.body).replace(MARK, "");
    const how =
      entry.kind === "reply"
        ? `a reply in ${entry.thread}`
        : comment?.place
          ? "a comment on that line"
          : "a general comment, its line being outside the diff";
    return [
      `=== ${i + 1} of ${entries.length}: ${heading}`,
      `${how}${walked ? ", walked" : ""}`,
      ...(doubt ? [`possibly withdraw: ${doubt}`] : []),
      `\n${body}`,
    ].join("\n");
  });
  return [moved === undefined ? count : `${count}\n${isOld(pull, moved)}`, ...shown].join("\n\n");
}

/**
 * Posts what `listReview` shows and nothing else, marking each entry in the file as it goes out, so running it again
 * after a failure sends only what's left. What's on the pull request already, from a run that stopped before it could
 * say so, is marked and not sent twice.
 */
export function postReview(cwd: string, given: string, verdict: Verdict): string {
  const { file, found, entries, comments, moved } = read(cwd, given);
  const { code, pull } = found;
  if (moved !== undefined) throw new Refused(isOld(pull, moved));
  const resolves = plain(readText(file).split("\n")).flatMap((line) => RESOLVE.exec(line)?.[1] ?? []);
  if (!entries.length && !resolves.length && verdict === "comment")
    return `nothing to post on ${pull.url}${tidied(cwd, file)}`;

  let threads = code.threads(pull);
  const done = new Map<Entry, string>();
  /** Those on the pull request whose mark in the file isn't in yet. */
  const unmarked = new Set<Entry>();
  const isLeft = (entry: Entry) => !done.has(entry);
  /** Takes entries as sent, all of them before any is marked, since marking one can fail. */
  const sent = (went: Entry[], urlOf: (entry: Entry) => string | undefined) => {
    for (const entry of went) {
      if (isLeft(entry)) unmarked.add(entry);
      const url = urlOf(entry);
      done.set(entry, `- ${entry.number}${url ? `: ${url}` : ""}`);
    }
    for (const entry of went) {
      markSent(file, entry, urlOf(entry));
      unmarked.delete(entry);
    }
  };
  const outcome = (of = entries) => of.flatMap((entry) => done.get(entry) ?? []);
  const urlThere = (entry: Entry) => alreadySaid(threads, comments.get(entry)?.body ?? entry.body)?.url;
  const there = entries.filter(urlThere);
  const fresh = new Map([...comments].filter(([entry]) => !there.includes(entry)).map(([entry, it]) => [it, entry]));
  const asks = verdict === "request changes";
  // Given already, by a run whose answer was lost, unless that was of older code.
  const own = verdict === "comment" ? undefined : code.verdict(pull);
  const stands = own?.verdict === verdict && (own.of ?? pull.head) === pull.head && !(own.lapses && fresh.size);
  let isGiven = verdict === "comment" || stands;
  if (asks && !isGiven && !fresh.size)
    throw new Refused("asking for changes takes a comment saying which: nothing here is left to post as one");
  const verdicts = { comment: [], approve: ["approved"], "request changes": ["changes requested"] }[verdict];
  const settled: string[] = [];

  try {
    sent(there, urlThere);
    const why = fresh.size ? code.blocked(pull) : undefined;
    if (why) throw new Refused(why);
    // Replies first and the verdict last, so what a failure leaves is always what the same command would send.
    for (const entry of entries.filter(isLeft)) {
      if (entry.kind !== "reply") continue;
      const thread = threadAt(threads, entry.thread);
      if (!thread) throw new Refused(`${entry.number}: no thread at ${entry.thread}`);
      const url = code.reply(pull, thread, entry.body);
      sent([entry], () => url);
    }
    if (fresh.size || !isGiven)
      code.review(pull, [...fresh.keys()], isGiven ? "comment" : verdict, (out, url, isWithVerdict) => {
        isGiven ||= isWithVerdict === true;
        // Marked before anything else can fail, then again once the host says where each one is.
        const went = out.flatMap((comment) => fresh.get(comment) ?? []);
        sent(went, () => url);
        if (url) return;
        threads = attempt(() => code.threads(pull)).got ?? threads;
        sent(went, urlThere);
      });
    isGiven = true;
    for (const url of resolves) {
      const { got, refused } = attempt(() => settle(found, threads, url));
      settled.push(got ?? `not resolved: ${refused?.message}`);
      if (got) dropResolve(file, url);
    }
  } catch (error) {
    // The system's own, a file it can't read or write: what went out has to be said all the same.
    if (!(error instanceof Refused) && codeOf(error) === undefined) throw error;
    const why = error instanceof Refused ? error.message : `couldn't mark it in the file: ${whyOf(error)}`;
    const marked = outcome(entries.filter((entry) => !unmarked.has(entry)));
    const went =
      [
        ...(marked.length ? [`sent, and marked in the file:\n${marked.join("\n")}`] : []),
        ...(unmarked.size
          ? [
              `sent, and not marked yet:\n${outcome([...unmarked]).join("\n")}\nThe same command again marks those, and never sends them twice`,
            ]
          : []),
        ...(isGiven ? verdicts : []),
        ...settled,
      ].join("\n") || "nothing was sent";
    const numbers = entries.filter(isLeft).map(({ number }) => number);
    const left = [...numbers, ...(isGiven ? [] : [asks ? "the request for changes" : "the approval"])].join(", ");
    // With no comment left there's nothing to ask for changes with.
    const next =
      asks && !numbers.length
        ? `The comments are in, so look on ${pull.url} and ask for changes there`
        : "The same command again sends only those";
    throw new Refused(`${why}\n\n${went}${left && `\nnot sent: ${left}. ${next}`}`);
  }

  return [`posted on ${pull.url}`, ...outcome(), ...verdicts, ...settled].join("\n") + tidied(cwd, file);
}

/** Resolves a thread the file says is settled. */
function settle({ code, pull }: Found, threads: Thread[], url: string): string {
  const thread = threadAt(threads, url);
  if (!thread) throw new Refused(`no thread at ${url}`);
  return resolveOwn(code, pull, thread);
}

const RESOLVE = /^resolve: <?([^\s>]+)>?\s*$/;

const change = (file: string, edit: (lines: string[]) => string[]) =>
  writeWhole(file, edit(readText(file).split("\n")).join("\n"));

/** Drops the line that asked for a thread to be resolved, now it is; one that can't be keeps its line. */
const dropResolve = (file: string, url: string): void =>
  change(file, (lines) => {
    const own = plain(lines);
    return lines.filter((_, i) => RESOLVE.exec(own[i] ?? "")?.[1] !== url);
  });

/** Marks an entry as posted under its heading, and drops a reply once it's sent. */
function markSent(file: string, { number }: Entry, url?: string): void {
  const posted = `posted: ${localDay()}${url ? ` ${url}` : ""}`;
  change(file, (lines) => {
    // Found afresh, since each mark moves the lines below it.
    const entry = entriesIn(lines).find((each) => each.number === number);
    const at = entry?.at ?? lines.findIndex((line) => line.startsWith(`## ${number}. `));
    const next = lines.findIndex((line, i) => i > at && line.startsWith("## "));
    const end = entry?.end ?? (next < 0 ? lines.length : next);
    let own = lines.slice(at, end);
    const draft = plain(own).findIndex((line) => /^Reply draft:(?: |\s*$)/.test(line));
    // The next one in that thread is a new one to walk through.
    if (entry?.kind === "reply" && draft >= 0)
      own = [
        ...own
          .slice(0, draft)
          .filter((line) => !line.startsWith("walked: "))
          .join("\n")
          .trimEnd()
          .split("\n"),
        "",
      ];
    const keyed = plain(own);
    const today = keyed.indexOf(`posted: ${localDay()}`);
    if (today >= 0) own[today] = posted;
    else if (!keyed.some((line) => line.startsWith("posted: "))) {
      const keys = keyed.findLastIndex((line) => /^(?:proof|possibly withdraw|walked|reply to|linked): /.test(line));
      own.splice(keys < 0 ? 1 : keys + 1, 0, ...(keys < 0 ? ["", posted] : [posted]));
    }
    return [...lines.slice(0, at), ...own, ...lines.slice(end)];
  });
}

/** Removes the review's copy of the code, done with now. */
function tidied(cwd: string, file: string): string {
  const kept = removeCode(cwd, basename(file, ".md"));
  return kept.length ? `\n${kept.join("\n")}` : "";
}
