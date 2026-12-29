// What `wbc` does with a pull request's review and threads, the same on each host.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { localDay } from "../../src/when.ts";
import { whileHeld } from "../held.ts";
import { type Hosted, type HostName, hosted, NOTE } from "../hosts/hosts.ts";
import { ranIn } from "../world.ts";

const TODAY = localDay();
const handed = (call = "") => JSON.parse(call.slice(call.indexOf("\n")).trim());
const COMMENT = `<!-- review:1 -->
issue (blocking): Could a guest's cart be saved too?

A guest has no user id, so \`save\` keeps them all under \`None\`.

\`\`\`python
save(None, ["tea"])
\`\`\``;

/** A review's file: a comment on a changed line, one on lines the diff lacks, a reply to Dana and one in your thread. */
export function reviewed(w: Hosted, more = "") {
  const note = NOTE[w.host];
  const file = "reviews/shop/active/shop-7.md";
  w.write(
    file,
    `---
type: review
status: active
reviewed_at: ${w.head()}
---

# [PR #7](${w.url}): feat: Save carts for later

Goal: Keep carts.

## 1. issue (blocking): saved.py:4-5

proof: CONFIRMED: ran it, two guests shared a cart
possibly withdraw: guests may be out of scope
walked: 2026-12-20

The ask: Could a guest's cart
be saved too?

A guest has no user id, so \`save\` keeps them all under \`None\`.

Example:

\`\`\`python
save(None, ["tea"])
\`\`\`

## 2. question (non-blocking): README.md:40

The ask: Should this be in the README?

## 3. question (non-blocking): saved.py:5

reply to: ${w.url}${note.dana}

Thread: Dana asked about guests.

Reply draft: Guests are next, in #143.

They'll share this code.

## 4. issue (non-blocking): saved.py:1

posted: 2026-12-15 ${w.url}${note.own}

Thread: Fixed at the head.

Nothing to add: it's fixed

## 5. issue (non-blocking): saved.py:1

linked: ${w.url}${note.dana}

The ask: Never posted.
${more}
## Resolved

### 6. issue (non-blocking): saved.py:1 (thread resolved)

posted: 2026-12-15 ${w.url}${note.own}

## My notes

Mine: \`## 9. issue (blocking): x:1\`

## 9. issue (blocking): saved.py:1

The ask: Never posted either.
`,
    w.vault,
  );
  return join(w.vault, file);
}

