// What `wbc` does with a pull request, the same on each host.

import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Hosted, type HostName, hosted } from "../hosts/hosts.ts";

const START = "<!-- pr-body:start -->";
const END = "<!-- pr-body:end -->";
const NAME = { github: "#7", gitlab: "!7" };
/** What a call handed over, read back. */
const handed = (call = "") => JSON.parse(call.slice(call.indexOf("\n")).trim());

export function pullTests(host: HostName) {
  const says = (w: Hosted, args: string[]) => {
    const { status, stdout, stderr } = w.wbc(args);
    assert.equal(status, 0, stderr);
    return stdout.trimEnd();
  };
  const refuses = (w: Hosted, args: string[], why: RegExp, status = 1) => {
    const said = w.wbc(args);
    assert.equal(said.status, status, said.stdout);
    assert.match(said.stderr, why);
  };

  test(`${host}: a pull request is shown the same way, by its number, link or branch, or the current one`, () => {
    const w = hosted(host);
    const issue = w.url.replace(/(pull|merge_requests)\/7$/, "issues/142");
    const shown = `${NAME[host]} feat: Save carts for later
url: ${w.url}
state: open
author: you (eval-user)
branch: feat/saved-carts
base: main
head: ${w.head()}
checks: pass
review: approved
reviewers: dana
assigned: eval-user
conflicts: no
tickets: ${issue}

Saves a cart, for #142.`;
    for (const given of [[], ["7"], [NAME[host]], [w.url], ["feat/saved-carts"]])
      assert.equal(says(w, ["pr", "view", ...given]), shown);
    w.pull({ state: "merged", mergedAs: "abc123", mine: false, checks: "fail" });
    const merged = says(w, ["pr", "view"]);
    assert.match(merged, /^state: merged as abc123$/m);
    assert.match(merged, /^author: dana$/m);
    assert.match(merged, /^checks: fail$/m);
    w.pull({ draft: true, checks: "pending" });
    const draft = says(w, ["pr", "view"]);
    assert.match(draft, /^\S+ feat: Save carts for later\n/);
    assert.match(draft, /^state: open, a draft$/m);
    assert.match(draft, /^checks: pending$/m);
    w.none();
    assert.equal(says(w, ["pr", "view"]), "none");
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: every ticket a description names is told, in this repo or another, never a page's section`, () => {
    const w = hosted(host);
    const at = (repo: string) => w.url.replace("acme/shop", repo).replace(/(pull|merge_requests)\/7$/, "issues/12");
    const page = "https://docs.acme.test/shop/carts#12";
    const item = "https://gitlab.com/acme/shop/-/work_items/13";
    w.pull({ body: `Part of ${item}. See acme/api#12 and ${page}.` });
    assert.match(says(w, ["pr", "view", "7"]), new RegExp(`^tickets: (?:\\S+142 )?${item} ${at("acme/api")}$`, "m"));
  });

  test(`${host}: a clone of one branch alone still has the pull request's base`, () => {
    const w = hosted(host);
    w.git(["push", "-q", "origin", "main:develop"]);
    w.git(["config", "remote.origin.fetch", "+refs/heads/main:refs/remotes/origin/main"]);
    w.git(["update-ref", "-d", "refs/remotes/origin/develop"]);
    w.pull({ base: "develop" });
    assert.match(says(w, ["pr", "bullets", "7"]), /^1\. A saved cart/);
  });

  test(`${host}: a pull request is opened for a pushed branch alone, its text marked as wbc's`, () => {
    const w = hosted(host);
    w.none();
    const body = w.file("body.md", "## Summary\n\nKeeps carts.\n");
    const open = ["pr", "open", "--title", "feat: Keep carts", "--body-file", body];
    if (host === "github") w.answer("gh", "pr create *", `Creating pull request\n${w.url}\n`);
    else w.answer("glab", "api --method POST */merge_requests *", { iid: 7, web_url: w.url });
    assert.equal(says(w, open), w.url);
    const marked = `${START}\n## Summary\n\nKeeps carts.\n${END}\n`;
    const [made] = w.writes();
    if (host === "github") {
      assert.match(
        made ?? "",
        /^gh pr create --repo github\.com\/acme\/shop --title feat: Keep carts --body-file - --base main --head feat\/saved-carts --assignee @me\n/,
      );
      assert.equal(readFileSync(join(w.top, "sent/body"), "utf8"), marked);
    } else
      assert.deepEqual(handed(made), {
        source_branch: "feat/saved-carts",
        target_branch: "main",
        title: "feat: Keep carts",
        description: marked,
        assignee_id: 1,
      });
    assert.equal(says(w, [...open, "--base", "next", "--draft"]), w.url);
    const draft = w.writes()[1] ?? "";
    assert.match(draft, host === "github" ? /--base next .*--draft\n/ : /"target_branch":"next","title":"Draft: feat/);

    w.write("shop.py", "total = 3\n");
    w.commit("feat: More");
    refuses(
      w,
      open,
      /1 commits here aren't on origin: push it first: git push -u origin feat\/saved-carts\n\w+ feat: More/,
    );
    w.git(["switch", "-q", "-c", "feat/new"]);
    refuses(w, open, /feat\/new isn't on origin: push it first/);
    w.git(["switch", "-q", "main"]);
    refuses(w, open, /you're on main: a pull request needs a branch of its own/);
    w.git(["switch", "-q", "feat/saved-carts"]);
    w.git(["push", "-q"]);
    w.pull();
    refuses(w, open, /is open for feat\/saved-carts already: .*\n.*wbc pr edit/);
    assert.equal(w.writes().length, 2);
  });

  test(`${host}: a pull request is opened for its branch, not for a tag of its name on origin`, () => {
    const w = hosted(host);
    w.none();
    w.git(["push", "-q", "origin", "main:refs/tags/feat/saved-carts"]);
    if (host === "github") w.answer("gh", "pr create *", `${w.url}\n`);
    else w.answer("glab", "api --method POST */merge_requests *", { iid: 7, web_url: w.url });
    const body = w.file("body.md", "Keeps carts.\n");
    assert.equal(says(w, ["pr", "open", "--title", "feat: Keep carts", "--body-file", body]), w.url);
  });

  test(`${host}: an update changes what it's given and only the marked part of a description`, () => {
    const w = hosted(host);
    const around = `Dana's own line\r\n\r\n${START}\r\nOld\r\n${END}\r\n\r\nA bot's table`;
    w.pull({ body: around });
    w.answer(
      w.cli,
      host === "github" ? "pr edit *" : "api --method PUT */merge_requests/7 *",
      host === "github" ? "" : {},
    );
    w.answer("gh", "pr ready *", "");
    const section = w.file("body.md", "New\nand more\n");
    assert.equal(says(w, ["pr", "edit", "--section-file", section]), `${w.url}\nchanged: its description`);
    const body = `Dana's own line\r\n\r\n${START}\r\nNew\r\nand more\r\n${END}\r\n\r\nA bot's table`;
    if (host === "github") assert.equal(readFileSync(join(w.top, "sent/body"), "utf8"), body);
    else assert.deepEqual(handed(w.writes()[0]), { description: body });

    assert.match(
      says(w, ["pr", "edit", "7", "--title", "feat: Carts", "--base", "next"]),
      /its title, its base, now next/,
    );
    const [, titled] = w.writes();
    if (host === "github") assert.match(titled ?? "", /^gh pr edit 7 --repo \S+ --title feat: Carts --base next$/);
    else assert.deepEqual(handed(titled), { title: "feat: Carts", target_branch: "next" });
    assert.match(says(w, ["pr", "edit", "7", "--title", "feat: Save carts for later"]), /nothing to change/);
    assert.equal(w.writes().length, 2);
  });

  test(`${host}: a pull request shows its reviewers, labels and who it's assigned to, or that the host didn't say`, () => {
    const w = hosted(host);
    w.pull({ asked: ["sam"], labels: ["bug", "needs docs"], assignees: ["dana", "eval-user"] });
    const shown = says(w, ["pr", "view", "7"]);
    // GitHub tells who has reviewed from who's been asked, and both are its reviewers.
    assert.match(shown, host === "github" ? /^reviewers: sam, dana$/m : /^reviewers: sam$/m);
    assert.match(shown, /^labels: bug, needs docs$/m);
    assert.match(shown, /^assigned: dana, eval-user$/m);
    w.pull({ asked: null, labels: null, assignees: null });
    assert.match(says(w, ["pr", "view", "7"]), /^reviewers: unknown\nlabels: unknown\nassigned: unknown$/m);
    w.pull({ asked: [], labels: [], assignees: [] });
    assert.doesNotMatch(says(w, ["pr", "view", "7"]), /^(labels|assigned): /m);
  });

  test(`${host}: pull requests are found by words, state, author, reviewer and label, a line each`, () => {
    const w = hosted(host);
    const list = host === "github" ? "pr list *" : "api projects/acme%2F*/merge_requests[?]*";
    const at = (n: number) => w.url.replace(/7$/, `${n}`);
    /** One as the host lists it: open, unless it's said to be something else. */
    const one = (n: number, title: string, who: string, state = "open", draft = false) =>
      host === "github"
        ? { number: n, url: at(n), title, author: { login: who }, state: state.toUpperCase(), isDraft: draft }
        : {
            ...{ iid: n, web_url: at(n), title: draft ? `Draft: ${title}` : title, author: { username: who }, draft },
            state: state === "open" ? "opened" : state,
          };
    w.answer(w.cli, list, [
      one(7, "feat: Save carts", "eval-user"),
      one(8, "fix: Empty cart", "dana", "open", true),
      one(5, "feat: Carts", "sam", "merged"),
    ]);
    const mark = NAME[host].charAt(0);
    assert.equal(
      says(w, ["pr", "find", "saved carts"]),
      `${mark}7 feat: Save carts (open, you) ${at(7)}
${mark}8 fix: Empty cart (open, a draft, dana) ${at(8)}
${mark}5 feat: Carts (merged, sam) ${at(5)}`,
    );
    const asked = () =>
      w
        .log()
        .split("\n")
        .filter((line) => / pr list |merge_requests[?]/.test(line))
        .at(-1) ?? "";
    const isGitHub = host === "github";
    assert.match(
      asked(),
      isGitHub ? /--search saved carts --state open --limit 21/ : /[?]search=saved%20carts&state=opened&/,
    );
    says(w, ["pr", "find", "--state", "closed", "--mine", "--label", "bug"]);
    assert.match(
      asked(),
      // To GitHub a merged one is closed too.
      isGitHub
        ? /--search is:unmerged sort:updated-desc --state closed --author @me --label bug /
        : /[?]state=closed&author_username=eval-user&labels=bug&/,
    );
    says(w, ["pr", "find", "--state", "merged", "--author", "@dana", "--reviewer", "me"]);
    assert.match(
      asked(),
      isGitHub
        ? /--search \(review-requested:@me OR \(reviewed-by:@me -author:@me\)\) sort:updated-desc --state merged --author dana /
        : /[?]state=merged&author_username=dana&reviewer_username=eval-user&/,
    );
    says(w, ["pr", "find", "--state", "all", "--reviewer", "sam", "--in", "acme/tools"]);
    assert.match(
      asked(),
      isGitHub
        ? /--repo github.com\/acme\/tools .*\(review-requested:sam OR \(reviewed-by:sam -author:sam\)\) .*--state all /
        : /projects\/acme%2Ftools\/merge_requests[?]reviewer_username=sam&/,
    );
    refuses(w, ["pr", "find", "--state", "done"], /--state: open, merged, closed or all/, 2);
    refuses(w, ["pr", "find", "--mine", "--author", "dana"], /--mine and --author: one or the other/, 2);
    refuses(w, ["pr", "find", "--in", "jira"], /pull requests are on GitHub and GitLab/, 2);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a search for pull requests cut short says there may be more, and one that finds nothing says none`, () => {
    const w = hosted(host);
    const list = host === "github" ? "pr list *" : "api projects/acme%2F*/merge_requests[?]*";
    const many = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        ...{ number: i, iid: i, url: w.url, web_url: w.url, title: "x", state: "OPEN" },
        author: { login: "dana", username: "dana" },
      }));
    w.answer(w.cli, list, many(20));
    assert.doesNotMatch(says(w, ["pr", "find"]), /more/);
    w.answer(w.cli, list, many(21));
    const cut = says(w, ["pr", "find"]).split("\n");
    assert.equal(cut.length, 21);
    assert.match(cut.at(-1) ?? "", /^there may be more: .*20/);
    w.answer(w.cli, list, []);
    assert.equal(says(w, ["pr", "find", "nothing"]), "none");
  });

  /** Takes an edit of who and what is on it. */
  const tags = (w: Hosted) => {
    w.answer("gh", "pr edit 7 *", "");
    w.answer("glab", "api --method PUT */merge_requests/7 *", {});
    w.answer("glab", "mr update 7 *", "");
  };

  test(`${host}: someone is asked to review and someone else taken off, whoever else is on it staying`, () => {
    const w = hosted(host);
    tags(w);
    w.pull({ asked: ["eval-user", "sam"] });
    // GitLab is read once more for the list it takes whole.
    for (const _ of host === "github" ? [1] : [1, 2]) w.pull({ asked: ["eval-user", "dana"] }, true);
    assert.equal(
      says(w, ["pr", "edit", "7", "--reviewer", "@sam", "--unreviewer", "dana"]),
      `${w.url}\nchanged: its reviewers`,
    );
    const [call = "", ...others] = w.writes();
    assert.deepEqual(others, []);
    if (host === "github")
      assert.equal(call, "gh pr edit 7 --repo github.com/acme/shop --add-reviewer sam --remove-reviewer dana");
    else assert.deepEqual(handed(call), { reviewer_ids: [1, 3] });
  });

  test(`${host}: someone who has reviewed is asked again`, () => {
    const w = hosted(host);
    tags(w);
    w.pull({ asked: ["dana"] });
    // On GitHub, one who has reviewed is no longer waited for.
    if (host === "github") w.pull({ asked: [] }, true);
    const said = says(w, ["pr", "edit", "7", "--reviewer", "dana"]);
    const [call = "", ...others] = w.writes();
    assert.deepEqual(others, []);
    if (host === "github") {
      assert.match(call, /--add-reviewer dana$/);
      assert.equal(said, `${w.url}\nchanged: its reviewers`);
    } else {
      assert.equal(call, "glab mr update 7 --repo https://gitlab.com/acme/shop --re-request-review dana");
      assert.equal(said, `${w.url}\nchanged: its reviewers\nasked again: dana, which takes off an approval they gave`);
    }
  });

  test(`${host}: labels and who it's assigned to are added and taken off, with the title in one go`, () => {
    const w = hosted(host);
    tags(w);
    w.pull({ labels: ["cart", "kept"], assignees: ["dana", "eval-user"], asked: [] });
    for (const _ of host === "github" ? [1] : [1, 2])
      w.pull({ labels: ["bug", "kept"], assignees: ["dana", "sam"], asked: [] }, true);
    const edit = [
      "--title",
      "feat: Carts",
      "--label",
      "cart",
      "--unlabel",
      "bug",
      "--assign",
      "me",
      "--unassign",
      "sam",
    ];
    assert.equal(
      says(w, ["pr", "edit", "7", ...edit]),
      `${w.url}\nchanged: its title, its labels, who it's assigned to`,
    );
    const [titled = "", tagged = "", ...others] = w.writes();
    assert.deepEqual(others, []);
    assert.match(titled, /feat: Carts/);
    if (host === "github")
      assert.match(tagged, /--add-label cart --remove-label bug --add-assignee eval-user --remove-assignee sam$/);
    else assert.deepEqual(handed(tagged), { add_labels: "cart", remove_labels: "bug", assignee_ids: [2, 1] });
  });

  test(`${host}: whoever the host didn't put on or take off, though it took the call, is named`, () => {
    const w = hosted(host);
    tags(w);
    w.pull({ asked: ["dana"], labels: ["bug"], assignees: [] });
    const edit = [
      "--reviewer",
      "sam",
      "--unreviewer",
      "dana",
      "--label",
      "cart",
      "--unlabel",
      "bug",
      "--assign",
      "sam",
    ];
    refuses(
      w,
      ["pr", "edit", "7", ...edit],
      /not as asked, though the host took it: sam isn't asked to review, dana still is, label cart isn't on it, label bug still is, sam isn't assigned\n/,
    );
  });

  test(`${host}: a draft is made ready and back, and a new title keeps it a draft`, () => {
    const w = hosted(host);
    w.answer("gh", "pr ready *", "");
    w.answer("gh", "pr edit *", "");
    w.answer("glab", "api --method PUT */merge_requests/7 *", {});
    assert.match(says(w, ["pr", "edit", "--draft"]), /changed: back to a draft/);
    w.pull({ draft: true });
    says(w, ["pr", "edit", "--title", "feat: Carts"]);
    assert.match(says(w, ["pr", "edit", "--ready"]), /changed: ready for review/);
    const sent = w.writes().map((call) => (host === "github" ? call : handed(call).title));
    if (host === "gitlab")
      assert.deepEqual(sent, ["Draft: feat: Save carts for later", "Draft: feat: Carts", "feat: Save carts for later"]);
    else {
      assert.match(sent[0] ?? "", /^gh pr ready 7 .*--undo$/);
      assert.match(sent[1] ?? "", /^gh pr edit 7 .*--title feat: Carts$/);
      assert.match(sent[2] ?? "", /^gh pr ready 7 --repo \S+$/);
    }
    refuses(w, ["pr", "edit", "--ready", "--draft"], /one or the other/, 2);
  });

  test(`${host}: checks are waited for, and a failed job's log is shown from its end, whole in a file`, () => {
    const w = hosted(host);
    w.pull({ checks: "fail" });
    assert.match(says(w, ["pr", "checks", "7"]), /^checks: fail\n- test \(job 456789\): https:\/\/\S+456789$/);
    w.pull({ checks: "none" });
    assert.equal(says(w, ["pr", "checks", "7"]), "checks: none");
    w.pull({ checks: "pass" });
    for (const _ of [1, 2, 3, 4]) w.pull({ checks: "pending" }, true);
    assert.equal(says(w, ["pr", "checks", "7", "--wait"]), "checks: pass");
    assert.match(w.read(join(w.top, "sent/slept")), /^10\n/);
    const lines = Array.from({ length: 150 }, (_, i) => `line ${i + 1}`).join("\n");
    w.answer(
      w.cli,
      host === "github" ? "run view * --job 456789 --log-failed" : "ci trace 456789 *",
      `\u001b[31m${lines}\u001b[0m\n`,
    );
    const log = says(w, ["pr", "log", "7", "456789"]);
    assert.match(log, /^line 51\n[\s\S]*\nline 150\n\nall 150 lines: \/\S+\.txt$/);
    assert.match(readFileSync(/lines: (.*)$/.exec(log)?.[1] ?? "", "utf8"), /^line 1\n/);
  });

  test(`${host}: a pull request is closed and reopened, its branch left alone, and a merged one is said to be`, () => {
    const w = hosted(host);
    if (host === "github") for (const verb of ["close", "reopen"]) w.answer("gh", `pr ${verb} *`, "");
    else w.answer("glab", "api --method PUT */merge_requests/7 *", {});
    w.pull({ state: "closed" });
    w.pull({}, true);
    assert.equal(says(w, ["pr", "close", "7"]), `${NAME[host]} is closed: ${w.url}`);
    assert.equal(says(w, ["pr", "close", "7"]), `${NAME[host]} is closed already: ${w.url}`);
    w.pull();
    w.pull({ state: "closed" }, true);
    assert.equal(says(w, ["pr", "reopen", "7"]), `${NAME[host]} is open: ${w.url}`);
    const calls = w.writes();
    if (host === "github")
      assert.deepEqual(calls, [
        "gh pr close 7 --repo github.com/acme/shop",
        "gh pr reopen 7 --repo github.com/acme/shop",
      ]);
    else assert.deepEqual(calls.map(handed), [{ state_event: "close" }, { state_event: "reopen" }]);

    // The host took it and nothing changed.
    refuses(w, ["pr", "close", "7"], /not closed: it's still open/);
    w.pull({ state: "merged", mergedAs: "abc123" });
    refuses(w, ["pr", "close", "7"], /is merged as abc123, so it can't be closed/);
    refuses(w, ["pr", "reopen", "7"], /is merged as abc123, so it can't be reopened/);
    assert.equal(w.writes().length, 3);
  });

  test(`${host}: a comment goes on a pull request as a whole, and not twice in a row`, () => {
    const w = hosted(host);
    if (host === "github") w.answer("gh", "pr comment 7 *", `${w.url}#issuecomment-8100\n`);
    else w.answer("glab", "api --method POST */merge_requests/7/notes *", { id: 8100 });
    const file = w.file("c.md", "Ready for another look.\n\nThe `None` case is covered.\n");
    const said = says(w, ["pr", "comment", "7", "--body-file", file]);
    assert.equal(said, `${w.url}${host === "github" ? "#issuecomment-" : "#note_"}8100`);
    const [call = "", ...others] = w.writes();
    assert.deepEqual(others, []);
    assert.match(call, /Ready for another look\.[\s\S]*The `None` case is covered\./);
    refuses(w, ["pr", "comment", "7"], /needs a --body-file/, 2);
    refuses(w, ["pr", "comment", "7", "--body-file", w.file("e.md", "\n")], /is empty/);

    /** The last words on it as a whole: Dana's in the saved ones, then these of yours. */
    const last = (body: string) => {
      const at = "2026-12-16T09:00:00Z";
      if (host === "github") {
        const comments = {
          nodes: [{ author: { login: "eval-user" }, body, url: `${w.url}#issuecomment-1`, createdAt: at }],
        };
        const pullRequest = { reviewThreads: { nodes: [] }, comments };
        w.answer("gh", "api graphql *reviewThreads*", [{ data: { repository: { pullRequest } } }]);
      } else {
        const note = { id: 1, type: null, body, author: { username: "eval-user" }, created_at: at };
        w.answer("glab", "api */discussions[?]*", [{ id: "aa", individual_note: true, notes: [note] }]);
      }
    };
    last("Ready for another look.\r\n\r\nThe `None` case is covered.");
    refuses(w, ["pr", "comment", "7", "--body-file", file], /you said that there last already: \S+1$/m);
    assert.equal(w.writes().length, 1);
  });

  test(`${host}: a pull request's failed checks are run again, and with none failed nothing is`, () => {
    const w = hosted(host);
    if (host === "github") w.answer("gh", "run rerun *", "");
    else w.answer("glab", "api --method POST */pipelines/31/retry *", {});
    w.pull({ checks: "fail" });
    assert.equal(says(w, ["pr", "rerun", "7"]), "runs again: test\n`wbc pr checks 7 --wait` waits for it");
    const [call = "", ...others] = w.writes();
    assert.deepEqual(others, []);
    if (host === "github") assert.equal(call, "gh run rerun 31 --repo github.com/acme/shop --failed");
    else assert.match(call, /--method POST projects\/acme%2Fshop\/pipelines\/31\/retry /);
    w.answer(w.cli, host === "github" ? "run rerun *" : "api --method POST */retry *", "HTTP 403: too old to run\n", 1);
    refuses(w, ["pr", "rerun", "7"], /nothing runs again:\n- test: .*HTTP 403.*: https:\S+456789/);
    for (const checks of ["pass", "pending", "none"] as const) {
      w.pull({ checks });
      assert.equal(says(w, ["pr", "rerun", "7"]), `none of ${NAME[host]}'s checks failed: ${checks}`);
    }
    assert.equal(w.writes().length, 2);
  });

  const merges = (w: Hosted) =>
    w.answer(
      w.cli,
      host === "github" ? "pr merge *" : "api --method PUT */merge *",
      host === "github" ? "" : { state: "merged" },
    );
  const why = ["--why", "2"];

  test(`${host}: a merge squashes the commit that was checked, its message whole, and says what's next`, () => {
    const w = hosted(host);
    merges(w);
    w.pull({ state: "merged", mergedAs: "abc123" });
    w.pull({}, true);
    const said = says(w, ["pr", "merge", ...why]);
    assert.match(said, /^merged \S+ into main as abc123: feat: Save carts for later\nnext, its branch here: /);
    // No cd to the main checkout: Claude Code stops one that leaves a session's own worktree, whatever is allowed.
    assert.match(said, /: '?\/[^']*\/wbc'? branch prune feat\/saved-carts$/);
    const body = "- Shoppers lose their cart when they leave\n\nCo-Authored-By: Claude Opus 4.5 (1M context)";
    const [merge = "", ...more] = w.writes();
    assert.deepEqual(more, []);
    if (host === "github") {
      assert.match(merge, new RegExp(`^gh pr merge 7 .*--squash .*--match-head-commit ${w.head()} --delete-branch\n`));
      assert.equal(readFileSync(join(w.top, "sent/body"), "utf8"), body);
    } else
      assert.deepEqual(handed(merge), {
        sha: w.head(),
        auto_merge: false,
        should_remove_source_branch: true,
        squash: true,
        squash_commit_message: `feat: Save carts for later\n\n${body}`,
      });
  });

  test(`${host}: a why that goes on over lines is one, whole`, () => {
    const w = hosted(host);
    w.write("shop.py", "total = 3\n");
    w.commit(
      "fix: Keep it\n\n- Shoppers on a slow connection lose\n  their cart, whenever the page\nreloads\n  - Not this\n- Sam asked\nRefs: #142",
    );
    w.git(["push", "-q"]);
    w.pull();
    const [first, second, third] = says(w, ["pr", "bullets", "7"]).split("\n");
    assert.equal(first, "1. Shoppers on a slow connection lose their cart, whenever the page reloads");
    assert.equal(second, "2. Sam asked");
    assert.match(third ?? "", /^3\. A saved cart/);
  });

  test(`${host}: a squash credits everyone who wrote it but its author, by whichever address`, () => {
    const credits = (mine: boolean) => {
      const w = hosted(host);
      merges(w);
      const site = host === "github" ? "github.com" : "gitlab.com";
      const wrote = (name: string, email: string) => {
        w.write("shop.py", `total = "${email}"\n`);
        w.git(["add", "."]);
        w.git(["-c", `user.name=${name}`, "-c", `user.email=${email}`, "commit", "-qm", "Update shop.py"]);
      };
      wrote("Eval User", `1${host === "github" ? "+" : "-"}eval-user@users.noreply.${site}`);
      wrote("Dana", `dana@users.noreply.${site}`);
      wrote("Sam", "sam@example.com");
      w.git(["push", "-q"]);
      w.pull({ state: "merged", mergedAs: "abc123", mine });
      w.pull({ mine }, true);
      says(w, ["pr", "merge", ...why]);
      const [merge = ""] = w.writes();
      const said =
        host === "github" ? readFileSync(join(w.top, "sent/body"), "utf8") : handed(merge).squash_commit_message;
      return [...said.matchAll(/^Co-Authored-By: (\w+)/gm)].map(([, name]) => name);
    };
    assert.deepEqual(credits(true), ["Claude", "Sam", "Dana"]);
    assert.deepEqual(credits(false), ["Claude", "Sam", "Eval"]);
  });

  test(`${host}: a merge commit keeps the commits, with no message of its own`, () => {
    const w = hosted(host);
    merges(w);
    w.pull({ state: "merged", mergedAs: "abc123" });
    w.pull({}, true);
    assert.match(says(w, ["pr", "merge", "--merge-commit"]), /^merged \S+ into main as abc123\n/);
    const [merge = ""] = w.writes();
    if (host === "github") assert.match(merge, /^gh pr merge 7 --repo \S+ --merge --match-head-commit/);
    else assert.equal(handed(merge).squash, false);
  });

  test(`${host}: nothing merges with checks failed or running, commits unpushed, or as a draft`, () => {
    const w = hosted(host);
    merges(w);
    const merge = ["pr", "merge", ...why];
    w.pull({ checks: "fail" });
    refuses(w, merge, /not merged, its checks haven't passed\nchecks: fail\n- test /);
    w.pull({ checks: "pending" });
    refuses(w, merge, /checks: pending\n.*wbc pr checks 7 --wait/);
    w.pull({ draft: true });
    refuses(w, merge, /is a draft/);
    w.pull({ state: "closed" });
    refuses(w, merge, /is closed already/);
    w.pull({ head: w.head() });
    w.write("shop.py", "total = 3\n");
    w.commit("feat: Never pushed");
    refuses(w, merge, /has commits origin lacks[\s\S]*Never pushed/);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a merge the host only queued is said to be queued`, () => {
    const w = hosted(host);
    merges(w);
    refuses(w, ["pr", "merge", ...why], /isn't merged: the host took it, but only queued it/);
    assert.equal(w.writes().length, 1);
  });

  test(`${host}: a merge that went in though the tool failed after it is said as merged, with what it said`, () => {
    const w = hosted(host);
    w.pull({ state: "merged", mergedAs: "abc123" });
    w.pull({}, true);
    const words = "failed to delete remote branch feat/saved-carts: HTTP 403\n";
    w.answer(w.cli, host === "github" ? "pr merge *" : "api --method PUT */merge *", words, 1);
    const said = says(w, ["pr", "merge", ...why]);
    assert.match(said, /^merged \S+ into main as abc123[^\n]*\nbut \w+ [^\n]*HTTP 403[^\n]*\nnext, /);
    w.pull();
    refuses(w, ["pr", "merge", ...why], /HTTP 403[^\n]*\n$/);
  });

  /** Takes a new base for these, and says where each went, in order, with the merge among them. */
  const moves = (w: Hosted, ...numbers: number[]) => {
    for (const n of numbers)
      if (host === "github") w.answer("gh", `pr edit ${n} *`, "");
      else w.answer("glab", `api --method PUT */merge_requests/${n} *`, {});
  };
  const went = (w: Hosted) =>
    w.writes().map((call) => {
      const [, n, base] =
        /^gh pr edit (\d+) .*--base (\S+)$/.exec(call) ??
        /merge_requests\/(\d+) [\s\S]*"target_branch":"([^"]+)"/.exec(call) ??
        [];
      return n ? `${n} onto ${base}` : "merge";
    });
  const refusing = (w: Hosted, words: string) =>
    w.answer(w.cli, host === "github" ? "pr merge *" : "api --method PUT */merge *", words, 1);

  test(`${host}: pull requests stacked on one move onto its base before it merges, so its branch going closes none`, () => {
    const w = hosted(host);
    merges(w);
    w.stacked(8, 9);
    moves(w, 8, 9);
    w.pull({ state: "merged", mergedAs: "abc123" });
    w.pull({}, true);
    const said = says(w, ["pr", "merge", ...why]);
    assert.deepEqual(went(w), ["8 onto main", "9 onto main", "merge"]);
    const [eight, nine] = [8, 9].map((n) => `${NAME[host].replace("7", `${n}`)} ${w.url.replace(/7$/, `${n}`)}`);
    assert.ok(said.includes(`\nmoved onto main, since they were stacked on it: ${eight}, ${nine}\nnext, `), said);
  });

  test(`${host}: a merge the host refused puts what was stacked on it back`, () => {
    const w = hosted(host);
    w.stacked(8);
    moves(w, 8);
    refusing(w, "HTTP 405: not mergeable\n");
    refuses(w, ["pr", "merge", ...why], /HTTP 405[^\n]*\n$/);
    assert.deepEqual(went(w), ["8 onto main", "merge", "8 onto feat/saved-carts"]);
  });

  const told = /\nmoved onto main, since it was stacked on it: [#!]8 https:\S+8\n$/;

  test(`${host}: one the host queued, or never answered about, leaves them moved and says so, since its branch may go`, () => {
    const w = hosted(host);
    w.stacked(8);
    moves(w, 8);
    merges(w);
    refuses(w, ["pr", "merge", ...why], /only queued it/);
    refuses(w, ["pr", "merge", ...why], told);
    // It may be going in still, so it's asked again before that's said.
    refusing(w, "HTTP 502: try again\n");
    refuses(w, ["pr", "merge", ...why], /HTTP 502[^\n]*\nwhether \S+ is merged is unknown/);
    refuses(w, ["pr", "merge", ...why], told);
    assert.ok(!went(w).includes("8 onto feat/saved-carts"));
    w.pull({ state: "merged", mergedAs: "abc123" });
    // GitLab is asked for its checks too.
    for (const _ of host === "github" ? [1, 2, 3] : [1, 2, 3, 4]) w.pull({}, true);
    assert.match(says(w, ["pr", "merge", ...why]), /^merged \S+ into main as abc123/);
  });

  test(`${host}: one that went in and can't be read after is said as unknown, with what moved`, () => {
    const w = hosted(host);
    w.stacked(8);
    moves(w, 8);
    merges(w);
    w.answer(w.cli, host === "github" ? "pr view *" : "api *merge_requests/7 *", "HTTP 502: try again\n", 1);
    w.pull({}, true);
    // GitLab is asked for its checks too.
    if (host === "gitlab") w.pull({}, true);
    const said = w.wbc(["pr", "merge", ...why]);
    assert.match(said.stderr, /HTTP 502[^\n]*\nwhether \S+ is merged is unknown/);
    assert.match(said.stderr, told);
  });

  test(`${host}: a branch the host keeps, as a protected one, keeps what's stacked on it, and isn't asked to go`, () => {
    const w = hosted(host);
    merges(w);
    w.stacked(8, 9);
    w.kept();
    w.pull({ state: "merged", mergedAs: "abc123" });
    w.pull({}, true);
    const said = says(w, ["pr", "merge", ...why]);
    assert.match(said, /\nkept there, since it can't be deleted, with 2 stacked on it: feat\/saved-carts\nnext, /);
    const [merge = "", ...more] = w.writes();
    assert.deepEqual(more, []);
    if (host === "github") assert.doesNotMatch(merge, /--delete-branch/);
    else assert.equal(handed(merge).should_remove_source_branch, false);
  });

  test(`${host}: the default branch keeps what's based on it when it's merged into another`, () => {
    const w = hosted(host);
    merges(w);
    w.git(["push", "-q", "origin", "main:next"]);
    w.answer(w.cli, host === "github" ? "pr list *--base main *" : "api *merge_requests[?]*target_branch=main*", [
      host === "github"
        ? { number: 8, url: "https://x/8", title: "feat: Part 8" }
        : { iid: 8, web_url: "https://x/8", title: "feat: Part 8" },
    ]);
    const upward = { branch: "main", base: "next", head: w.git(["rev-parse", "main"]) };
    w.pull({ ...upward, state: "merged", mergedAs: "abc123" });
    w.pull(upward, true);
    assert.match(says(w, ["pr", "merge", "7", "--merge-commit"]), /\nkept there, .* with 1 stacked on it: main\n/);
    assert.deepEqual(went(w), ["merge"]);
  });

  test(`${host}: the default branch merged into another goes neither there nor here`, () => {
    const w = hosted(host);
    merges(w);
    w.git(["push", "-q", "origin", "main:next"]);
    w.answer(w.cli, host === "github" ? "pr list *--base main *" : "api *merge_requests[?]*target_branch=main*", []);
    const upward = { branch: "main", base: "next", head: w.git(["rev-parse", "main"]) };
    w.pull({ ...upward, state: "merged", mergedAs: "abc123" });
    w.pull(upward, true);
    const said = says(w, ["pr", "merge", "7", "--merge-commit"]);
    assert.match(said, /^merged \S+ into next as abc123\nkept, since it's the default branch: main$/);
    const [merge = ""] = w.writes();
    if (host === "github") assert.doesNotMatch(merge, /--delete-branch/);
    else assert.equal((handed(merge) as { should_remove_source_branch: boolean }).should_remove_source_branch, false);
  });

  test(`${host}: one that can't be put back is named, with what does it`, () => {
    const w = hosted(host);
    w.stacked(8);
    const [edit, onto] =
      host === "github"
        ? ["pr edit 8 *", "pr edit 8 *--base main*"]
        : ["api --method PUT */merge_requests/8 *", "api --method PUT */merge_requests/8 *"];
    w.answer(w.cli, edit, "HTTP 502: try again\n", 1);
    w.answer(w.cli, onto, host === "github" ? "" : {}, "0 once");
    refusing(w, "HTTP 405: not mergeable\n");
    refuses(
      w,
      ["pr", "merge", ...why],
      /HTTP 405[\s\S]*[#!]8 may still be on main, not feat\/saved-carts: `wbc pr edit 8 --base feat\/saved-carts` puts it back/,
    );
  });

  test(`${host}: nothing merges while one stacked on it can't be moved, and all go back, that one too in case it went`, () => {
    const w = hosted(host);
    merges(w);
    w.stacked(8, 9);
    moves(w, 8, 9);
    w.answer(
      w.cli,
      host === "github" ? "pr edit 9 *" : "api --method PUT */merge_requests/9 *",
      "HTTP 502: try again\n",
      "1 once",
    );
    refuses(
      w,
      ["pr", "merge", ...why],
      /^[^\n]*[#!]7 not merged: [#!]9 is stacked on it and couldn't be moved onto main, and would close once feat\/saved-carts is deleted[^\n]*\n[^\n]*HTTP 502[^\n]*\n$/,
    );
    assert.deepEqual(went(w), ["8 onto main", "9 onto main", "8 onto feat/saved-carts", "9 onto feat/saved-carts"]);
  });

  test(`${host}: nothing merges when what's stacked on it can't be told`, () => {
    const w = hosted(host);
    merges(w);
    w.answer(
      w.cli,
      host === "github" ? "pr list *" : "api *merge_requests[?]*target_branch=*",
      "HTTP 502: try again\n",
      1,
    );
    refuses(w, ["pr", "merge", ...why], /HTTP 502/);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a merge that failed and can't be read after is said as unknown`, () => {
    const w = hosted(host);
    const read = host === "github" ? "pr view *" : "api *merge_requests/7 *";
    w.answer(w.cli, read, "HTTP 502: try again\n", 1);
    w.pull({}, true);
    // GitLab is asked for its checks too.
    if (host === "gitlab") w.pull({}, true);
    w.answer(w.cli, host === "github" ? "pr merge *" : "api --method PUT */merge *", "HTTP 502: try again\n", 1);
    w.stacked(8);
    moves(w, 8);
    refuses(
      w,
      ["pr", "merge", ...why],
      /HTTP 502[^\n]*\nwhether \S+ is merged is unknown[^\n]*\nmoved onto main, since it was stacked on it: [#!]8 /,
    );
  });

  test(`${host}: a fork's branch is never taken for the one here of that name`, () => {
    const w = hosted(host);
    merges(w);
    w.git(["switch", "-q", "main"]);
    w.write("other.py", "x = 1\n");
    w.commit("feat: Never pushed");
    const fork = { branch: "main", fork: true };
    w.answer(w.cli, host === "github" ? "pr list *" : "api *merge_requests[?]*target_branch=*", "never asked\n", 1);
    w.pull({ ...fork, state: "merged", mergedAs: "abc123" });
    w.pull(fork, true);
    assert.match(says(w, ["pr", "merge", "7", ...why]), /^merged \S+ into main as abc123: [^\n]*$/);
  });

  test(`${host}: a squash asks for its whys, listing the commits' own`, () => {
    const w = hosted(host);
    const bullets = "1. A saved cart has to come back\n2. Shoppers lose their cart when they leave";
    assert.equal(says(w, ["pr", "bullets"]), bullets);
    refuses(w, ["pr", "merge"], /--why[\s\S]*1\. A saved cart has to come back/, 2);
    refuses(w, ["pr", "merge", "--why", "3"], /--why 3: the commits give 2:\n1\. /, 2);
    refuses(w, ["pr", "merge", ...Array(6).fill(why).flat()], /5 at most/, 2);
    assert.deepEqual(w.writes(), []);
  });

  test(`${host}: a tool that's missing or logged out is said as that, with what fixes it`, () => {
    const w = hosted(host);
    const login = `${w.cli} auth login --hostname ${host}.com --web`;
    const view = host === "github" ? "pr view *" : "api *merge_requests*";
    w.answer(w.cli, view, "error connecting to the host\n", 1);
    refuses(w, ["pr", "view"], /error connecting to the host\n.*a sandbox with no network/);
    w.answer(w.cli, "auth status *", "You are not logged into any hosts\n", 1);
    refuses(w, ["pr", "view"], new RegExp(`isn't logged in to ${host}\\.com: \`${login}\``));
    w.answer(w.cli, "auth status *", "dial tcp: no such host\n", 1);
    refuses(w, ["pr", "view"], /error connecting to the host/);
    rmSync(join(w.tools, w.cli));
    w.env.PATH = `${w.tools}:/usr/bin:/bin`;
    refuses(w, ["pr", "view"], new RegExp(`${w.cli} isn't installed: https://\\S+ says how, then \`${login}\``));
  });

  test(`${host}: an answer that isn't JSON is said as that`, () => {
    const w = hosted(host);
    const view = host === "github" ? "pr view *" : "api *merge_requests*";
    w.answer(w.cli, view, "<html>Sign in to acme</html>\n");
    refuses(w, ["pr", "view"], /gave something that isn't JSON: <html>Sign in/);
    w.pull();
    w.answer(w.cli, host === "github" ? "pr checks *" : "api */merge_requests/7 *", "<html>\n");
    refuses(w, ["pr", "checks", "7"], /isn't JSON: <html>/);
  });
}
