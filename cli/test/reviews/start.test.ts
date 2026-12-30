import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLUGIN } from "../../src/shell.ts";
import { type HostName, hosted } from "../hosts/hosts.ts";
import { reviewed } from "./reviews.ts";

/** The shop with its pull request, a spec, and a related repo whose own checkout is behind its origin. */
function set(host: HostName) {
  const w = hosted(host);
  w.env.TMPDIR = join(realpathSync(w.top), "tmp");
  mkdirSync(w.env.TMPDIR);
  w.write("docs/specs/carts.md", "# Carts\n");
  w.write("CLAUDE.md", "## Related repos\n\n- web (../web app): calls the shop's API\n- lost (../lost): gone\n");
  w.commit("docs: Say what carts do");
  w.git(["push", "-q"]);
  w.pull();
  const site = `${host}.com`;
  const bare = join(w.top, "served/acme/web.git");
  w.git(["init", "-q", "--bare", bare], w.top);
  const web = join(w.top, "web app");
  w.git(["clone", "-q", bare, web], w.top);
  w.write("cart.js", "save()\n", web);
  w.commit("feat: Call it", web);
  w.git(["push", "-q", "origin", "HEAD:main"], web);
  w.git(["remote", "set-url", "origin", `git@${site}:acme/web.git`], web);
  w.git(["fetch", "-q"], web);
  w.git(["remote", "set-head", "origin", "main"], web);
  const ahead = join(w.top, "ahead");
  w.git(["clone", "-q", bare, ahead], w.top);
  w.write("cart.js", "save(user)\n", ahead);
  w.commit("feat: Name who", ahead);
  w.git(["push", "-q", "origin", "HEAD:main"], ahead);

  const run = (args: string[], cwd?: string) => {
    const { status, stdout, stderr } = w.wbc(["review", "start", ...args], cwd);
    return status ? `${status}: ${stderr.trimEnd()}` : stdout.trimEnd();
  };
  /** What a line says after its name, in the brief or above it. */
  const line = (said: string, name: string) => new RegExp(`^(?:- )?${name}: (.*)$`, "m").exec(said)?.[1];
  const copies = () =>
    w
      .git(["worktree", "list"])
      .split("\n")
      .filter((each) => each.includes("scratch.")).length;
  const vault = realpathSync(w.vault);
  return { ...w, vault, web, ahead, run, line, copies, page: `https://${site}/acme` };
}

/** A plan's note, as `wbc` lists its branches. */
const plan = (status: string, ...lines: string[]) =>
  `---\ntype: plan\nstatus: ${status}\n---\n\n\`feat/saved-carts\` from \`main\` is a branch.\n\n## Branches\n\n${lines.join("\n")}\n`;

