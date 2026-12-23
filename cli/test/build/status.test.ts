import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { errors, type PrSpec, cart as todo, world } from "../world.ts";

const ID = "01-cart-extras";
const URL = "https://github.com/acme/shop/pull/7";
const cart = (more: Partial<PrSpec> = {}) => todo({ state: "building", checks: ["true"], ...more });
const over = (more: Partial<PrSpec> = {}) =>
  cart({ tasks: cart().tasks.map((t) => ({ ...t, criteria: t.criteria.map(([text]) => [text, true]) })), ...more });

/** A plan, with what its status.md says and `wbc plan mark` on one of its PRs. */
function marking(prs = [cart({ state: "committed" })], options: Parameters<typeof world>[0] = {}) {
  const w = world(options);
  const folder = w.plan({ name: "cart-extras", prs });
  const file = join(folder, "status.md");
  const mark = (...words: string[]) => w.wbc(["plan", "mark", "cart-extras", ...words]);
  const lines = () =>
    w
      .read(file)
      .split("\n")
      .filter((line) => line.startsWith("- "));
  return { ...w, folder, file, mark, lines };
}

test("when several sessions finish a step on one plan at the same moment, each is recorded", () => {
  const ids = Array.from({ length: 8 }, (_, i) => `0${i + 1}-part`);
  const w = marking(ids.map((id) => over({ id, branch: `feat/${id}` })));
  const trees = ids.slice(0, 4).map((id) => {
    const tree = w.tree("cart-extras", id);
    w.git(["worktree", "add", "-q", "-b", `feat/${id}`, tree]);
    return tree;
  });
  // Half of them end a review, half are marked.
  const calls = ids.map((id, i) =>
    trees[i]
      ? `cd "${trees[i]}" && "${w.bin}" done --plan cart-extras --no-changes`
      : `"${w.bin}" plan mark cart-extras ${id} open ${URL}${i}`,
  );
  const { stdout, stderr } = w.sh(`${calls.map((call) => `( ${call} >/dev/null ) || echo failed &`).join("\n")}\nwait`);
  assert.equal(stdout + stderr, "");
  assert.deepEqual(
    w.lines(),
    ids.map((id, i) => `- ${id}: ${trees[i] ? "committed" : `open ${URL}${i}`}`),
  );
  assert.equal(existsSync(join(w.folder, ".status.md.lock")), false);
});

test("a step waits for a session that's writing the plan's status, then keeps what that one wrote", () => {
  const w = marking([over(), over({ id: "02-more", branch: "feat/more", state: "committed" })]);
  w.git(["switch", "-qc", "feat/cart-extras"]);
  const lock = join(w.folder, ".status.md.lock");
  for (const [step, line] of [
    ["done --plan cart-extras --no-changes", `- ${ID}: committed`],
    [`plan mark cart-extras ${ID} open ${URL}`, `- ${ID}: open ${URL}`],
    ["plan approve --undo cart-extras", `- ${ID}: open ${URL}`],
  ]) {
    const before = w.read(w.file);
    const { stdout, stderr } = w.sh(`mkdir "${lock}"; "${w.bin}" ${step} >/dev/null & sleep 1; cat "${w.file}"
sed -i.bak 's/^- 02-more: .*/&+/' "${w.file}"; rmdir "${lock}"; wait`);
    assert.equal(errors(stderr), "");
    assert.equal(stdout, before, step);
    assert.equal(w.lines()[0], line);
    assert.match(w.lines()[1] ?? "", /^- 02-more: committed\++$/);
  }
  assert.equal(w.lines()[1], "- 02-more: committed+++");
  assert.match(w.read(w.file), /^spec: draft/m);
});

test("a PR's whole state is replaced, and its ticket is put beside its name, or in place of the one there", () => {
  const w = marking([cart({ state: "committed" }), cart({ id: "02-more", branch: "feat/more", state: "todo" })]);
  const opened = w.mark(ID, "open", URL);
  assert.equal(opened.status, 0, opened.stderr);
  assert.equal(opened.stdout, `cart-extras: ${ID}: open ${URL}\n`);
  assert.deepEqual(w.lines(), [`- ${ID}: open ${URL}`, "- 02-more: todo"]);
  assert.match(w.mark("02-more", "ticket", "SHOP-7").stdout, /02-more \(SHOP-7\): todo/);
  assert.equal(w.mark("02-more", "ticket", "https://github.com/acme/shop/issues/8").status, 0);
  assert.equal(w.mark(ID, "ticket", "#4").status, 0);
  assert.equal(w.mark(ID, "merged").status, 0);
  assert.deepEqual(w.lines(), [`- ${ID} (#4): merged`, "- 02-more (https://github.com/acme/shop/issues/8): todo"]);
  assert.match(w.wbc(["next", "cart-extras"]).stdout, /PR 2 of 2, not started/);
});

test("what a PR can't be marked is refused, with nothing changed", () => {
  const w = marking();
  const before = w.read(w.file);
  for (const words of [["open"], ["open", "soon"], ["merged", URL], ["ticket"], ["ticket", "a b"], ["done"]]) {
    const { status, stderr } = w.mark(ID, ...words);
    assert.equal(status, 2, `${words}: ${stderr}`);
    assert.match(stderr, /open <url>.*merged.*ticket <key/);
  }
  const lost = w.mark("09-gone", "merged");
  assert.equal(lost.status, 1);
  assert.match(lost.stderr, /no PR 09-gone in cart-extras, only: 01-cart-extras/);
  assert.equal(w.read(w.file), before);
});

test("a task that ticks nothing in status.md leaves it unwritten, since another session may be writing it", () => {
  const w = marking([cart()]);
  w.git(["switch", "-qc", "feat/cart-extras"]);
  w.write("shop.py", "total = 2\n");
  const before = statSync(w.file).ino;
  const done = [
    "done",
    "--plan",
    "cart-extras",
    "--task",
    "1",
    "feat: Ship it",
    "--model",
    "m",
    "--no-test",
    "--",
    "shop.py",
  ];
  assert.equal(w.wbc(done).status, 0);
  assert.match(w.read(join(w.folder, `tasks/${ID}.md`)), /- \[x\] An order of 50/);
  assert.equal(statSync(w.file).ino, before);
});

test("with no remote, merging a plan's PR marks it merged, and a request's branch marks nothing", () => {
  const w = marking([over({ state: "committed", branch: "feat/cart-extras" })], { origin: false });
  w.git(["branch", "feat/cart-extras"]);
  const { status, stdout, stderr } = w.wbc(["branch", "merge", "feat/cart-extras", "main"]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^merged feat\/cart-extras into main.*\n[\s\S]*cart-extras: 01-cart-extras: merged\n$/);
  assert.deepEqual(w.lines(), [`- ${ID}: merged`]);
  assert.equal(w.wbc(["start", "fix/total", "--criterion", "x", "--check", "true"]).status, 0);
  const merged = w.wbc(["branch", "merge", "fix/total", "main"]);
  assert.equal(merged.status, 0, merged.stderr);
  assert.doesNotMatch(merged.stdout, /: merged/);
});
