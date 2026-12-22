import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { cart, lastLine, type PrSpec, type Running, world } from "../world.ts";

const part = (n: number, state: string, cli?: Running, more: Partial<PrSpec> = {}) =>
  cart({
    id: `0${n}-part`,
    title: `feat: Part ${n}`,
    branch: `feat/part-${n}`,
    state,
    checks: ["true"],
    ...(cli ? { cli } : {}),
    needs: "none",
    ...more,
  });
const started = ["start", "cart-extras", "--check", "true"];

/** A plan shared between tools, each PR begun already in a checkout of its own, and a way to be in either tool. */
function shared(prs: PrSpec[], options: Parameters<typeof world>[0] = {}) {
  const w = world(options);
  const folder = w.plan({ name: "cart-extras", prs });
  for (const { id, branch, state } of prs) {
    if (/^(todo|merged)$/.test(state)) continue;
    const tree = w.tree("cart-extras", id);
    w.git(["worktree", "add", "-q", "-b", branch, tree]);
    w.write(`${id}.py`, "x = 1\n", tree);
    w.commit(`feat: Build ${id}`, tree);
  }
  const from = (tool?: Running) => {
    w.goInto(tool);
    return w.wbc(["next", "cart-extras"]);
  };
  const state = (id: string) => new RegExp(`^- ${id}: (.*)$`, "m").exec(w.read(join(folder, "status.md")))?.[1];
  return { ...w, folder, from, state };
}

