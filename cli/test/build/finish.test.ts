import assert from "node:assert/strict";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { cart, lastLine, type PrSpec, world } from "../world.ts";

const gifts = (more: Partial<PrSpec> = {}) => cart({ id: "01-gift-cards", branch: "feat/gifts", ...more });

/** Two plans in a repo with no remote, each with one file built and committed in its own checkout. */
function bothBuilt(check: string, texts: [cart: string, gifts: string]) {
  const w = world({ origin: false });
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.plan({ name: "gift-cards", prs: [gifts()] });
  const names = ["cart-extras", "gift-cards"] as const;
  names.forEach((name, i) => {
    const started = w.wbc(["start", name, "--check", check]);
    assert.equal(started.status, 0, started.stderr);
    w.write(texts[i]?.split("=")[0]?.trim() === "total" ? "shop.py" : `${name}.py`, `${texts[i]}\n`, w.tree(name));
    w.commit(`feat: Build ${name}`, w.tree(name));
  });
  const merge = (name: string, branch: string) => w.wbc(["branch", "merge", branch, "main"], w.tree(name));
  return { ...w, merge };
}

test("with no remote, the second of two plans to finish is brought up to date, checked again and merged", () => {
  const w = bothBuilt(`echo ran >> "$HOME/ran"; true`, ["a = 1", "b = 1"]);
  const first = w.merge("cart-extras", "feat/cart-extras");
  assert.equal(first.status, 0, first.stderr);
  const ran = w.read(join(w.home, "ran")).split("\n").length;
  const second = w.merge("gift-cards", "feat/gifts");
  assert.equal(second.status, 0, second.stderr);
  assert.match(
    second.stdout,
    /^rebased feat\/gifts onto main, which had moved on; its checks pass\nmerged feat\/gifts into main/,
  );
  assert.equal(w.read(join(w.home, "ran")).split("\n").length, ran + 1);
  assert.equal(w.git(["log", "--format=%s", "-2", "main"]), "feat: Build gift-cards\nfeat: Build cart-extras");
  assert.deepEqual([existsSync(w.tree("cart-extras")), existsSync(w.tree("gift-cards"))], [false, false]);
  assert.equal(w.git(["branch", "--list", "feat/*"]), "");
});

/** The second plan's commit on main too, beside another, and what became of it there. */
const pickedOnMain = (check: string, then: (w: ReturnType<typeof bothBuilt>) => void) => {
  const w = bothBuilt(check, ["a = 1", "b = 1"]);
  w.write("other.py", "c = 1\n");
  w.commit("feat: Add another");
  w.git(["cherry-pick", "feat/gifts"]);
  then(w);
  return w;
};
const takenOut = (w: ReturnType<typeof bothBuilt>) => void w.git(["revert", "--no-edit", "HEAD"]);

test("with no remote, a merge brings work the base had once and took out again", () => {
  const w = pickedOnMain("true", takenOut);
  const { status, stdout, stderr } = w.merge("gift-cards", "feat/gifts");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^merged feat\/gifts into main/m);
  assert.ok(existsSync(join(w.repo, "gift-cards.py")));
});

