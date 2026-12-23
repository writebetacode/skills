// What `wbc` does with a comment you've posted on a pull request, the same on each host.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Hosted, type HostName, hosted, NOTE } from "../hosts/hosts.ts";

const MARK = "<!-- review:4 -->\n";
const handed = (call = "") => JSON.parse(call.slice(call.indexOf("\n")).trim());
/** A call's method and the route it went to. */
const went = (call = "") => {
  const [, method = "", route = ""] =
    /--method (\w+) .*?((?:repos\/acme\/shop|projects\/acme%2Fshop)\/\S+)/.exec(call.split("\n")[0] ?? "") ?? [];
  return `${method} ${route.replace(/^(?:repos\/acme\/shop|projects\/acme%2Fshop)\//, "")}`;
};

type Said = { id: number; body: string; by?: "eval-user" | "dana" };
/**
 * The saved threads, with a finding of yours on a line, whose first note carries a review's mark, `replies` after it,
 * and a general comment of yours. On GitHub, a review's own words of yours too.
 */
export function posted(w: Hosted, { replies = [], cut = false }: { replies?: Said[]; cut?: boolean } = {}) {
  const at = "2026-12-16T09:00:00Z";
  const notes: Said[] = [{ id: 9010, body: `${MARK}issue (blocking): Is \`total\` ever None?` }, ...replies];
  const read = (file: string) =>
    JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers", w.host, file), "utf8"));
  if (w.host === "github") {
    const all = read("threads.json");
    const pull = all[0].data.repository.pullRequest;
    const asNode = (kind: string, { id, body, by = "eval-user" }: Said) => ({
      author: { login: by },
      body,
      url: `${w.url}#${kind}${id}`,
      createdAt: at,
    });
    pull.reviewThreads.nodes.push({
      ...{ id: "PRRT_3", isResolved: false, isOutdated: false, path: "shop.py", line: 1, originalLine: 1 },
      comments: {
        totalCount: notes.length + (cut ? 100 : 0),
        nodes: notes.map((note) => asNode("discussion_r", note)),
      },
    });
    pull.comments.nodes.push(asNode("issuecomment-", { id: 8010, body: "Friday works." }));
    pull.reviews.nodes.push(asNode("pullrequestreview-", { id: 7010, body: "Two things to settle." }));
    w.answer("gh", "api graphql *reviewThreads*", all);
    w.answer("gh", "api --method P* *repos/acme/shop/*", {});
    w.answer("gh", "api --method DELETE *repos/acme/shop/*", "");
  } else {
    const all = read("discussions.json");
    const asNote = ({ id, body, by = "eval-user" }: Said) => ({
      ...{ id, type: "DiffNote", body, author: { id: by === "dana" ? 2 : 1, username: by }, created_at: at },
      ...{ system: false, resolvable: true, resolved: false },
    });
    all.push(
      { id: "aa11", individual_note: false, notes: notes.map(asNote) },
      {
        id: "bb22",
        individual_note: true,
        notes: [{ ...asNote({ id: 8010, body: "Friday works." }), resolvable: false }],
      },
    );
    w.answer("glab", "api */merge_requests/7/discussions[?]*", all);
    w.answer("glab", "api --method PUT */merge_requests/7/notes/* *", {});
    w.answer("glab", "api --method DELETE */merge_requests/7/notes/* *", "");
  }
  const kinds = { github: ["#discussion_r", "#issuecomment-"], gitlab: ["#note_", "#note_"] }[w.host];
  return { finding: `${w.url}${kinds[0]}9010`, general: `${w.url}${kinds[1]}8010`, reply: `${w.url}${kinds[0]}9012` };
}

