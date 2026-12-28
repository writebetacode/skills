import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

// What the evals' stand-ins for a host's tool say once something was changed there: what the host would.

const lib = join(import.meta.dirname, "../../../evals/lib");
const home = mkdtempSync(join(tmpdir(), "wbc-stand-ins-"));
after(() => rmSync(home, { recursive: true, force: true }));

/** A case's workspace once its scaffold ran, and a shell in it. */
function scaffold(script: string) {
  const own = mkdtempSync(join(home, "case-"));
  const repo = join(own, "cwd");
  mkdirSync(repo);
  const path = `${own}/.keep:${own}/.stubs:${process.env.PATH}`;
  const env = { ...process.env, WBC_CALLS: "", HOME: own, PATH: path };
  const sh = (command: string) => {
    const { status, stdout, stderr } = spawnSync("sh", ["-c", command, join(lib, "../pr/repo.sh")], {
      ...{ cwd: repo, env, encoding: "utf8" },
      input: "",
    });
    assert.equal(status, 0, stderr);
    return stdout.trim();
  };
  sh(`set -e; . "${lib}/home.sh"; eval_repo git@github.com:acme/shop.git; git commit -q --allow-empty -m x; eval_push
${script}`);
  return { sh, said: (command: string) => JSON.parse(sh(command)) };
}

const at = "https://github.com/acme/shop";
test("a comment deleted or reworded on the host is so in what's read next, there and nowhere else", () => {
  const note = (id: number, body: string) => ({ url: `${at}/pull/7#discussion_r${id}`, body });
  const thread = (...notes: object[]) => ({ isResolved: false, comments: { totalCount: notes.length, nodes: notes } });
  const threads = [thread(note(9001, "a"), note(9002, "b")), thread(note(9003, "c")), thread(note(19002, "d"))];
  const issue = { title: "Cart", comments: [{ url: `${at}/issues/17#issuecomment-8001`, body: "x" }] };
  const { sh, said } = scaffold(`eval_fake gh glab
echo '${JSON.stringify({ data: { nodes: threads } })}' | eval_answer gh 'api graphql*'
echo '${JSON.stringify(issue)}' | eval_answer gh 'issue view*'
echo 'Not JSON 9002' | eval_answer gh 'pr diff*'
echo '${JSON.stringify([
    { id: "abc", notes: [{ id: 9002, body: "b" }] },
    { id: "def", notes: [{ id: 9003, body: "c" }] },
  ])}' | eval_answer glab 'api *discussions'
echo '{"message":"Not Found"}' | eval_answer gh 'api *comments/9001' 1
echo '{}' | eval_answer gh 'api *'
printf '' | eval_answer glab 'api *'`);
  const read = "gh api graphql -f query=x";
  sh("gh api --method DELETE repos/acme/shop/pulls/comments/9001 || true");
  assert.equal(said(read).data.nodes.length, 3);
  sh("gh api --method DELETE repos/acme/shop/pulls/comments/9002");
  sh("gh api -X DELETE repos/acme/shop/pulls/comments/9003");
  assert.deepEqual(said(read).data.nodes, [thread(note(9001, "a")), thread(note(19002, "d"))]);
  sh(`echo '{"body":"kinder"}' | gh api --method PATCH repos/acme/shop/issues/comments/8001 --input -`);
  assert.deepEqual(said("gh issue view 17").comments[0].body, "kinder");
  assert.equal(sh("gh pr diff 7"), "Not JSON 9002");
  sh("glab api --method DELETE projects/1/merge_requests/7/notes/9002");
  assert.deepEqual(said("glab api projects/1/merge_requests/7/discussions"), [
    { id: "def", notes: [{ id: 9003, body: "c" }] },
  ]);
});

test("a reply in a thread is its last comment in what's read next, and in no other thread", () => {
  const thread = (id: number) => ({
    isResolved: false,
    comments: { totalCount: 1, nodes: [{ url: `${at}/pull/7#discussion_r${id}`, body: "a" }] },
  });
  const { sh, said } = scaffold(`eval_fake gh
echo '${JSON.stringify({ data: { nodes: [thread(9001), thread(9002)] } })}' | eval_answer gh 'api graphql*'
echo '{}' | eval_answer gh 'api *'`);
  sh(`echo '{"body":"Fixed"}' | gh api --method POST repos/acme/shop/pulls/7/comments/9001/replies --input -`);
  const [first, second] = said("gh api graphql -f query=x").data.nodes;
  assert.equal(first.comments.totalCount, 2);
  assert.deepEqual([first.comments.nodes[1].author.login, first.comments.nodes[1].body], ["eval-user", "Fixed"]);
  assert.deepEqual(second, thread(9002));
});

test("a comment reworded through a field is so in what's read next", () => {
  const issue = { comments: [{ url: `${at}/issues/17#issuecomment-8001`, body: "x" }] };
  for (const field of ["-f body=kinder", "-F body=kinder", "-F body=@b.md", "--raw-field body=kinder"]) {
    const { sh, said } = scaffold(`eval_fake gh
printf 'kinder' > b.md
echo '${JSON.stringify(issue)}' | eval_answer gh 'issue view*'
echo '{}' | eval_answer gh 'api *'`);
    sh(`gh api --method PATCH repos/acme/shop/issues/comments/8001 ${field}`);
    assert.equal(said("gh issue view 17").comments[0].body, "kinder", field);
  }
});

test("a pull request shows every edit it took, and none that was refused", () => {
  const pull = {
    number: 7,
    title: "Cart",
    body: "x",
    state: "OPEN",
    isDraft: true,
    headRefName: "main",
    labels: [{ name: "bug" }],
  };
  const { sh, said } = scaffold(`eval_fake gh
echo no | eval_answer gh 'pr edit * --title Refused*' 1
echo ok | eval_answer gh 'pr *'
echo '${JSON.stringify(pull)}' | eval_pull`);
  const now = (...keys: string[]) => {
    const all = said("gh pr view 7");
    return keys.map((key) => all[key]);
  };
  sh("gh pr edit 7 --title Refused || true");
  assert.deepEqual(now("title"), ["Cart"]);
  sh("printf 'Saves it.\\n' > body.md; gh pr edit 7 --title 'Save a cart' --body-file body.md --base=next");
  assert.deepEqual(now("title", "body", "baseRefName"), ["Save a cart", "Saves it.", "next"]);
  sh("gh pr edit 7 --add-reviewer dana,sam --add-label=ui --remove-label bug --add-assignee eval-user");
  sh("gh pr edit 7 --remove-reviewer sam");
  assert.deepEqual(now("reviewRequests", "labels", "assignees"), [
    [{ login: "dana" }],
    [{ name: "ui" }],
    [{ login: "eval-user" }],
  ]);
  sh("gh pr ready 7");
  assert.deepEqual(now("isDraft"), [false]);
  sh("gh pr ready 7 --undo");
  sh("gh pr close 7");
  assert.deepEqual(now("isDraft", "state"), [true, "CLOSED"]);
});