test("the rebase a stopped merge suggests keeps work the base took out", () => {
  const w = pickedOnMain("test ! -f other.py", takenOut);
  const tree = w.tree("gift-cards");
  const [, suggested = ""] =
    /a check fails.*`(git rebase [^`]+)`/s.exec(w.merge("gift-cards", "feat/gifts").stderr) ?? [];
  assert.equal(w.sh(suggested, tree).status, 0, suggested);
  assert.ok(existsSync(join(tree, "gift-cards.py")));
});

test("a merge skips a commit the base has already, though its lines were changed there since", () => {
  const w = pickedOnMain("true", (at) => {
    at.write("gift-cards.py", "b = 2\n");
    at.commit("fix: Change gifts");
  });
  w.write("more.py", "d = 1\n", w.tree("gift-cards"));
  w.commit("feat: Add more", w.tree("gift-cards"));
  const { status, stderr } = w.merge("gift-cards", "feat/gifts");
  assert.equal(status, 0, stderr);
  assert.deepEqual([w.read(join(w.repo, "gift-cards.py")), existsSync(join(w.repo, "more.py"))], ["b = 2\n", true]);
});

test("a conflict or a failing check stops the merge with what it said, the branch as it was", () => {
  for (const [check, texts, says] of [
    ["true", ["total = 2", "total = 3"], /they conflict.*git rebase main/s],
    [
      `test "$(ls *.py | wc -l)" -lt 3 || { echo too many; exit 4; }`,
      ["a = 1", "b = 1"],
      /a check fails.*exit 4\ntoo many/s,
    ],
  ] as const) {
    const w = bothBuilt(check, [...texts]);
    assert.equal(w.merge("cart-extras", "feat/cart-extras").status, 0);
    const [branch, main] = ["feat/gifts", "main"].map((name) => w.git(["rev-parse", name]));
    const { status, stderr } = w.merge("gift-cards", "feat/gifts");
    assert.equal(status, 1);
    assert.match(stderr, says);
    assert.deepEqual([w.git(["rev-parse", "feat/gifts"]), w.git(["rev-parse", "main"])], [branch, main]);
    assert.equal(w.git(["status", "--porcelain"], w.tree("gift-cards")), "");
    assert.equal(w.git(["branch", "--show-current"], w.tree("gift-cards")), "feat/gifts");
  }
});

test("the rebase a stopped merge suggests works as it's written, beside a tag of the base's name", () => {
  for (const [check, texts] of [
    ["true", ["total = 2", "total = 3"]],
    ["test $(ls *.py | wc -l) -lt 3", ["a = 1", "b = 1"]],
  ] as const) {
    const w = bothBuilt(check, [...texts]);
    w.git(["tag", "main"]);
    assert.equal(w.merge("cart-extras", "feat/cart-extras").status, 0);
    const [, suggested = ""] = /`(git rebase [^`]+)`/.exec(w.merge("gift-cards", "feat/gifts").stderr) ?? [];
    const resolve = "git checkout --theirs . && git add . && GIT_EDITOR=true git rebase --continue";
    w.sh(`${suggested} || { ${resolve}; }`, w.tree("gift-cards"));
    assert.equal(w.git(["rev-parse", "feat/gifts~"]), w.git(["rev-parse", "refs/heads/main"]), suggested);
  }
});

test("a merged plan's checkout goes with its branch, and stays, with why, when something in it is uncommitted", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.plan({ name: "gift-cards", prs: [gifts()] });
  for (const [name, branch] of [
    ["cart-extras", "feat/cart-extras"],
    ["gift-cards", "feat/gifts"],
  ] as const) {
    assert.equal(w.wbc(["start", name, "--check", "true"]).status, 0);
    w.write(`${name}.py`, "x = 1\n", w.tree(name));
    w.commit(`feat: Build ${name}`, w.tree(name));
    w.git(["push", "-q", "origin", `${branch}:main`, "--force"]);
    if (name === "cart-extras") {
      // Someone else's branch is out in the main checkout, and stays out.
      w.git(["switch", "-qc", "fix/theirs"]);
      const { status, stdout, stderr } = w.wbc(["branch", "prune", branch], w.tree(name));
      assert.equal(status, 0, stderr);
      assert.equal(stdout, `deleted ${branch} and its checkout ${w.tree(name)}\n`);
      assert.equal(existsSync(w.tree(name)), false);
      assert.equal(w.git(["branch", "--show-current"]), "fix/theirs");
    } else {
      w.write("mine.txt", "x\n", w.tree(name));
      const { stdout } = w.wbc(["branch", "prune", branch]);
      assert.equal(stdout, `kept ${branch} and its checkout ${w.tree(name)}: uncommitted mine.txt\n`);
      assert.equal(existsSync(join(w.tree(name), "mine.txt")), true);
    }
  }
  assert.equal(realpathSync(w.repo), w.wbc(["repo", "main"]).stdout.trimEnd());
});

test("with no remote, the stop's command for the next PR works once the merge has taken the checkout away", () => {
  const w = world({ origin: false });
  const more = cart({ id: "02-more", branch: "feat/more", base: "feat/cart-extras" });
  const folder = w.plan({ name: "cart-extras", prs: [cart(), more] });
  assert.equal(w.wbc(["start", "cart-extras", "--check", "true"]).status, 0);
  const tree = w.tree("cart-extras");
  w.write("extra.py", "x = 1\n", tree);
  w.commit("feat: Reward bigger orders", tree);
  w.sh(`sed -i.bak 's/01-cart-extras: building/01-cart-extras: committed/' '${folder}/status.md'`);
  const command = lastLine(w.wbc(["next", "cart-extras"]).stdout);
  assert.equal(w.wbc(["branch", "merge", "feat/cart-extras", "main"], tree).status, 0);
  assert.equal(existsSync(tree), false);
  const { status, stdout, stderr } = w.sh(command);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /cart-extras, PR 2 of 2, task 1 of 2/);
  assert.equal(w.git(["branch", "--show-current"], w.tree("cart-extras", "02-more")), "feat/more");
});