for (const host of ["github", "gitlab"] as const) {
  const [blob, to] = host === "github" ? ["blob", "-L"] : ["-/blob", "-"];

  test(`${host}: one command sets a review up, and says what to hand its drafter`, () => {
    const w = set(host);
    w.write("plans/next/next.md", plan("active", "1. a: `feat/next` from `feat/saved-carts`, needs a"), w.vault);
    w.write("plans/carts/carts.md", plan("active", "1. a: `feat/saved-carts` from `main`, needs nothing"), w.vault);
    w.write("plans/completed/old/old.md", plan("finished", "1. a: `feat/saved-carts` from `main`"), w.vault);
    const said = w.run(["7"]);
    const file = join(w.vault, "reviews/shop/active/shop-7.md");
    const code = join(w.env.TMPDIR ?? "", "review-shop-7");
    const base = w.git(["rev-parse", "main"]);
    assert.equal(w.line(said, "file"), file);
    assert.match(readFileSync(file, "utf8"), /^type: review$/m);
    assert.equal(w.line(said, "plan"), join(w.vault, "plans/carts/carts.md"));
    assert.equal(w.line(said, "head"), w.head());
    assert.equal(w.line(said, "code"), code);
    assert.equal(w.line(said, "Checkout"), code);
    assert.equal(w.line(said, "Diff"), `\`git diff ${base}\` in it`);
    const scratch = w.line(said, "Throwaway copy, which holds the change, to run things in") ?? "";
    assert.equal(w.git(["rev-parse", "HEAD"], scratch), w.head());
    assert.equal(w.line(said, "Follow"), join(PLUGIN, "skills/review/rules.md"));
    assert.equal(w.line(said, "Specs, in it"), "docs/specs");
    assert.equal(w.line(said, "Rules for a spec the change adds or edits"), join(PLUGIN, "skills/plan/spec-file.md"));
    const now = w.git(["rev-parse", "HEAD"], w.ahead);
    assert.match(
      said,
      new RegExp(
        `^- Related repos, fetched:\n  - web \\(.*/web app\\): calls the shop's API\\. Permalink: ${w.page}/web/${blob}/${now}/<path>#L<line>${to}<last line>\n  - lost \\(.*/lost\\): gone\\. No checkout there$`,
        "m",
      ),
    );
    assert.equal(w.line(said, "Permalink"), `${w.page}/shop/${blob}/${w.head()}/<path>#L<line>${to}<last line>`);
    assert.equal(w.line(said, "Commit last reviewed"), undefined);
  });

  test(`${host}: a review with nothing new says so, and one with something says where the last one stopped`, () => {
    const w = set(host);
    const file = reviewed(w);
    const was = w.head();
    const said = w.run([]);
    assert.match(said, new RegExp(`^nothing new since the last review, of ${was}$`, "m"));
    assert.equal(w.line(said, "file"), realpathSync(file));
    assert.equal(w.line(said, "code"), join(w.env.TMPDIR ?? "", "review-shop-7"));
    assert.doesNotMatch(said, /Follow/);
    assert.equal(w.copies(), 0);
    w.write("saved.py", "SAVED = []\n");
    w.commit("fix: Keep a list");
    w.git(["push", "-q"]);
    w.pull();
    const again = w.run(["feat/saved-carts"]);
    assert.equal(w.line(again, "Commit last reviewed"), was);
    assert.equal(w.copies(), 1);
  });

  test(`${host}: a pull request that's done has its review filed away, and one opened again has it back`, () => {
    const w = set(host);
    w.pull({ state: "closed" });
    assert.equal(w.run(["7"]), "#7 is closed, and has no review to file".replace("#", host === "github" ? "#" : "!"));
    assert.equal(existsSync(join(w.vault, "reviews")), false);
    reviewed(w);
    const filed = join(w.vault, "reviews/shop/closed/shop-7.md");
    assert.match(w.run(["7"]), new RegExp(`^.7 is closed\nfiled ${filed}$`));
    assert.match(w.run(["7"]), new RegExp(`^.7 is closed, its review filed already: ${filed}$`));
    w.pull();
    const back = join(w.vault, "reviews/shop/active/shop-7.md");
    assert.equal(w.line(w.run(["7"]), "file"), back);
    assert.match(readFileSync(back, "utf8"), /^status: active$/m);
    assert.equal(existsSync(filed), false);
  });

  test(`${host}: a link to another repo is reviewed in its checkout, asked about when there's none known`, () => {
    const w = set(host);
    assert.match(w.run([w.url], w.web), /^1: no checkout .*ask/);
    w.write("CLAUDE.md", "## Related repos\n\n- shop\n", w.web);
    const said = w.run([w.url], w.web);
    assert.equal(w.line(said, "checkout"), `${realpathSync(w.repo)}, where every \`wbc\` command for this review runs`);
    assert.equal(w.line(said, "file"), join(w.vault, "reviews/shop/active/shop-7.md"));
    assert.equal(w.line(said, "Specs, in it"), "docs/specs");
  });
}

test("local changes are set up the same way, with no file, and nothing changed is said", () => {
  const w = set("github");
  w.write("new.py", "x = 1\n");
  const said = w.run(["--local", "main"]);
  assert.match(said, /^The drafter's brief/);
  assert.equal(w.line(said, "Checkout"), realpathSync(w.repo));
  const [, base, patch = ""] = /^(\w+), and all that changed since is in (.*)$/.exec(w.line(said, "Base") ?? "") ?? [];
  assert.equal(base, w.git(["rev-parse", "main"]));
  assert.match(readFileSync(patch, "utf8"), /SAVED[\s\S]*\+x = 1/);
  const scratch = w.line(said, "Throwaway copy, which holds the change, to run things in") ?? "";
  assert.equal(readFileSync(join(scratch, "new.py"), "utf8"), "x = 1\n");
  assert.equal(w.line(said, "Specs, in it"), "docs/specs");
  assert.equal(w.line(said, "Permalink"), undefined);
  assert.equal(existsSync(join(w.vault, "reviews")), false);
  assert.match(w.run(["--local", "nope"]), /^1: no base nope here/);
  rmSync(join(w.repo, "new.py"));
  assert.match(w.run(["--local", "feat/saved-carts"]), /^1: nothing to review: .*no changes/);
  w.git(["rm", "-rq", "docs"]);
  assert.doesNotMatch(w.run(["--local"]), /Specs/);
});

test("where git can't make a copy, as in a sandbox, the review goes on without one", () => {
  const w = set("github");
  w.write("new.py", "x = 1\n");
  w.write(".git/worktrees", "");
  const said = w.run(["--local", "main"]);
  assert.equal(w.line(said, "Checkout"), realpathSync(w.repo));
  assert.match(w.line(said, "Throwaway copy") ?? said, /^none \(couldn't make a copy.*temp folder/);
});

test("a review needs a vault to keep its file in, and makes no copy without one", () => {
  const w = set("github");
  rmSync(join(w.home, ".claude/CLAUDE.md"), { force: true });
  assert.match(w.run(["7"]), /^1: .*vault/);
  assert.equal(existsSync(join(w.env.TMPDIR ?? "", "review-shop-7")), false);
});
