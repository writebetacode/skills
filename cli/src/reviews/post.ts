import { existsSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { linked } from "../hosts/pick.ts";
import type { Comment, Thread, Verdict } from "../hosts/types.ts";
import { type Found, fetchPull, pullHere } from "../pulls/pull.ts";
import { alreadySaid, resolveOwn, threadAt } from "../pulls/thread.ts";
import { ask, git, Refused, writeWhole } from "../shell.ts";
import { localDay } from "../vault/check.ts";
import { inCode } from "../vault/edit.ts";
import { readNote } from "../vault/files.ts";
import { hunksOf, placeOf } from "./diff.ts";
import { type Entry, entriesIn, MARK } from "./entries.ts";
import { removeCode } from "./file.ts";

type Review = { file: string; found: Found; entries: Entry[]; comments: Map<Entry, Comment>; moved?: string };

/** A review's file with its pull request, and each entry as it would post. */
function read(cwd: string, given: string): Review {
  const file = resolve(cwd, given);
  if (!existsSync(file)) throw new Refused(`no such review file: ${given}`);
  const lines = readFileSync(file, "utf8").split("\n");
  const [, url] = /^# \[[^\]]*\]\(<?([^)>]+)>?\)/.exec(lines.find((line) => line.startsWith("# ")) ?? "") ?? [];
  if (!url || linked(url)?.kind !== "pull")
    throw new Refused(`${basename(file)}: its first heading links no pull request: # [PR #7](<url>): <title>`);
  const entries = entriesIn(lines);
  const found = pullHere(cwd, url);
  const { code, pull } = found;
  const { base } = fetchPull(cwd, found);
  const at = readNote(file).properties.reviewed_at?.[0] ?? "";
  const isKnown = at !== "" && git(["cat-file", "-e", `${at}^{commit}`], cwd).code === 0;
  const seen = isKnown ? ask(["rev-parse", `${at}^{commit}`], cwd) : "";
  const hunks = hunksOf(cwd, base, pull.head);
  const comments = new Map<Entry, Comment>();
  for (const entry of entries) {
    if (entry.kind !== "comment") continue;
    const { path, from, to, body } = entry;
    const place = placeOf(hunks, path, from, to);
    const lines = from === to ? `${from}` : `${from}-${to}`;
    // A host refuses a comment outside the diff, so there it goes on the pull request, linking its lines.
    const link = `\n\nOn [${path}:${lines}](${code.link(pull, path, from, to)}).`;
    comments.set(entry, place ? { place, body } : { body: body + link });
  }
  return { file, found, entries, comments, ...(seen === pull.head ? {} : { moved: at }) };
}

/** What a post would send, entry by entry, each word for word. */
export function listReview(cwd: string, given: string): string {
  const { found, entries, comments, moved } = read(cwd, given);
  const { pull } = found;
  const left = entries.filter(({ walked }) => !walked).length;
  const count = entries.length
    ? `${entries.length} would post on ${pull.url}, ${left ? `${left} not walked yet` : "all walked"}`
    : `nothing would post on ${pull.url}`;
  const old =
    moved === undefined
      ? []
      : [
          `${pull.name} is at ${pull.head} now, and this review at ${moved || "no commit"}: review it again before posting`,
        ];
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
  return [[count, ...old].join("\n"), ...shown].join("\n\n");
}

/**
 * Posts what `listReview` shows and nothing else, marking each entry in the file as it goes out, so running it again
 * after a failure sends only what's left. What's on the pull request already, from a run that stopped before it could
 * say so, is marked and not sent twice.
 */
export function postReview(cwd: string, given: string, verdict: Verdict): string {
  const { file, found, entries, comments, moved } = read(cwd, given);
  const { code, pull } = found;
  if (moved !== undefined)
    throw new Refused(
      `${pull.name} is at ${pull.head} now, and this review at ${moved || "no commit"}: review it again before posting`,
    );
  const resolves = plain(readFileSync(file, "utf8").split("\n")).flatMap((line) => RESOLVE.exec(line)?.[1] ?? []);
  if (!entries.length && !resolves.length && verdict === "comment")
    return `nothing to post on ${pull.url}${tidied(cwd, file)}`;

  let threads = code.threads(pull);
  const done = new Map<Entry, string>();
  const isLeft = (entry: Entry) => !done.has(entry);
  const sent = (entry: Entry, url?: string) => {
    markSent(file, entry, url);
    done.set(entry, `- ${entry.number}${url ? `: ${url}` : ""}`);
  };
  const outcome = () => entries.flatMap((entry) => done.get(entry) ?? []);
  for (const entry of entries) {
    const there = alreadySaid(threads, comments.get(entry)?.body ?? entry.body);
    if (there) sent(entry, there.url);
  }
  const fresh = new Map([...comments].filter(([entry]) => isLeft(entry)).map(([entry, it]) => [it, entry]));
  // Comments there already took the request for changes with them.
  const asks = verdict === "request changes";
  if (asks && !comments.size)
    throw new Refused("asking for changes takes a comment saying which: nothing here is left to post as one");
  let isGiven = verdict === "comment" || (asks && !fresh.size);

  try {
    const why = fresh.size ? code.blocked(pull) : undefined;
    if (why) throw new Refused(why);
    // Replies first and the verdict last, so what a failure leaves is always what the same command would send.
    for (const entry of entries.filter(isLeft)) {
      if (entry.kind !== "reply") continue;
      const thread = threadAt(threads, entry.thread);
      if (!thread) throw new Refused(`${entry.number}: no thread at ${entry.thread}`);
      sent(entry, code.reply(pull, thread, entry.body));
    }
    if (fresh.size || !isGiven)
      code.review(pull, [...fresh.keys()], verdict, (out, url) => {
        // Marked before anything else can fail, then again once the host says where each one is.
        const went = out.flatMap((comment) => fresh.get(comment) ?? []);
        for (const entry of went) sent(entry, url);
        if (!url) threads = tried(() => code.threads(pull)) ?? threads;
        for (const entry of went) sent(entry, url ?? alreadySaid(threads, comments.get(entry)?.body ?? "")?.url);
      });
    isGiven = true;
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    const went = done.size ? `sent, and marked in the file:\n${outcome().join("\n")}` : "nothing was sent";
    const numbers = entries.filter(isLeft).map(({ number }) => number);
    const left = [...numbers, ...(isGiven ? [] : [asks ? "the request for changes" : "the approval"])].join(", ");
    throw new Refused(
      `${error.message}\n\n${went}${left && `\nnot sent: ${left}. The same command again sends only those`}`,
    );
  }

  const verdicts = { comment: [], approve: ["approved"], "request changes": ["changes requested"] }[verdict];
  const settled = resolves.map((url) => settle(file, found, threads, url));
  return [`posted on ${pull.url}`, ...outcome(), ...verdicts, ...settled].join("\n") + tidied(cwd, file);
}

function tried<T>(what: () => T): T | undefined {
  try {
    return what();
  } catch (error) {
    if (error instanceof Refused) return undefined;
    throw error;
  }
}

/** Resolves a thread the file says is settled, its line then gone; one that can't be stays, with why. */
function settle(file: string, { code, pull }: Found, threads: Thread[], url: string): string {
  const thread = threadAt(threads, url);
  if (!thread) return `not resolved: no thread at ${url}`;
  try {
    const said = resolveOwn(code, pull, thread);
    change(file, (lines) => {
      const own = plain(lines);
      return lines.filter((_, i) => RESOLVE.exec(own[i] ?? "")?.[1] !== url);
    });
    return said;
  } catch (error) {
    if (error instanceof Refused) return `not resolved: ${error.message}`;
    throw error;
  }
}

const RESOLVE = /^resolve: <?([^\s>]+)>?\s*$/;

/** The lines, those inside a code block blank: a finding's test can hold one that reads as a key of the file's own. */
function plain(lines: string[]): string[] {
  const code = inCode(lines);
  return lines.map((line, i) => (code[i] ? "" : line));
}

const change = (file: string, edit: (lines: string[]) => string[]) =>
  writeWhole(file, edit(readFileSync(file, "utf8").split("\n")).join("\n"));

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
    const draft = plain(own).findIndex((line) => line.startsWith("Reply draft: "));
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