test("each tool is given its own PRs, or one that names none, and finishes only those", () => {
  const w = shared([part(1, "building", "claude"), part(2, "building", "agy"), part(3, "todo")]);
  assert.match(w.from("claude").stdout, /PR 1 of 3, task 1 of 2/);
  assert.match(w.from("agy").stdout, /PR 2 of 3, task 1 of 2/);
  w.write("more.py", "x = 1\n", w.tree("cart-extras", "01-part"));
  const done = ["done", "--plan", "cart-extras", "--task", "1", "feat: Go", "--model", "m", "--", "more.py"];
  const { status, stderr } = w.wbc(done, w.tree("cart-extras", "01-part"));
  assert.equal(status, 1);
  assert.match(stderr, /01-part is Claude Code's to build/);
  w.wbc(["plan", "mark", "cart-extras", "02-part", "open", "https://github.com/acme/shop/pull/2"]);
  assert.match(w.from("agy").stdout, /PR 3 of 3, not started/);
  assert.equal(w.wbc(started).status, 0);
  assert.equal(w.state("03-part"), "building");
});

test("two tools each start their own at once, passing over the other's", () => {
  const w = shared([part(1, "todo", "claude"), part(2, "todo", "agy")]);
  w.from("agy");
  assert.match(w.wbc(started).stdout, /PR 2 of 2, task 1 of 2/);
  w.from("claude");
  assert.match(w.wbc(started).stdout, /PR 1 of 2, task 1 of 2/);
  assert.deepEqual([w.state("01-part"), w.state("02-part")], ["building", "building"]);
});

test("with only another tool's PRs left it stops, saying which to open for which, and how to build one here instead", () => {
  const w = shared([
    part(1, "open https://github.com/acme/shop/pull/1", "claude"),
    part(2, "building", "agy"),
    part(3, "todo", "agy", { needs: "01" }),
    part(4, "todo", "claude", { base: "feat/part-2", needs: "02" }),
  ]);
  const { status, stdout } = w.from("claude");
  assert.equal(status, 0);
  assert.match(stdout, /^cart-extras: nothing for Claude Code to build now\.\n/);
  assert.match(
    stdout,
    /- 02-part: Antigravity CLI's, being built, in .*shop\n- 03-part: Antigravity CLI's, not started/,
  );
  assert.match(stdout, /- 04-part waits for 02-part to be reviewed \(being built\)/);
  assert.match(stdout, /ask the user to open Antigravity CLI .*never start it yourself/is);
  assert.match(stdout, /`cli: claude`/);
  assert.doesNotMatch(stdout, /finish\.md/);
  assert.equal(w.sh(lastLine(stdout)).stdout, stdout);
  const refused = w.wbc(started);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /no PR can start here yet.*Antigravity CLI's, being built/s);
  // As it says, for one they'd rather build here.
  w.sh(`sed -i.bak 's/^cli: agy/cli: claude/' '${w.folder}/tasks/02-part.md'`);
  assert.match(w.from("claude").stdout, /PR 2 of 4, task 1 of 2/);
});

test("the stop after a tool's last PR says which tool to open for the rest", () => {
  const w = shared([part(1, "committed", "claude"), part(2, "todo", "agy")]);
  const { stdout } = w.from("claude");
  assert.match(stdout, /PR 1 of 2, reviewed.*Stop here/s);
  assert.match(stdout, /- 02-part: Antigravity CLI's, not started/);
  assert.match(stdout, /End with: "Look it over, then open Antigravity CLI for the rest\."/);
  assert.doesNotMatch(stdout, /finish\.md|the next PR/);
  // Its own checkout and the user's look at it are no concern of the other's.
  assert.match(w.from("agy").stdout, /PR 2 of 2, not started/);
});

test("with no remote the merge still comes first, since the other tool's PR may wait for it", () => {
  const w = shared([part(1, "committed", "claude"), part(2, "todo", "agy", { needs: "01" })], { origin: false });
  const { stdout } = w.from("claude");
  assert.match(stdout, /say go to merge it into `main`/);
  assert.match(stdout, /Go \(feat\/part-1, onto main, .*then .*Antigravity CLI/);
  assert.match(stdout, /- 02-part: Antigravity CLI's, not started/);
});

test("once every PR is built, or waits for a merge, either tool goes on to opening them", () => {
  const w = shared([
    part(1, "committed", "claude"),
    part(2, "committed", "agy"),
    part(3, "todo", "agy", { needs: "01" }),
  ]);
  for (const tool of ["claude", "agy"] as const) assert.match(w.from(tool).stdout, /On their go.*finish\.md/);
  const theirs = shared([part(1, "committed", "agy"), part(2, "committed", "agy")]);
  assert.match(theirs.from("claude").stdout, /PR 2 of 2, reviewed.*On their go.*finish\.md/s);
});

test("in a plain shell, or a tool wbc doesn't know, it says so and still lists whose each PR is", () => {
  const w = shared([part(1, "building", "claude"), part(2, "todo", "agy")]);
  const { status, stdout } = w.from();
  assert.equal(status, 0);
  assert.match(stdout, /^cart-extras: no AI tool wbc knows was detected here/);
  assert.match(stdout, /- 01-part: Claude Code's, being built.*\n- 02-part: Antigravity CLI's, not started/);
  assert.match(stdout, /ask the user to open Claude Code and Antigravity CLI/i);
  assert.match(stdout, /take its `cli:` line out/);
  assert.doesNotMatch(stdout, /undefined|`cli: `/);
});

test("the list of plans says when one has nothing left for this tool", () => {
  const w = shared([part(1, "todo", "agy"), part(2, "todo", "agy")]);
  w.plan({ name: "gift-cards", prs: [cart({ branch: "feat/gifts" })] });
  w.from("claude");
  assert.match(
    w.wbc(["next"]).stdout,
    /- cart-extras: nothing for Claude Code to build now, 2 PRs left for Antigravity CLI/,
  );
});

test("a plan written before PRs named a tool is built by any, or by none it knows", () => {
  for (const tool of ["claude", "agy", undefined] as const) {
    const w = shared([
      cart({ id: "01-part", branch: "feat/part-1" }),
      cart({ id: "02-part", branch: "feat/part-2", base: "feat/part-1" }),
    ]);
    assert.match(w.from(tool).stdout, /PR 1 of 2, not started/);
    assert.equal(w.wbc(started).status, 0);
    w.sh(`sed -i.bak 's/01-part: building/01-part: committed/' '${w.folder}/status.md'`);
    assert.match(w.from(tool).stdout, /then the next PR, 02-part:/);
    const { status, stdout } = w.sh(lastLine(w.from(tool).stdout));
    assert.equal(status, 0);
    assert.match(stdout, /PR 2 of 2, task 1 of 2/);
  }
});