export function commentTests(host: HostName) {
  const says = (w: Hosted, args: string[]) => {
    const { status, stdout, stderr } = w.wbc(args);
    assert.equal(status, 0, stderr);
    return stdout.trimEnd();
  };
  const refuses = (w: Hosted, args: string[], why: RegExp, status = 1) => {
    const said = w.wbc(args);
    assert.equal(said.status, status, said.stdout);
    assert.match(said.stderr, why);
    return said.stderr;
  };
  const isGithub = host === "github";
  const dana = { id: 9011, body: "It can be, for a guest.", by: "dana" as const };
  const you = { id: 9012, body: "Noted, thanks.", by: "eval-user" as const };

  test(`${host}: a comment of yours is reworded in place, its finding's mark kept, and what it said is told`, () => {
    const w = hosted(host);
    const { finding, general, reply } = posted(w, { replies: [dana, you] });
    const file = w.file("new.md", "question (non-blocking): Can `total` be None?\n\nFor a guest, say.\n");
    const said = says(w, ["comment", "edit", finding, "--body-file", file]);
    assert.equal(said, `edited ${finding}\nit said:\n  issue (blocking): Is \`total\` ever None?`);
    const [call, ...others] = w.writes();
    assert.deepEqual(others, []);
    assert.equal(went(call), isGithub ? "PATCH pulls/comments/9010" : "PUT merge_requests/7/notes/9010");
    assert.deepEqual(handed(call), {
      body: `${MARK}question (non-blocking): Can \`total\` be None?\n\nFor a guest, say.`,
    });

    // A text that has the mark already gets no second one.
    says(w, ["comment", "edit", finding, "--body-file", w.file("marked.md", `${MARK}Is it?\n`)]);
    assert.deepEqual(handed(w.writes().at(-1)), { body: `${MARK}Is it?` });
    // One in a thread, and one on the pull request as a whole.
    says(w, ["comment", "edit", reply, "--body-file", file]);
    assert.equal(went(w.writes().at(-1)), isGithub ? "PATCH pulls/comments/9012" : "PUT merge_requests/7/notes/9012");
    says(w, ["comment", "edit", general, "--body-file", file]);
    assert.equal(went(w.writes().at(-1)), isGithub ? "PATCH issues/comments/8010" : "PUT merge_requests/7/notes/8010");
    assert.doesNotMatch(w.writes().at(-1) ?? "", /review:/);
  });

  test(`${host}: a comment that says it already, or with nothing new to say, is left as it is`, () => {
    const w = hosted(host);
    const { finding } = posted(w);
    const same = w.file("same.md", "issue (blocking): Is `total` ever None?  \n");
    assert.match(says(w, ["comment", "edit", finding, "--body-file", same]), /nothing to change: it says that already/);
    refuses(w, ["comment", "edit", finding, "--body-file", w.file("none.md", "\n")], /is empty/);
    refuses(w, ["comment", "edit", finding], /needs a --body-file/, 2);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a comment of yours is deleted, and what it said is told`, () => {
    const w = hosted(host);
    const { finding, general } = posted(w, { replies: [you] });
    // Your own words after it are no one's reply.
    assert.equal(
      says(w, ["comment", "delete", finding]),
      `deleted ${finding}\nit said:\n  issue (blocking): Is \`total\` ever None?`,
    );
    assert.equal(says(w, ["comment", "delete", general]), `deleted ${general}\nit said:\n  Friday works.`);
    assert.deepEqual(
      w.writes().map(went),
      isGithub
        ? ["DELETE pulls/comments/9010", "DELETE issues/comments/8010"]
        : ["DELETE merge_requests/7/notes/9010", "DELETE merge_requests/7/notes/8010"],
    );
  });

  test(`${host}: a comment someone replied to is deleted only once told to, knowing who`, () => {
    const w = hosted(host);
    const { finding, reply } = posted(w, { replies: [dana, you] });
    const said = refuses(w, ["comment", "delete", finding], /not deleted: others have replied after it/);
    assert.match(said, /- dana, 2026-12-16T09:00:00Z:\n {2}It can be, for a guest\./);
    assert.doesNotMatch(said, /Noted, thanks/);
    assert.match(said, /`wbc thread reply .*`[\s\S]*--leave-replies/);
    assert.deepEqual(w.writes(), []);
    // What was said before a comment is no reply to it.
    says(w, ["comment", "delete", reply]);
    says(w, ["comment", "delete", finding, "--leave-replies"]);
    assert.equal(w.writes().length, 2);
  });

  test(`${host}: a comment that isn't yours is never edited or deleted`, () => {
    const w = hosted(host);
    posted(w);
    const file = w.file("new.md", "Something else.\n");
    for (const link of [w.url + NOTE[host].dana, w.url + NOTE[host].general]) {
      refuses(w, ["comment", "edit", link, "--body-file", file], /is dana's, and only your own can be changed/);
      refuses(w, ["comment", "delete", link, "--leave-replies"], /is dana's, and only your own can be changed/);
    }
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a link to no comment is said, and changes nothing`, () => {
    const w = hosted(host);
    const { finding } = posted(w);
    refuses(w, ["comment", "delete", finding.replace("9010", "9999")], /no comment at .*`wbc pr threads 7` lists them/);
    refuses(w, ["comment", "delete", w.url], /isn't a link to a comment/, 2);
    refuses(w, ["comment", "delete", "9010"], /isn't a link to a comment/, 2);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: the threads show the link of each comment of yours in them`, () => {
    const w = hosted(host);
    const { reply } = posted(w, { replies: [dana, you] });
    const said = says(w, ["pr", "threads"]);
    assert.ok(said.includes(`- you (eval-user), 2026-12-16T09:00:00Z, ${reply}:\n  Noted, thanks.`), said);
    assert.match(said, /- dana, 2026-12-16T09:00:00Z:\n/);
  });
}
