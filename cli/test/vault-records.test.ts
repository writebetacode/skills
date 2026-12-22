import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { vaultWorld } from "./vault.ts";

const ORIGIN = "git@github.com:acme/shop.git";
/** The shop with an origin a hub can hold. */
function hosted(origin = ORIGIN) {
  const w = vaultWorld();
  w.git(["remote", "set-url", "origin", origin]);
  return w;
}

test("a repo's hub is the one with its origin, whatever its name, however the origin is written", () => {
  const w = hosted("https://github.com/acme/shop");
  w.note("repos/till.md", "repo", `origin: ${ORIGIN}\n`);
  assert.equal(w.vault(["repo"]), "repos/till.md");
  assert.equal(w.vault(["repo", w.repo], w.home), "repos/till.md");
});

test("a hub of the repo's name with no origin is claimed, and one is made when there's none", () => {
  const w = hosted();
  assert.equal(w.vault(["repo"]), "repos/shop.md");
  assert.match(w.text("repos/shop.md"), /^origin: "?git@github\.com:acme\/shop\.git"?$/m);
  const none = hosted();
  none.sh(`rm "${none.root}/repos/shop.md"`);
  assert.equal(none.vault(["repo"]), "repos/shop.md");
  assert.match(none.text("repos/shop.md"), /^type: repo$/m);
});

test("two repos never share a hub: a name another has is refused, and --name gives this one its own", () => {
  const w = hosted();
  w.note("repos/shop.md", "repo", "origin: git@github.com:other/shop.git\n");
  assert.equal(
    w.vault(["repo"]),
    `1: the name shop is taken by repos/shop.md: ask the user for another, then the same command with --name <it>`,
  );
  assert.equal(w.vault(["repo", "--name", "acme-shop"]), "repos/acme-shop.md");
  assert.equal(w.vault(["repo"]), "repos/acme-shop.md");
  assert.match(w.text("repos/shop.md"), /other\/shop/);
});

test("hubs go in the folder given while setup is still building the vault", () => {
  const w = hosted();
  w.write(".claude/CLAUDE.md", "", w.home);
  const { status, stdout } = w.wbc(["vault", "repo", w.repo, join(w.home, "new vault/repos")]);
  assert.deepEqual([status, stdout.trimEnd().endsWith("new vault/repos/shop.md")], [0, true]);
});

test("each area's records have their folder, made only when asked, a repo's own for reviews", () => {
  const w = hosted();
  assert.equal(w.vault(["records", "plan"]), "plans");
  assert.equal(w.vault(["records", "research"]), "research");
  assert.equal(w.has("plans"), false);
  assert.equal(w.vault(["records", "--write", "reviews"]), "reviews/shop");
  assert.equal(w.has("reviews/shop"), true);
  assert.equal(w.vault(["records", "nonsense"]), "2: no records called nonsense");
});

/** A review in the vault, with the copy of the code and the drafts it leaves in the temp folder. */
function reviewed(number: number) {
  const w = hosted();
  const file = join(w.root, w.vault(["new", "review", `${number}`]));
  const temp = dirname(w.top);
  const copy = join(temp, `review-${basename(file, ".md")}`);
  const drafts = join(temp, `review-post-${basename(file, ".md")}`);
  const run = (state: string) => {
    const { status, stdout, stderr } = w.wbc(["review", "file", file, state]);
    return status ? `${status}: ${stderr.trimEnd().split("\n")[0]}` : stdout.trimEnd().replaceAll(`${w.root}/`, "");
  };
  const clean = () => w.sh(`git worktree remove --force "${copy}"; rm -r "${drafts}"`);
  return { ...w, file, copy, drafts, run, clean };
}
// Numbers no other run in the same temp folder has.
const some = () => process.pid * 1000 + Math.floor(Math.random() * 1000);

test("filing a review removes its copy of the code and its drafts, then moves it, its status to match", () => {
  const number = some();
  const w = reviewed(number);
  w.git(["worktree", "add", "-q", "--detach", w.copy]);
  w.write("1.md", "x\n", w.drafts);
  assert.equal(w.run("merged"), `filed reviews/shop/merged/shop-${number}.md`);
  assert.deepEqual([existsSync(w.copy), existsSync(w.drafts)], [false, false]);
  assert.match(w.text(`reviews/shop/merged/shop-${number}.md`), /^status: merged$/m);
  assert.equal(w.run("merged"), `1: no such review file: ${w.file}`);
});

test("a copy with changes in it is kept, saying why, and one whose folder is gone leaves no trace", () => {
  const number = some();
  const w = reviewed(number);
  w.git(["worktree", "add", "-q", "--detach", w.copy]);
  w.write("mine.txt", "x\n", w.copy);
  assert.match(
    w.run("closed"),
    new RegExp(`^kept .*review-shop-${number}: .*\nfiled reviews/shop/closed/shop-${number}\\.md$`),
  );
  assert.equal(existsSync(join(w.copy, "mine.txt")), true);
  w.clean();
  const gone = reviewed(some());
  gone.git(["worktree", "add", "-q", "--detach", gone.copy]);
  gone.sh(`rm -r "${gone.copy}"`);
  gone.run("merged");
  assert.doesNotMatch(gone.git(["worktree", "list"]), /review-shop/);
});

test("a plan's record of where each spec started is kept a line per area, its copy begun from there", () => {
  const w = vaultWorld();
  w.write("docs/specs/cart.md", "# Cart\n");
  w.commit("docs: Say what a cart is");
  w.git(["push", "-q", "origin", "main"]);
  w.put("plans/gift/gift.md", "---\ntype: plan\n---\n");
  w.put("plans/gift/status.md", "ticket: none\nspec: draft\n\n## MRs\n");
  const plan = join(w.root, "plans/gift");
  const at = w.git(["rev-parse", "origin/main"]);
  assert.equal(w.vault(["plan-specs", "set", plan, "cart", w.repo, "docs/specs/cart.md"]), "copied");
  assert.equal(w.vault(["plan-specs", "set", plan, "till", w.repo, "docs/specs/till.md"]), "new");
  assert.equal(w.vault(["plan-specs", "set", plan, "cart", w.repo, "docs/specs/cart.md"]), "kept");
  assert.equal(
    w.vault(["plan-specs", "list", plan, "shop"]),
    `till shop ${at} docs/specs/till.md\ncart shop ${at} docs/specs/cart.md`,
  );
  assert.equal(w.vault(["plan-specs", "list", plan, "other"]), "");
  assert.equal(w.text("plans/gift/specs/cart.md"), "# Cart\n");
  assert.match(w.vault(["plan-specs", "set", w.repo, "cart", w.repo, "x.md"]), /isn't in the knowledge vault/);
  // An area names a file in the plan's specs, so it can't climb out of them.
  const before = w.text("plans/gift/status.md");
  for (const area of ["../../../../out", "../cart"])
    assert.match(w.vault(["plan-specs", "set", plan, area, w.repo, "x.md"]), /isn't an area's name/);
  assert.equal(w.text("plans/gift/status.md"), before);
});
