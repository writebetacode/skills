import assert from "node:assert/strict";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { whileHeld } from "../held.ts";
import { hosted, NOTE } from "../hosts/hosts.ts";
import { errors, world } from "../world.ts";
import { reviewed, reviewTests } from "./reviews.ts";

const handed = (call = "") => JSON.parse(call.slice(call.indexOf("\n")).trim());
reviewTests("github");

test("on GitHub, changes are asked for in the review's own words when no comment is on a line", () => {
  const w = hosted("github");
  w.answer("gh", "api --method POST *pulls/7/reviews *", { id: 1, html_url: `${w.url}#pullrequestreview-1` });
  const file = reviewed(w);
  w.write(
    file,
    readFileSync(file, "utf8")
      .replace(/## 1\.[\s\S]*?(?=## 2\.)/, "")
      .replace(/## 3\.[\s\S]*?(?=## 4\.)/, ""),
    "/",
  );
  const { status, stdout, stderr } = w.wbc(["review", "post", file, "--request-changes"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /- 2: \S+#pullrequestreview-1\nchanges requested/);
  const [review, ...more] = w.writes();
  assert.deepEqual(more, []);
  const { event, body, comments } = handed(review);
  assert.deepEqual([event, comments], ["REQUEST_CHANGES", []]);
  assert.match(body, /^<!-- review:2 -->\nquestion/);
});

test("on GitLab, a thread that's on no line but can be resolved is one, not a general comment", () => {
  const w = hosted("gitlab");
  const note = {
    id: 9500,
    type: "DiscussionNote",
    author: { username: "eval-user" },
    created_at: "2026-12-15T10:00:00Z",
  };
  const said = { ...note, body: "Are carts in scope?", system: false, resolvable: true, resolved: false };
  w.answer("glab", "api */discussions[?]*", [{ id: "d5", individual_note: false, notes: [said] }]);
  w.answer("glab", "api --method PUT */discussions/d5 *", {});
  const threads = w.wbc(["pr", "threads", "7"]).stdout;
  assert.match(
    threads,
    /^!7: 1 unresolved threads, 0 general comments\n\nthread: \S+#note_9500\non the whole pull request, unresolved\n/,
  );
  assert.equal(w.wbc(["thread", "resolve", `${w.url}#note_9500`]).stdout, `resolved ${w.url}#note_9500\n`);
});

test("on GitLab, a post stops at drafts already waiting there, which publishing would send too", () => {
  const w = hosted("gitlab");
  w.answer("glab", "api */draft_notes[?]*", [{ id: 4, note: "Half a thought" }]);
  const { status, stderr } = w.wbc(["review", "post", reviewed(w)]);
  assert.equal(status, 1);
  assert.match(stderr, /1 comments of yours are drafts on \S+ already/);
  assert.deepEqual(w.writes(), []);
});

test("a comment on an unchanged line names it on both sides, and one in a deleted file by its old line", () => {
  const w = hosted("gitlab");
  w.write("old.py", Array.from({ length: 8 }, (_, i) => `a = ${i + 1}\n`).join(""));
  w.write("gone file.py", "x = 1\n");
  w.git(["switch", "-q", "-C", "main", "origin/main"]);
  w.write("old.py", Array.from({ length: 8 }, (_, i) => `a = ${i + 1}\n`).join(""));
  w.write("gone file.py", "x = 1\n");
  w.commit("feat: Old");
  w.git(["push", "-q", "origin", "main"]);
  w.git(["switch", "-q", "-C", "feat/saved-carts"]);
  w.git(["rm", "-q", "gone file.py"]);
  w.git(["mv", "old.py", "new.py"]);
  w.write("new.py", `first = 0\n${readFileSync(join(w.repo, "new.py"), "utf8")}`);
  w.commit("feat: New");
  w.git(["push", "-qf", "origin", "feat/saved-carts"]);
  w.pull();
  w.answer("glab", "api */draft_notes[?]*", []);
  w.answer("glab", "api --method POST *", { id: 51 });
  const file = join(w.vault, "reviews/shop/active/shop-7.md");
  const finding = (n: number, place: string) => `## ${n}. question (non-blocking): ${place}\n\nThe ask: Why?\n\n`;
  w.write(
    file,
    `---\ntype: review\nreviewed_at: ${w.head()}\n---\n\n# [MR !7](${w.url}): Carts\n\n${finding(1, "new.py:3")}${finding(2, "gone file.py:1")}${finding(3, "new.py:9")}`,
    "/",
  );
  assert.equal(errors(w.wbc(["review", "post", file]).stderr), "");
  const [same, gone, far] = w.writes().map((call) => handed(call).position);
  assert.deepEqual([same.old_path, same.new_path, same.old_line, same.new_line], ["old.py", "new.py", 2, 3]);
  assert.deepEqual([gone.new_path, gone.old_line, gone.new_line], ["gone file.py", 1, undefined]);
  assert.equal(far, undefined);
});

test("a comment goes on its line whatever its file is called, renamed or deleted ones too", () => {
  const w = hosted("github");
  const odd = ["café.py", 'a "b".py', "a\\b.py", "a\tb.py", "the shop.py"];
  const lines = (name: string) => Array.from({ length: 9 }, (_, i) => `${name} ${i + 1}\n`);
  w.git(["switch", "-q", "main"]);
  for (const name of odd) for (const at of ["", "was ", "gone "]) w.write(at + name, lines(at + name).join(""));
  w.commit("feat: Add them");
  w.git(["push", "-q", "origin", "main"]);
  w.git(["switch", "-q", "feat/saved-carts"]);
  w.git(["merge", "-q", "main", "-m", "Merge"]);
  for (const name of odd) {
    w.write(name, lines(name).with(4, "changed\n").join(""));
    w.git(["mv", `was ${name}`, `now ${name}`]);
    w.write(`now ${name}`, lines(`was ${name}`).with(4, "changed\n").join(""));
    w.git(["rm", "-q", `gone ${name}`]);
  }
  w.commit("feat: Change them");
  w.git(["push", "-q"]);
  w.pull();
  const file = "reviews/shop/active/shop-7.md";
  const places = odd.flatMap((name) => [`${name}:5`, `now ${name}:5`, `gone ${name}:5`]);
  const entries = places.map((place, i) => `## ${i + 1}. question (blocking): ${place}\n\nThe ask: Why?\n`);
  w.write(file, `---\nreviewed_at: ${w.head()}\n---\n\n# [PR #7](${w.url}): Carts\n\n${entries.join("\n")}`, w.vault);
  const list = w.wbc(["review", "list", join(w.vault, file)]).stdout;
  assert.deepEqual(
    [...list.matchAll(/^=== .*\): (.*)\na (comment|general)/gm)].map(([, place, how]) => `${place} ${how}`),
    places.map((place) => `${place} comment`),
  );
});

test("no setting of the user's own moves a comment off the lines the host shows", () => {
  const w = hosted("github");
  const lines = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`);
  w.git(["switch", "-q", "main"]);
  w.write("long.txt", `${lines.join("\n")}\n`);
  w.write("old.txt", `${lines.map((line) => `old ${line}`).join("\n")}\n`);
  w.commit("feat: Long");
  w.git(["push", "-q", "origin", "main"]);
  w.git(["switch", "-q", "feat/saved-carts"]);
  w.git(["merge", "-q", "main", "-m", "Merge"]);
  w.write("long.txt", `${lines.with(4, "changed 5").with(29, "changed 30").join("\n")}\n`);
  w.git(["mv", "old.txt", "new.txt"]);
  w.commit("feat: Change it");
  w.git(["push", "-q"]);
  w.pull();
  const own = { interHunkContext: "30", renames: "false", relative: "true", "shown.textconv": "true" };
  for (const [name, value] of Object.entries(own)) w.git(["config", `diff.${name}`, value]);
  w.write(".git/info/attributes", "saved.py diff=shown\n");
  const at = (place: string, i: number) => `## ${i + 1}. question (blocking): ${place}\n\nThe ask: Why?\n`;
  const file = "reviews/shop/active/shop-7.md";
  const entries = ["saved.py:4", "long.txt:5", "long.txt:17", "new.txt:30"].map(at).join("\n");
  w.write(file, `---\nreviewed_at: ${w.head()}\n---\n\n# [PR #7](${w.url}): Carts\n\n${entries}`, w.vault);
  const list = w.wbc(["review", "list", join(w.vault, file)]).stdout;
  assert.deepEqual(
    [...list.matchAll(/^=== .*\): (.*)\na (comment|general)/gm)].map(([, place, how]) => `${place} ${how}`),
    ["saved.py:4 comment", "long.txt:5 comment", "long.txt:17 general", "new.txt:30 general"],
  );
});

test("on GitHub, an approval of older code is given again for what's there now", () => {
  const w = hosted("github");
  w.answer("gh", "api --method POST *pulls/7/reviews *", { id: 1 });
  w.answer("gh", "pr comment 7 *", `${w.url}#issuecomment-8100\n`);
  w.answer("gh", "api --method POST *replies *", { html_url: `${w.url}#discussion_r9100` });
  const mine = { id: "PRR_2", state: "APPROVED", author: { login: "eval-user" }, commit: { oid: "0ld" } };
  const pullRequest = { latestOpinionatedReviews: { nodes: [mine] } };
  w.answer("gh", "api graphql *latestOpinionatedReviews*", { data: { repository: { pullRequest } } });
  assert.match(w.wbc(["review", "post", reviewed(w), "--approve"]).stdout, /\napproved$/m);
  assert.equal(w.writes().filter((call) => /"event":"APPROVE"/.test(call)).length, 1);
});

test("the diff of local work starts where it should, new files included, and touches nothing", () => {
  const w = hosted("github");
  const diff = (args: string[] = []) => {
    const { stdout, stderr } = w.wbc(["review", "diff", ...args]);
    const [start = "", file = ""] = stdout.trim().split(" ");
    return { start, patch: file && readFileSync(file, "utf8"), stderr };
  };
  const main = w.git(["rev-parse", "main"]);
  const clean = diff();
  assert.equal(clean.start, main);
  assert.match(clean.patch, /^\+SAVED = \{\}$/m);
  w.write("new.py", "x = 1\n");
  w.write("shop.py", "total = 9\n");
  const status = w.git(["status", "--porcelain"]);
  const dirty = diff();
  assert.equal(dirty.start, w.head());
  assert.match(dirty.patch, /^\+total = 9$/m);
  assert.match(dirty.patch, /^\+x = 1$/m);
  assert.doesNotMatch(dirty.patch, /SAVED/);
  assert.equal(diff(["main"]).start, main);
  assert.match(diff(["main"]).patch, /SAVED[\s\S]*\+x = 1/);
  assert.match(diff(["nope"]).stderr, /no base nope here/);
  assert.equal(w.git(["status", "--porcelain"]), status);
});

test("the diff of local work holds a new link, wherever it leads, as git would once it's added", () => {
  const w = world();
  mkdirSync(join(w.repo, "docs"));
  const links = { "to-file": "shop.py", "to-folder": "docs", "to-nothing": "gone", "to a folder": "docs" };
  for (const [name, target] of Object.entries(links)) symlinkSync(target, join(w.repo, name));
  const patch = () => readFileSync(w.wbc(["review", "diff"]).stdout.trim().split(" ").slice(1).join(" "), "utf8");
  const sorted = (text: string) => text.split(/^(?=diff --git )/m).sort();
  const fresh = patch();
  w.git(["add", "."]);
  assert.deepEqual(sorted(fresh), sorted(patch()));
  assert.equal(sorted(fresh).length, 4);
});

test("the diff of local work holds a new link outside a sparse checkout's folders", () => {
  const w = world();
  w.write("in/x", "");
  w.write("out/y", "");
  w.commit("feat: Folders");
  w.git(["sparse-checkout", "set", "in"]);
  mkdirSync(join(w.repo, "out"), { recursive: true });
  symlinkSync("../in", join(w.repo, "out/link"));
  const { status, stdout, stderr } = w.wbc(["review", "diff"]);
  assert.equal(status, 0, stderr);
  assert.match(readFileSync(stdout.trim().split(" ").slice(1).join(" "), "utf8"), /^\+\+\+ b\/out\/link$/m);
});

test("with no origin, the diff of local work starts from the branch named, not from a tag of its name", () => {
  const w = world({ origin: false });
  w.git(["tag", "main"]);
  w.write("base.py", "");
  w.commit("feat: Base");
  const base = w.git(["rev-parse", "HEAD"]);
  w.git(["switch", "-qc", "feat/a"]);
  w.write("a.py", "");
  w.commit("feat: A");
  for (const named of [[], ["main"], [base]])
    assert.equal(w.wbc(["review", "diff", ...named]).stdout.split(" ")[0], base, named[0] ?? "none named");
});

test("how to see a finding posts with it: the test, what came of it, and nothing cut short", () => {
  const w = hosted("github");
  const shown = `Two carts saved with no user share one key.

To reproduce:

\`\`\`python
save(None, ["tea"])
Thread: "not a key in here"
\`\`\`

It gave Dana's tea to Sam, where each should get their own.`;
  const file = join(w.vault, "reviews/shop/active/shop-7.md");
  w.write(
    file,
    `---\ntype: review\nreviewed_at: ${w.head()}\n---\n\n# [PR #7](${w.url}): Carts\n\n## 1. issue (blocking): saved.py:4\n\nproof: ran: Sam got Dana's tea\n\nThe ask: Could a guest's cart be saved too?\n\n${shown}\n\n## Not checked\n\n- Whether support merges guests: ask them\n`,
    "/",
  );
  const { stdout } = w.wbc(["review", "list", file]);
  for (const line of shown.split("\n").filter(Boolean)) assert.ok(stdout.includes(line), line);
  assert.doesNotMatch(stdout, /Sam got Dana's tea|merges guests/);
});

test("a posted finding is marked under its heading, whatever keys its test's code holds", () => {
  const w = hosted("github");
  w.answer("gh", "api --method POST *pulls/7/reviews *", { id: 1 });
  const file = join(w.vault, "reviews/shop/active/shop-7.md");
  const code =
    "```yaml\nlinked: true\nposted: 2026-01-01\nresolve: https://github.com/acme/shop/pull/7#discussion_r9\n```";
  w.write(
    file,
    `---\ntype: review\nreviewed_at: ${w.head()}\n---\n\n# [PR #7](${w.url}): Carts\n\n## 1. issue (blocking): saved.py:4\n\nproof: ran: x\n\nThe ask: Why?\n\nTo reproduce:\n\n${code}\n\nIt broke.\n`,
    "/",
  );
  const { stdout } = w.wbc(["review", "post", file]);
  assert.doesNotMatch(stdout, /resolved/);
  const left = readFileSync(file, "utf8");
  assert.match(left, /\nproof: ran: x\nposted: \d{4}-\d\d-\d\d/);
  assert.ok(left.includes(code));
  assert.match(w.wbc(["review", "list", file]).stdout, /^nothing would post/);
});

test("a review's code is fetched though a checkout hook fails", () => {
  const w = hosted("github");
  w.env.TMPDIR = join(w.top, "tmp");
  mkdirSync(w.env.TMPDIR);
  writeFileSync(join(w.repo, ".git/hooks/post-checkout"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  const { status, stderr } = w.wbc(["pr", "fetch", "7"]);
  assert.equal(status, 0, stderr);
});

test("a low rename limit moves no comment", () => {
  const w = hosted("github");
  const lines = (name: string) => Array.from({ length: 40 }, (_, i) => `${name} line ${i + 1}`);
  w.git(["switch", "-q", "main"]);
  for (const name of ["a", "b"]) w.write(`${name}-old.txt`, `${lines(name).join("\n")}\n`);
  w.commit("feat: Long");
  w.git(["push", "-q", "origin", "main"]);
  w.git(["switch", "-q", "feat/saved-carts"]);
  w.git(["merge", "-q", "main", "-m", "Merge"]);
  for (const name of ["a", "b"]) {
    w.git(["mv", `${name}-old.txt`, `${name}-new.txt`]);
    w.write(`${name}-new.txt`, `${lines(name).with(4, "changed").join("\n")}\n`);
  }
  w.commit("feat: Move");
  w.git(["push", "-q"]);
  w.pull();
  w.git(["config", "diff.renameLimit", "1"]);
  const file = "reviews/shop/active/shop-7.md";
  const entry = "## 1. question (blocking): a-new.txt:30\n\nThe ask: Why?\n";
  w.write(file, `---\nreviewed_at: ${w.head()}\n---\n\n# [PR #7](${w.url}): Carts\n\n${entry}`, w.vault);
  assert.match(w.wbc(["review", "list", join(w.vault, file)]).stdout, /a general comment/);
});

test("someone else's thread that GitHub hands over in part is left to resolve there, since its last word isn't seen", () => {
  const w = hosted("github");
  const saved = JSON.parse(readFileSync(join(import.meta.dirname, "../hosts/answers/github/threads.json"), "utf8"));
  const threads = saved[0].data.repository.pullRequest.reviewThreads.nodes;
  for (const { comments } of threads) comments.totalCount = 101;
  w.answer("gh", "api graphql *reviewThreads*", saved);
  w.answer("gh", "api graphql *resolveReviewThread*", { data: {} });
  const resolve = (note: string) => w.wbc(["thread", "resolve", w.url + note]);
  const { status, stderr } = resolve(NOTE.github.dana);
  assert.equal(status, 1);
  assert.match(stderr, /was opened by dana, and is too long to read whole here: .* on the host/);
  assert.deepEqual(w.writes(), []);
  assert.match(resolve(NOTE.github.general).stderr, /is a general comment, with nothing to resolve/);
  assert.match(resolve(NOTE.github.own).stdout, /^resolved /);
});

test("committed work is in the local diff, whatever only sits in the checkout: another one, or a submodule's new file", () => {
  const w = world();
  const add = ["-c", "protocol.file.allow=always", "submodule", "--quiet", "add", join(w.top, "origin.git"), "lib"];
  w.git(add);
  w.write("new.py", "ours = 1\n");
  w.commit("feat: Add ours");
  const patch = () => {
    const { stdout, stderr } = w.wbc(["review", "diff"]);
    assert.equal(stderr, "");
    return readFileSync(stdout.trim().split(" ").slice(1).join(" "), "utf8");
  };
  w.write("lib/left.txt", "left\n");
  assert.match(patch(), /^\+ours = 1$/m);
  w.git(["worktree", "add", "-q", "-b", "feat/theirs", join(w.repo, ".claude/worktrees/theirs")]);
  assert.match(patch(), /^\+ours = 1$/m);
});

test("a submodule moved on is in the local diff, whatever the user's diffs leave out", () => {
  const w = world();
  w.git(["-c", "protocol.file.allow=always", "submodule", "--quiet", "add", join(w.top, "origin.git"), "lib"]);
  w.commit("feat: Add lib");
  w.git(["commit", "-q", "--allow-empty", "-m", "feat: Move on"], join(w.repo, "lib"));
  const { stdout } = w.wbc(["review", "diff"]);
  assert.match(readFileSync(stdout.trim().split(" ").slice(1).join(" "), "utf8"), /^\+Subproject commit [0-9a-f]+$/m);
});

test("the diff of local work holds nothing of another checkout that sits in this one", () => {
  const w = world();
  const theirs = join(w.repo, ".claude/worktrees/theirs");
  w.git(["worktree", "add", "-q", "-b", "feat/theirs", theirs]);
  // The one name git looks for in a folder it's asked to compare with /dev/null.
  w.write("null", "theirs = 1\n", theirs);
  w.write("new.py", "ours = 1\n");
  const { status, stdout, stderr } = w.wbc(["review", "diff"]);
  assert.equal(status, 0, stderr);
  const patch = readFileSync(stdout.trim().split(" ").slice(1).join(" "), "utf8");
  assert.match(patch, /^\+ours = 1$/m);
  assert.doesNotMatch(patch, /theirs/);
});

test("a base that shares no history with local work is named as people read it", () => {
  const w = world();
  w.git(["switch", "-q", "--orphan", "apart"]);
  w.write("a.py", "");
  w.commit("feat: Start apart");
  w.git(["push", "-q", "origin", "apart"]);
  w.git(["switch", "-q", "main"]);
  assert.equal(w.wbc(["review", "diff", "apart"]).stderr, "HEAD and origin/apart share no history\n");
});

test("a post that can't mark its file says what went out, marked or not, and what didn't", () => {
  const w = hosted("github");
  w.answer("gh", "pr comment 7 *", `${w.url}#issuecomment-8100\n`);
  w.answer("gh", "api --method POST *pulls/7/comments/*/replies *", { html_url: `${w.url}#discussion_r9100` });
  const file = reviewed(w);
  const isHeld = (path: string) => path === file && w.writes().length > 1;
  const { status, stderr } = whileHeld(isHeld, 1000, () => w.wbc(["review", "post", file]));
  assert.equal(status, 1);
  assert.match(
    stderr,
    /EPERM.*\n\nsent, and marked in the file:\n- 3: .*\nsent, and not marked yet:\n- 2: .*\n.*\nnot sent: 1\./,
  );
});
