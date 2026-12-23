import assert from "node:assert/strict";
import { test } from "node:test";
import { hosted } from "../hosts/hosts.ts";
import { commentTests, posted, ticketCommentTests } from "./comments.ts";

commentTests("github");
ticketCommentTests("github");

test("a review's own words are reworded, and said to be what GitHub never deletes", () => {
  const w = hosted("github");
  posted(w);
  const own = `${w.url}#pullrequestreview-7010`;
  const { stderr, status } = w.wbc(["comment", "delete", own, "--leave-replies"]);
  assert.equal(status, 1);
  assert.match(stderr, /GitHub never deletes a review's own words once it's sent: `wbc comment edit` rewords them/);
  assert.deepEqual(w.writes(), []);
  const said = w.wbc(["comment", "edit", own, "--body-file", w.file("new.md", "One thing left.\n")]);
  assert.equal(said.stdout, `edited ${own}\nit said:\n  Two things to settle.\n`);
  const [call = ""] = w.writes();
  assert.match(call, /--method PUT .*repos\/acme\/shop\/pulls\/7\/reviews\/7010 /);
  assert.match(call, /\{"body":"One thing left\."\}/);
});

test("a comment is found by its link from the page of changed files too", () => {
  const w = hosted("github");
  const { finding } = posted(w);
  const said = w.wbc(["comment", "delete", `${w.url}/files#r9010`]);
  assert.match(said.stdout, new RegExp(`^deleted ${finding}\n`));
});

test("a thread GitHub gave only the start of may hold a reply", () => {
  const w = hosted("github");
  const { finding } = posted(w, { cut: true });
  const { status, stderr } = w.wbc(["comment", "delete", finding]);
  assert.equal(status, 1);
  assert.match(stderr, /not deleted: others may have written after it[\s\S]*more the host left out/);
  assert.deepEqual(w.writes(), []);
});
