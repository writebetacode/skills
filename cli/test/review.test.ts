import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { hosted } from "./hosts.ts";
import { reviewed, reviewTests } from "./reviews.ts";

const handed = (call = "") => JSON.parse(call.slice(call.indexOf("\n")).trim());
reviewTests("github");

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
  assert.equal(w.wbc(["review", "post", file]).stderr, "");
  const [same, gone, far] = w.writes().map((call) => handed(call).position);
  assert.deepEqual([same.old_path, same.new_path, same.old_line, same.new_line], ["old.py", "new.py", 2, 3]);
  assert.deepEqual([gone.new_path, gone.old_line, gone.new_line], ["gone file.py", 1, undefined]);
  assert.equal(far, undefined);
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
