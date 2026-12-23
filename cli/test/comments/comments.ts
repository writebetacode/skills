// What `wbc` does with a comment you've posted, on a pull request or a ticket, the same wherever it is.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Hosted, type HostName, hosted, NOTE } from "../hosts/hosts.ts";
import { type Tracked, type TrackerName, tracked } from "../tickets/trackers.ts";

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

const says = (w: Pick<Hosted, "wbc">, args: string[]) => {
  const { status, stdout, stderr } = w.wbc(args);
  assert.equal(status, 0, stderr);
  return stdout.trimEnd();
};
const refuses = (w: Pick<Hosted, "wbc">, args: string[], why: RegExp, status = 1) => {
  const said = w.wbc(args);
  assert.equal(said.status, status, said.stdout);
  assert.match(said.stderr, why);
  return said.stderr;
};

export function commentTests(host: HostName) {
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
    const said = refuses(w, ["comment", "delete", finding], /not deleted: others have written after it/);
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

/** A ticket's comments: Dana's, yours after it, and whoever's after that. */
export function commented(w: Tracked, { after = [], more = {} }: { after?: Said[]; more?: object } = {}) {
  const read = (file: string) =>
    JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers", w.tracker, file), "utf8"));
  const notes: Said[] = [{ id: 8001, body: "Seen on mobile too.", by: "dana" }, { id: 8002, body: "On it." }, ...after];
  /** From now on, or the next time alone. */
  const has = (all: Said[], once = false) => {
    const code = once ? "0 once" : 0;
    if (w.tracker === "github") {
      const comments = all.map(({ id, body, by = "eval-user" }) => ({
        ...{ author: { login: by }, body, createdAt: `2026-12-15T1${id % 10}:00:00Z` },
        url: `${w.url42}#issuecomment-${id}`,
      }));
      w.answer("gh", "issue view 42 *", { ...read("issue.json"), comments }, code);
    } else if (w.tracker === "gitlab") {
      const asNote = ({ id, body, by = "eval-user" }: Said) => ({
        ...{ id, type: null, body, system: false, author: { username: by } },
        created_at: `2026-12-15T1${id % 10}:00:00.000Z`,
      });
      const [first, ...rest] = all;
      const threads = [
        { id: "t2", individual_note: false, notes: rest.map(asNote) },
        { id: "t1", individual_note: true, notes: first ? [asNote(first)] : [] },
      ];
      w.answer("glab", "api projects/acme%2Fshop/issues/42/discussions[?]*", threads, code);
    } else {
      const json = read("workitem.json");
      json.fields.comment.comments = all.map(({ id, body, by = "eval-user" }) => ({
        ...{ id: `${id}`, created: `2026-12-15T1${id % 10}:00:00.000+0000` },
        author:
          by === "dana" ? { displayName: "Dana" } : { displayName: "Eval User", emailAddress: "eval@example.com" },
        body: { type: "doc", version: 1, content: [{ type: "paragraph", content: [{ type: "text", text: body }] }] },
        ...(id === 8002 ? more : {}),
      }));
      w.answer("acli", "jira workitem view SHOP-42 *", json, code);
    }
  };
  has(notes);
  if (w.tracker === "github") {
    w.answer("gh", "api --method PATCH *repos/acme/shop/issues/comments/*", {});
    w.answer("gh", "api --method DELETE *repos/acme/shop/issues/comments/*", "");
  } else if (w.tracker === "gitlab") {
    w.answer("glab", "api --method PUT *issues/42/notes/* *", {});
    w.answer("glab", "api --method DELETE *issues/42/notes/* *", "");
  } else for (const verb of ["update", "delete"]) w.answer("acli", `jira workitem comment ${verb} *`, "✓ Done\n");
  const end = { github: "#issuecomment-", gitlab: "#note_", jira: "?focusedCommentId=" }[w.tracker];
  const link = (id: number) => `${w.url42}${end}${id}`;
  return { dana: link(8001), you: link(8002), link, has, notes };
}

export function ticketCommentTests(tracker: TrackerName) {
  const dana = { id: 8003, body: "Any news?", by: "dana" as const };

  test(`${tracker}: a ticket's comments each show their link`, () => {
    const w = tracked(tracker);
    const { dana: hers, you } = commented(w);
    const said = says(w, ["ticket", "view", w.key(42), "--comments"]);
    assert.match(said, /comments:\n- [Dd]ana, 2026-12-15T11:00:00\S*, (\S+):\n {2}Seen on mobile too\.\n- you \(/);
    assert.ok(said.includes(`, ${hers}:\n`) && said.includes(`, ${you}:\n  On it.`), said);
  });

  test(`${tracker}: a comment of yours on a ticket is reworded in place`, () => {
    const w = tracked(tracker);
    const { you } = commented(w);
    const file = w.file("new.md", "Fixed in `cart.py`.\n");
    assert.equal(says(w, ["comment", "edit", you, "--body-file", file]), `edited ${you}\nit said:\n  On it.`);
    const [call = "", ...others] = w.writes();
    assert.deepEqual(others, []);
    const how = {
      github: /--method PATCH .*repos\/acme\/shop\/issues\/comments\/8002 .*\n +\{"body":"Fixed in `cart\.py`\."\}/,
      gitlab: /--method PUT .*issues\/42\/notes\/8002 .*\n +\{"body":"Fixed in `cart\.py`\."\}/,
      jira: /workitem comment update --key SHOP-42 --id 8002 --body-adf \S+\n +\{"type":"doc".*"text":"cart\.py","marks":\[\{"type":"code"\}\]/,
    }[tracker];
    assert.match(call, how);
    const same = w.file("same.md", "On it.\n");
    assert.match(says(w, ["comment", "edit", you, "--body-file", same]), /nothing to change: it says that already/);
    assert.equal(w.writes().length, 1);
  });

  test(`${tracker}: a comment of yours on a ticket is deleted, and nobody else's is touched`, () => {
    const w = tracked(tracker);
    const { dana: hers, you, has, notes } = commented(w);
    // Read once with it there, then as it is once it's gone.
    has(notes.slice(0, 1));
    has(notes, true);
    if (tracker !== "gitlab") has(notes, true);
    assert.equal(says(w, ["comment", "delete", you]), `deleted ${you}\nit said:\n  On it.`);
    const how = {
      github: /--method DELETE .*repos\/acme\/shop\/issues\/comments\/8002$/,
      gitlab: /--method DELETE .*issues\/42\/notes\/8002 /,
      jira: /workitem comment delete --key SHOP-42 --id 8002$/,
    }[tracker];
    assert.match(w.writes()[0]?.split("\n")[0] ?? "", how);
    refuses(w, ["comment", "delete", hers], /is [Dd]ana's, and only your own can be changed/);
    refuses(w, ["comment", "edit", hers, "--body-file", w.file("n.md", "Mine\n")], /is [Dd]ana's/);
    refuses(w, ["comment", "delete", you], /no comment at .*`wbc ticket view .* --comments` lists them/);
    assert.equal(w.writes().length, 1);
  });

  // GitHub's issues have no threads to reply in.
  if (tracker !== "github")
    test(`${tracker}: a comment on a ticket that may have been replied to is deleted only once told to`, () => {
      const w = tracked(tracker);
      const { you, has, notes } = commented(w, { after: [dana] });
      const said = refuses(w, ["comment", "delete", you], /not deleted: others have written after it/);
      assert.match(said, /- [Dd]ana, 2026-12-15T13:00:00\S*:\n {2}Any news\?/);
      assert.match(said, /`wbc ticket comment \S+ --body-file <file>`/);
      assert.deepEqual(w.writes(), []);
      has(notes.slice(0, 1));
      has(notes, true);
      if (tracker !== "gitlab") has(notes, true);
      says(w, ["comment", "delete", you, "--leave-replies"]);
      assert.equal(w.writes().length, 1);
    });
}