export function reviewTests(host: HostName) {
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
  const note = NOTE[host];
  /** Every call a post makes goes through, and each comment is on the pull request after. */
  const takes = (w: Hosted) => {
    if (host === "github") {
      w.answer("gh", "api --method POST *pulls/7/reviews *", { id: 1 });
      w.answer("gh", "pr comment 7 *", `${w.url}#issuecomment-8100\n`);
      w.answer("gh", "api --method POST *pulls/7/comments/*/replies *", { html_url: `${w.url}#discussion_r9100` });
      w.answer("gh", "api graphql *resolveReviewThread*", { data: {} });
    } else {
      w.answer("glab", "api */draft_notes[?]*", []);
      w.answer("glab", "api --method POST */draft_notes *", { id: 51 });
      w.answer("glab", "api --method POST */draft_notes/bulk_publish *", "");
      w.answer("glab", "api --method POST */approve *", {});
      w.answer("glab", "api --method DELETE */draft_notes/51 *", "");
      w.answer("glab", "api --method POST */discussions/6a9c1750b37d513a43987b574953fceb50b03ce7/notes *", {
        id: 9100,
      });
      w.answer("glab", "api --method PUT */discussions/* *", {});
    }
  };
  const link = (w: Hosted, lines: string) =>
    host === "github"
      ? `https://github.com/acme/shop/blob/${w.head()}/README.md#L${lines}`
      : `https://gitlab.com/acme/shop/-/blob/${w.head()}/README.md#L${lines}`;

  test(`${host}: a review's list shows each entry as it would post, and posts nothing`, () => {
    const w = hosted(host);
    const file = reviewed(w);
    const list = says(w, ["review", "list", file]);
    assert.equal(
      list,
      `3 would post on ${w.url}, 2 not walked yet

=== 1 of 3: issue (blocking): saved.py:4-5
a comment on that line, walked
possibly withdraw: guests may be out of scope

${COMMENT.replace("<!-- review:1 -->\n", "")}

=== 2 of 3: question (non-blocking): README.md:40
a general comment, its line being outside the diff

question (non-blocking): Should this be in the README?

On [README.md:40](${link(w, "40")}).

=== 3 of 3: question (non-blocking): saved.py:5
a reply in ${w.url}${note.dana}

Guests are next, in #143.

They'll share this code.`,
    );
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a post sends exactly what the list showed, as plain comments, and marks each`, () => {
    const w = hosted(host);
    takes(w);
    const file = reviewed(w);
    const said = says(w, ["review", "post", file]);
    const writes = w.writes();
    const general = `<!-- review:2 -->\nquestion (non-blocking): Should this be in the README?\n\nOn [README.md:40](${link(w, "40")}).`;
    const reply = "<!-- review:3 -->\nGuests are next, in #143.\n\nThey'll share this code.";
    if (host === "github") {
      const [answer, comment = "", review] = writes;
      assert.equal(writes.length, 3);
      assert.deepEqual(handed(review), {
        commit_id: w.head(),
        event: "COMMENT",
        comments: [{ path: "saved.py", start_line: 4, start_side: "RIGHT", line: 5, side: "RIGHT", body: COMMENT }],
      });
      assert.equal(comment.split("\n").slice(1).join("\n").replaceAll(/^ {4}/gm, ""), general);
      assert.deepEqual(handed(answer), { body: reply });
    } else {
      const [answer, first, second, publish] = writes;
      assert.equal(writes.length, 4);
      const code = (line: number) => `${createHash("sha1").update("saved.py").digest("hex")}_0_${line}`;
      assert.deepEqual(handed(first), {
        note: COMMENT,
        position: {
          base_sha: "aaa",
          start_sha: "bbb",
          head_sha: "ccc",
          position_type: "text",
          old_path: "saved.py",
          new_path: "saved.py",
          new_line: 5,
          line_range: {
            start: { line_code: code(4), type: "new", new_line: 4 },
            end: { line_code: code(5), type: "new", new_line: 5 },
          },
        },
      });
      assert.deepEqual(handed(second), { note: general });
      assert.match(publish ?? "", /bulk_publish/);
      assert.deepEqual(handed(publish), {});
      assert.deepEqual(handed(answer), { body: reply });
    }
    assert.match(said, new RegExp(`^posted on ${w.url}\n- 1`));
    const text = readFileSync(file, "utf8");
    assert.match(text, new RegExp(`walked: 2026-12-20\nposted: ${TODAY}\\b`));
    assert.match(text, new RegExp(`## 2\\. .*\n\nposted: ${TODAY}`));
    assert.match(
      text,
      new RegExp(`reply to: .*\nposted: ${TODAY} ${w.url}#\\w+_r?9100\n\nThread: Dana asked about guests\\.\n\n## 4`),
    );
    assert.match(
      text,
      /## My notes\n\nMine: `## 9\. issue \(blocking\): x:1`\n\n## 9\. [^\n]*\n\nThe ask: Never posted either\.\n$/,
    );
    assert.match(says(w, ["review", "post", file]), /^nothing to post/);
    assert.equal(w.writes().length, writes.length);
  });

  test(`${host}: a review approves or asks for changes only when told to`, () => {
    const w = hosted(host);
    takes(w);
    const verdict = () => {
      const call = w.writes().find((each) => /pulls\/7\/reviews|\/approve |bulk_publish/.test(each));
      return host === "github"
        ? handed(call).event
        : `${call?.split(" ")[4]?.split("/").at(-1)} ${call?.split("\n")[1]?.trim()}`;
    };
    says(w, ["review", "post", reviewed(w), "--request-changes"]);
    assert.equal(
      verdict(),
      host === "github" ? "REQUEST_CHANGES" : 'bulk_publish {"reviewer_state":"requested_changes"}',
    );
    const bare = hosted(host);
    takes(bare);
    const file = reviewed(bare);
    bare.write(file, readFileSync(file, "utf8").replace(/## 1\.[\s\S]*(?=## 4\.)/, ""), "/");
    refuses(bare, ["review", "post", file, "--request-changes"], /takes a comment saying which: .* post as one\n$/);
    assert.deepEqual(bare.writes(), []);
    assert.match(says(bare, ["review", "post", file, "--approve"]), /\napproved/);
    const [approval] = bare.writes();
    assert.deepEqual(
      handed(approval),
      host === "github" ? { commit_id: bare.head(), event: "APPROVE", comments: [] } : { sha: bare.head() },
    );
    refuses(bare, ["review", "post", file, "--approve", "--request-changes"], /one or the other/, 2);
  });

  test(`${host}: a review the host refuses leaves nothing of it there, and the next post sends it whole`, () => {
    const w = hosted(host);
    takes(w);
    const refused = host === "github" ? "api --method POST *pulls/7/reviews *" : "api --method POST */bulk_publish *";
    w.answer(w.cli, refused, "HTTP 422: line must be part of the diff\n", "1 once" as "0 once");
    const file = reviewed(w);
    const left = host === "github" ? "- 2.*\\n- 3.*\\nnot sent: 1\\." : "- 3.*\\nnot sent: 1, 2\\.";
    refuses(w, ["review", "post", file], new RegExp(`line must be part of the diff[\\s\\S]*in the file:\\n${left}`));
    assert.match(readFileSync(file, "utf8"), /walked: 2026-12-20\n(?!posted)/);
    if (host === "gitlab")
      assert.equal(w.writes().filter((call) => /--method DELETE .*draft_notes\/51/.test(call)).length, 2);
    assert.match(says(w, ["review", "post", file]), /\n- 1/);
    assert.match(readFileSync(file, "utf8"), /walked: 2026-12-20\nposted: /);
  });

  const verdicts = (w: Hosted) =>
    w.writes().filter((call) => /"event":"(?!COMMENT)|\/approve |requested_changes/.test(call)).length;
  for (const flags of [[], ["--approve"], ["--request-changes"]])
    test(`${host}: a post${flags.map((flag) => ` with ${flag}`)} stopped halfway says what went, and again sends only the rest`, () => {
      const w = hosted(host);
      takes(w);
      const post = ["review", "post", reviewed(w), ...flags];
      const fails = (call: string) => w.answer(w.cli, call, "HTTP 502: try again\n", "1 once" as "0 once");
      fails(host === "github" ? "api --method POST */replies *" : "api --method POST */discussions/*/notes *");
      refuses(w, post, /HTTP 502[\s\S]*nothing was sent\nnot sent: 1, 2, 3[.,]/);
      assert.equal(verdicts(w), 0);
      fails(host === "github" ? "pr comment 7 *" : "api --method POST */draft_notes *");
      refuses(w, post, /HTTP 502[\s\S]*sent, and marked in the file:\n- 3: \S+9100\nnot sent: 1, 2[.,]/);
      assert.equal(verdicts(w), 0);
      const before = w.writes().length;
      assert.match(says(w, post), /^posted on \S+\n- 1.*\n- 2/);
      assert.equal(verdicts(w), flags.length);
      assert.doesNotMatch(w.writes().slice(before).join("\n"), /review:3 /);
    });

  test(`${host}: a review of a pull request merged since still goes on its lines`, () => {
    const w = hosted(host);
    takes(w);
    const [file, onto, head] = [reviewed(w), w.git(["rev-parse", "main"]), w.head()];
    w.git(["switch", "-q", "main"]);
    w.git(["merge", "-q", "--no-ff", "-m", "Merge", "feat/saved-carts"]);
    w.git(["push", "-q", "origin", "main"]);
    w.pull({ state: "merged", mergedAs: w.git(["rev-parse", "main"]), onto, head });
    assert.match(says(w, ["review", "list", file]), /saved\.py:4-5\na comment on that line/);
  });

  /** The review's first comment is there already, from a run that couldn't say so. */
  const landed = (w: Hosted) => {
    if (host === "github")
      w.answer("gh", "api graphql *reviewThreads*", [
        {
          data: {
            repository: {
              pullRequest: {
                reviewThreads: {
                  nodes: [
                    {
                      id: "T9",
                      isResolved: false,
                      path: "saved.py",
                      line: 5,
                      comments: {
                        nodes: [
                          {
                            author: { login: "eval-user" },
                            body: COMMENT.replaceAll("\n", "\r\n"),
                            url: `${w.url}#discussion_r1`,
                          },
                          { author: { login: "dana" }, body: "Hm", url: `${w.url}${note.dana}` },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      ]);
    else
      w.answer("glab", "api */discussions[?]*", [
        {
          id: "6a9c1750b37d513a43987b574953fceb50b03ce7",
          notes: [
            {
              id: 1,
              body: COMMENT.replaceAll("\n", "\r\n"),
              author: { username: "eval-user" },
              position: { new_path: "saved.py", new_line: 5 },
            },
            { id: 9001, body: "Hm", author: { username: "dana" } },
          ],
        },
      ]);
  };
  test(`${host}: what went out before a run could mark it isn't sent again`, () => {
    const w = hosted(host);
    takes(w);
    landed(w);
    const file = reviewed(w);
    assert.match(says(w, ["review", "post", file]), new RegExp(`\n- 1: ${w.url}#\\w+?_r?1\n`));
    assert.doesNotMatch(w.writes().join("\n"), /review:1 /);
  });

  test(`${host}: a post that can't mark its file still says all that went out`, () => {
    const post = (w: Hosted, file: string, isPast: () => boolean, ...flags: string[]) => {
      const { status, stderr } = whileHeld(
        (path) => path === file && isPast(),
        1000,
        () => w.wbc(["review", "post", file, ...flags]),
      );
      assert.equal(status, 1);
      assert.match(stderr, /^couldn't mark it in the file: EPERM/);
      return stderr;
    };
    const wrote = (w: Hosted, call: RegExp) => w.writes().some((each) => call.test(each));

    // Two comments and the verdict, in one call.
    const together = hosted(host);
    takes(together);
    const two = reviewed(together);
    together.write(two, readFileSync(two, "utf8").replace("README.md:40", "saved.py:4"), "/");
    const isSent = () => wrote(together, /pulls\/7\/reviews|bulk_publish/);
    const all = post(together, two, isSent, "--request-changes");
    assert.match(all, /in the file:\n- 3: .*\nsent, and not marked yet:\n- 1\n- 2\n.*\nchanges requested\n$/);

    // One there already, from a run that couldn't mark it either.
    const before = hosted(host);
    takes(before);
    landed(before);
    const isRead = () => /reviewThreads|discussions[?]/.test(before.log());
    assert.match(
      post(before, reviewed(before), isRead),
      /\n\nsent, and not marked yet:\n- 1: .*\n.*\nnot sent: 2, 3\. /,
    );

    // All of it in, and a thread resolved.
    const settling = hosted(host);
    takes(settling);
    landed(settling);
    const mine = host === "github" ? "#discussion_r1" : "#note_1";
    const file = reviewed(settling, `\nresolve: ${settling.url}${mine}\n`);
    const isResolved = () => wrote(settling, /resolveReviewThread|--method PUT .*discussions/);
    const settled = post(settling, file, isResolved);
    assert.match(settled, /sent, and marked in the file:\n- 1.*\n- 2.*\n- 3.*\nresolved \S+\n$/);
  });

  /** Your own verdict as the host has it from now on, or the next time alone. */
  const standing = (w: Hosted, verdict: "approve" | "request changes" | "none", once = false) => {
    const code = once ? "0 once" : 0;
    const dana = { user: { id: 2, username: "dana" } };
    const you = { user: { id: 1, username: "eval-user" } };
    if (host === "github") {
      const state = { approve: "APPROVED", "request changes": "CHANGES_REQUESTED", none: "DISMISSED" }[verdict];
      const nodes = [
        { id: "PRR_1", state: "APPROVED", author: { login: "dana" } },
        { id: "PRR_2", state, author: { login: "eval-user" }, commit: { oid: w.head() } },
      ];
      const pullRequest = { latestOpinionatedReviews: { nodes } };
      w.answer("gh", "api graphql *latestOpinionatedReviews*", { data: { repository: { pullRequest } } }, code);
    } else {
      // Reading the pull request asks for these too.
      const state = { approve: "approved", "request changes": "requested_changes", none: "reviewed" }[verdict];
      for (const _ of once ? ["pull request", "verdict"] : ["both"]) {
        const approved_by = verdict === "approve" ? [dana, you] : [dana];
        w.answer("glab", "api */merge_requests/7/approvals *", { approvals_left: 0, approved_by }, code);
        const reviewers = [
          { ...dana, state: "approved" },
          { ...you, state },
        ];
        w.answer("glab", "api */merge_requests/7/reviewers *", reviewers, code);
      }
    }
  };
  for (const [flag, verdict, words] of [
    ["--approve", "approve", "approved"],
    ["--request-changes", "request changes", "changes requested"],
  ] as const)
    test(`${host}: a verdict there already, its answer lost, is said and not given again: ${verdict}`, () => {
      for (const isMore of [true, false]) {
        const w = hosted(host);
        takes(w);
        landed(w);
        standing(w, verdict);
        const file = reviewed(w);
        const whole = readFileSync(file, "utf8");
        w.write(file, isMore ? whole : whole.replace(/## 2\.[\s\S]*(?=## 4\.)/, ""), "/");
        assert.match(says(w, ["review", "post", file, flag]), new RegExp(`\n${words}$`));
        // On GitLab a new comment takes a request for changes away, so it goes with that comment again.
        assert.equal(verdicts(w), isMore && host === "gitlab" && verdict === "request changes" ? 1 : 0);
      }
    });

  test(`${host}: changes are never said to be asked for when only the comments went`, () => {
    const w = hosted(host);
    takes(w);
    landed(w);
    const file = reviewed(w);
    w.write(file, readFileSync(file, "utf8").replace(/## 2\.[\s\S]*(?=## 4\.)/, ""), "/");
    refuses(w, ["review", "post", file, "--request-changes"], /takes a comment saying which: nothing here is left/);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a reply drafted under its key is dropped once it's sent`, () => {
    const w = hosted(host);
    takes(w);
    const file = reviewed(w);
    w.write(file, readFileSync(file, "utf8").replace("Reply draft: Guests", "Reply draft:\n\nGuests"), "/");
    assert.match(says(w, ["review", "post", file]), /\n- 3: /);
    assert.doesNotMatch(readFileSync(file, "utf8"), /Reply draft|Guests are next/);
  });

  test(`${host}: nothing under the user's own notes is taken as something to do`, () => {
    const w = hosted(host);
    takes(w);
    const file = reviewed(w);
    const mine = `resolve: ${w.url}${note.own}\n`;
    w.write(file, readFileSync(file, "utf8") + mine, "/");
    assert.doesNotMatch(says(w, ["review", "post", file]), /resolved/);
    assert.ok(readFileSync(file, "utf8").endsWith(mine));
  });

  test(`${host}: a comment off the diff links its file, whatever its name holds`, () => {
    const w = hosted(host);
    const file = reviewed(w);
    w.write(file, readFileSync(file, "utf8").replace(": README.md:40", ": docs/My (old) notes.md:40"), "/");
    assert.match(says(w, ["review", "list", file]), /\/docs\/My%20%28old%29%20notes\.md#L40\)\./);
  });

  test(`${host}: nothing posts once the pull request has moved on, or with a finding that can't be read`, () => {
    const w = hosted(host);
    takes(w);
    const file = reviewed(
      w,
      "\n## 8. issue: no place\n\nThe ask: Where?\n\n## 9. question (blocking): a.py:1\n\nReply draft: To whom?\n",
    );
    refuses(
      w,
      ["review", "list", file],
      /8: its heading needs [\s\S]*\n9: its Reply draft needs `reply to: <thread url>`/,
    );
    reviewed(w);
    w.write("shop.py", "total = 3\n");
    w.commit("feat: More");
    w.git(["push", "-q"]);
    w.pull();
    refuses(w, ["review", "post", file], /is at \w+ now, and this review at \w+: review it again before posting/);
    assert.match(says(w, ["review", "list", file]), /review it again before posting/);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a thread on someone else's pull request is resolved only if you opened it, by command or by a review's file`, () => {
    const w = hosted(host);
    w.pull({ mine: false });
    takes(w);
    const [dana, own, general] = [note.dana, note.own, note.general].map((id) => w.url + id);
    refuses(w, ["thread", "resolve", dana ?? ""], /was opened by dana: theirs to resolve/);
    refuses(w, ["thread", "resolve", general ?? ""], /opened by dana/);
    refuses(w, ["thread", "resolve", `${w.url}#note_1`], /no thread at/);
    assert.equal(says(w, ["thread", "resolve", own ?? ""]), `resolved already: ${own}`);
    assert.deepEqual(w.writes(), []);
    const isDone = host === "github" ? '"isResolved":true' : '"resolved":true';
    const cli = host === "github" ? "api graphql *reviewThreads*" : "api */discussions[?]*";
    const saved = readFileSync(
      join(import.meta.dirname, "../hosts/answers", host, host === "github" ? "threads.json" : "discussions.json"),
      "utf8",
    );
    w.answer(w.cli, cli, JSON.stringify(JSON.parse(saved)).replaceAll(isDone, isDone.replace("true", "false")));
    assert.equal(says(w, ["thread", "resolve", own ?? ""]), `resolved ${own}`);
    assert.equal(w.writes().length, 1);

    const file = reviewed(w);
    const resolve = (text: string) => text.replace("## My notes", `resolve: ${dana}\nresolve: ${own}\n\n## My notes`);
    w.write(file, resolve(readFileSync(file, "utf8")), "/");
    const said = says(w, ["review", "post", file]);
    assert.match(said, new RegExp(`not resolved: ${dana} was opened by dana[^\n]*\nresolved ${own}`));
    const left = readFileSync(file, "utf8");
    assert.ok(left.includes(`resolve: ${dana}`) && !left.includes(`resolve: ${own}`));
  });

  /** The saved threads from now on, changed. */
  const threads = (w: Hosted, change: (saved: string) => string) => {
    const file = host === "github" ? "threads.json" : "discussions.json";
    const saved = JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers", host, file), "utf8"));
    const call = host === "github" ? "api graphql *reviewThreads*" : "api */discussions[?]*";
    w.answer(w.cli, call, change(JSON.stringify(saved)));
  };
  const flag = host === "github" ? "isResolved" : "resolved";
  /** Dana's thread, resolved by someone. */
  const resolvedBy = (who: string) => (saved: string) => {
    const all = saved.replaceAll(`"${flag}":false`, `"${flag}":true`);
    return host === "github"
      ? all.replace(`"path":`, `"resolvedBy":{"login":"${who}"},"path":`)
      : all.replace(`"resolved_by":null`, `"resolved_by":{"id":1,"username":"${who}"}`);
  };

  test(`${host}: on your own pull request, someone else's thread is resolved once you've had the last word in it`, () => {
    const w = hosted(host);
    takes(w);
    const [dana, general] = [note.dana, note.general].map((id) => w.url + id);
    // The last note there is the user's in the saved answers, and here Dana's.
    const [mine, danas] =
      host === "github"
        ? ['{"author":{"login":"eval-user"},"body":"Not yet."', '{"author":{"login":"dana"},"body":"Not yet."']
        : [
            '"username":"eval-user","name":"Eval User"},"created_at":"2026-12-15T11',
            '"username":"dana"},"created_at":"2026-12-15T11',
          ];
    threads(w, (saved) => saved.replace(mine ?? "", danas ?? ""));
    refuses(w, ["thread", "resolve", dana ?? ""], /was opened by dana, who's still waiting for your reply there/);
    refuses(w, ["thread", "resolve", general ?? ""], /is a general comment, with nothing to resolve/);
    assert.deepEqual(w.writes(), []);
    threads(w, (saved) => saved);
    assert.equal(says(w, ["thread", "resolve", dana ?? ""]), `resolved ${dana}`);
    assert.equal(w.writes().length, 1);
  });

  test(`${host}: a resolved thread is reopened if you opened it or resolved it, and nobody else's is`, () => {
    const w = hosted(host);
    const [dana, own, general] = [note.dana, note.own, note.general].map((id) => w.url + id);
    const isOpening = () => {
      const call = w.writes().at(-1) ?? "";
      if (host === "github") return /unresolveReviewThread/.test(call) && /id=(\w+)/.exec(call)?.[1];
      return /"resolved":false/.test(call) && /PUT \S+discussions\/(\w+)/.exec(call)?.[1];
    };
    if (host === "github") w.answer("gh", "api graphql *unresolveReviewThread*", { data: {} });
    else w.answer("glab", "api --method PUT */discussions/* *", {});
    const ids = {
      github: ["PRRT_2", "PRRT_1"],
      gitlab: ["7b9c1750b37d513a43987b574953fceb50b03ce8", "6a9c1750b37d513a43987b574953fceb50b03ce7"],
    }[host];
    assert.equal(says(w, ["thread", "reopen", own ?? ""]), `reopened ${own}`);
    assert.equal(isOpening(), ids[0]);
    assert.equal(says(w, ["thread", "reopen", dana ?? ""]), `open already: ${dana}`);
    refuses(w, ["thread", "reopen", general ?? ""], /is a general comment, with nothing to reopen/);
    refuses(w, ["thread", "reopen", `${w.url}#note_1`], /no thread at/);
    assert.equal(w.writes().length, 1);

    threads(w, resolvedBy("sam"));
    refuses(w, ["thread", "reopen", dana ?? ""], /was opened by dana and resolved by sam: theirs to reopen/);
    assert.equal(w.writes().length, 1);
    threads(w, resolvedBy("eval-user"));
    assert.equal(says(w, ["thread", "reopen", dana ?? ""]), `reopened ${dana}`);
    assert.equal(isOpening(), ids[1]);
  });

  const taking = (w: Hosted) => {
    if (host === "github") w.answer("gh", "api graphql *dismissPullRequestReview*", { data: {} });
    else {
      w.answer("glab", "api */draft_notes[?]*", []);
      w.answer("glab", "api --method POST */unapprove *", {});
      w.answer("glab", "api --method POST */draft_notes/bulk_publish *", "");
    }
  };
  const words = { approve: "approval", "request changes": "request for changes" };
  for (const verdict of ["approve", "request changes"] as const)
    test(`${host}: your ${words[verdict]} is taken back, and what still stands is said`, () => {
      const w = hosted(host);
      taking(w);
      standing(w, "none");
      standing(w, verdict, true);
      const said = says(w, ["review", "dismiss", "7", "--why", 'The "total" can be None.']);
      const why =
        host === "github"
          ? 'why, shown there: The "total" can be None.'
          : "why isn't posted, since the host has no place for it: say it in a comment if it should be";
      assert.equal(said, `took back your ${words[verdict]} on ${w.url}\n${why}\nreview: approved`);
      const [call = "", ...others] = w.writes();
      assert.deepEqual(others, []);
      if (host === "github") {
        assert.match(call, /dismissPullRequestReview/);
        assert.match(call, /id=PRR_2 .*why=The "total" can be None\./);
      } else if (verdict === "approve") assert.match(call, /--method POST \S+merge_requests\/7\/unapprove /);
      else assert.match(call, /POST \S+draft_notes\/bulk_publish .*\n +\{"reviewer_state":"reviewed"\}/);
    });

  test(`${host}: with no verdict of yours standing, or no reason given, nothing is taken back`, () => {
    const w = hosted(host);
    taking(w);
    standing(w, "none");
    assert.equal(
      says(w, ["review", "dismiss", "--why", "Changed my mind"]),
      `no approval or request for changes of yours stands on ${w.url}\nreview: approved`,
    );
    refuses(w, ["review", "dismiss", "7"], /needs a --why/, 2);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a verdict that stands after the host took it back is said to`, () => {
    const w = hosted(host);
    taking(w);
    standing(w, "request changes");
    const why = host === "github" ? /still stands/ : /still stands.*before July 2026 .*only by your approval/;
    refuses(w, ["review", "dismiss", "7", "--why", "Fixed"], why);
    assert.equal(w.writes().length, 1);
  });

  test(`${host}: a pull request's threads and general comments read the same way`, () => {
    const w = hosted(host);
    const all = says(w, ["pr", "threads"]);
    const outdated = host === "github" ? ", outdated" : "";
    const ms = host === "github" ? "" : ".000";
    const name = host === "github" ? "#7" : "!7";
    assert.equal(
      all,
      `${name}: 1 unresolved threads, 1 general comments

thread: ${w.url}${note.dana}
on saved.py:5, unresolved
- dana, 2026-12-15T10:00:00${ms}Z:
  Is a guest's cart saved too?
- you (eval-user), 2026-12-15T11:00:00${ms}Z, ${w.url}${note.you}:
  Not yet.

thread: ${w.url}${note.own}
on saved.py:1, resolved${outdated}
- you (eval-user), 2026-12-15T12:00:00${ms}Z:
  This name shadows the module.

thread: ${w.url}${note.general}
general
- dana, 2026-12-15T13:00:00${ms}Z:
  Can this go out before Friday?`,
    );
    assert.doesNotMatch(says(w, ["pr", "threads", "7", "--unresolved"]), /shadows/);
  });

  test(`${host}: a reply goes in its thread, never twice`, () => {
    const w = hosted(host);
    takes(w);
    if (host === "github") w.answer("gh", "pr comment 7 *", `${w.url}#issuecomment-8100\n`);
    else w.answer("glab", "api --method POST */discussions/9d9c*/notes *", { id: 8100 });
    const file = w.file("reply.md", "Friday it is.\n");
    assert.match(says(w, ["thread", "reply", w.url + note.dana, "--body-file", file]), /9100$/);
    assert.match(says(w, ["thread", "reply", w.url + note.general, "--body-file", file]), /8100$/);
    assert.equal(w.writes().length, 2);
    refuses(
      w,
      ["thread", "reply", w.url + note.dana, "--body-file", w.file("again.md", "Not yet.")],
      /said that there already/,
    );
    refuses(w, ["thread", "reply", w.url + note.dana, "--body-file", w.file("none.md", "\n")], /is empty/);
    if (host === "gitlab") return;
    // On GitHub an answer to a general comment is one of its own.
    const all = JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers/github/threads.json"), "utf8"));
    all[0].data.repository.pullRequest.comments.nodes.push({
      ...{
        author: { login: "eval-user" },
        body: `Friday it is.\n\n<!-- answers ${w.url}${note.general} -->`,
        createdAt: "2026-12-24T10:00:00Z",
      },
      url: `${w.url}#issuecomment-8100`,
    });
    w.answer("gh", "api graphql *reviewThreads*", all);
    const again = ["thread", "reply", w.url + note.general, "--body-file", file];
    refuses(w, again, /you said that there already: \S+8100$/m);
    assert.equal(w.writes().length, 2);
  });

  test(`${host}: a review reads the pull request's own code, in a copy that follows it and goes after`, () => {
    const w = hosted(host);
    w.env.TMPDIR = join(w.top, "tmp");
    w.write("keep", "", w.env.TMPDIR);
    w.git(["switch", "-q", "main"]);
    const said = says(w, ["pr", "fetch", "7"]);
    const copy = join(w.env.TMPDIR, "review-shop-7");
    const ends = host === "github" ? "#L<line>-L<last line>" : "#L<line>-<last line>";
    const blob = `${w.url.replace(/(pull|merge_requests)\/7$/, "")}blob/${w.head()}/<path>${ends}`;
    assert.equal(said, `head: ${w.head()}\nbase: ${w.git(["rev-parse", "main"])}\ncode: ${copy}\npermalink: ${blob}`);
    assert.equal(w.git(["rev-parse", "HEAD"], copy), w.head());
    w.git(["switch", "-q", "feat/saved-carts"]);
    w.write("shop.py", "total = 3\n");
    w.commit("feat: More");
    w.git(["push", "-q"]);
    w.pull();
    assert.match(says(w, ["pr", "fetch", "7"]), new RegExp(`head: ${w.head()}`));
    assert.equal(w.git(["rev-parse", "HEAD"], copy), w.head());
    takes(w);
    says(w, ["review", "post", reviewed(w)]);
    assert.ok(!existsSync(copy));
  });

  test(`${host}: reviews whose pull request is done are filed, and the rest stay where they are`, () => {
    const w = hosted(host);
    const done = () => says(w, ["review", "file", "--done"]).replaceAll(`${realpathSync(w.vault)}/`, "");
    ranIn(w, w.repo);
    assert.equal(done(), "no reviews are filed as active");
    const file = reviewed(w);
    // A link as Markdown may wrap it, after a title with brackets of its own.
    const wrapped = `[PR #7: [beta]](<${w.url}>)`;
    w.write(file, readFileSync(file, "utf8").replace(`[PR #7](${w.url})`, wrapped), "/");
    assert.equal(done(), "nothing to file: 1 review is of a pull request still open");
    w.write("reviews/shop/active/shop-8.md", "---\ntype: review\n---\n\n# Notes, with no link\n", w.vault);
    const lost = w.url.replace(/7$/, "9");
    w.write("reviews/shop/active/shop-9.md", `---\ntype: review\n---\n\n# [PR #9](${lost}): x\n`, w.vault);
    w.pull({ state: "merged" });
    if (host === "github") w.answer("gh", "pr view 9 *", "GraphQL: Could not resolve to a PullRequest\n", 1);
    if (host === "github") w.answer("gh", "pr view <*", `no pull requests found for branch "<${w.url}>"\n`, 1);
    assert.match(
      done(),
      /^filed reviews\/shop\/merged\/shop-7\.md\nnot checked: reviews\/shop\/active\/shop-8\.md: no link to its pull request on its title line\nnot checked: reviews\/shop\/active\/shop-9\.md: \S.*$/,
    );
    assert.ok(!existsSync(file));
    refuses(w, ["review", "file", "--done", "x.md"], /--done files every one/, 2);
    refuses(w, ["review", "file", "x.md"], /merged or closed/, 2);
  });

  test(`${host}: two clones of a repo share its reviews, and one that can't be filed doesn't stop the rest`, () => {
    const w = hosted(host);
    const done = () => says(w, ["review", "file", "--done"]).replaceAll(`${realpathSync(w.vault)}/`, "");
    const clone = join(w.top, "again");
    w.git(["clone", "-q", join(w.top, "origin.git"), clone]);
    w.git(["remote", "set-url", "origin", w.git(["remote", "get-url", "origin"])], clone);
    ranIn(w, w.repo, clone);
    reviewed(w);
    assert.equal(done(), "nothing to file: 1 review is of a pull request still open");
    w.write("reviews/shop/active/shop-6.md", `---\ntype: review\n---\n\n# [PR #7](${w.url}): x\n`, w.vault);
    w.write("reviews/shop/merged/shop-6.md", "---\ntype: review\n---\n\n# An older one\n", w.vault);
    w.pull({ state: "merged" });
    assert.match(
      done(),
      /^kept reviews\/shop\/active\/shop-6\.md: \S.* is there already.*\nfiled reviews\/shop\/merged\/shop-7\.md$/,
    );
  });
}
