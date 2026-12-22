import assert from "node:assert/strict";
import { test } from "node:test";
import { splice } from "../src/pull.ts";
import { hosted } from "./hosts.ts";
import { pullTests } from "./pulls.ts";

const START = "<!-- pr-body:start -->";
const END = "<!-- pr-body:end -->";

pullTests("github");

test("a description with no markers gets the section on top, and broken ones are left to a person", () => {
  assert.equal(splice("Theirs\n", "Mine"), `${START}\nMine\n${END}\n\nTheirs\n`);
  assert.equal(splice("", "Mine"), `${START}\nMine\n${END}\n`);
  for (const broken of [START, END, `${END}\n${START}`, `${START}\n${START}\n${END}`])
    assert.throws(() => splice(broken, "Mine"), /markers are broken/);
});

test("a merge's subject takes the (#7) ending where the base's history has it", () => {
  const w = hosted("github");
  w.answer("gh", "pr merge *", "");
  w.git(["switch", "-q", "main"]);
  for (const name of ["a", "b"]) {
    w.write(name, name);
    w.commit(`feat: Add ${name} (#${name === "a" ? 1 : 2})`);
  }
  w.git(["push", "-q", "origin", "main"]);
  w.pull({ state: "merged" });
  w.pull({}, true);
  assert.match(w.wbc(["pr", "merge", "7", "--why", "One"]).stdout, /feat: Save carts for later \(#7\)\n/);
});

test("another repo's pull request is read by its link, and merged only from its own checkout", () => {
  const w = hosted("github");
  const other = "https://github.example.com/acme/web/pull/7";
  w.answer("gh", "auth status --hostname github.example.com", "ok\n");
  assert.equal(w.wbc(["pr", "view", other]).status, 0);
  assert.match(w.log(), /gh pr view 7 --repo github\.example\.com\/acme\/web /);
  assert.match(w.log(), /gh api user --hostname github\.example\.com/);
  assert.match(w.wbc(["pr", "merge", other, "--why", "One"]).stderr, /is another repo's: run this in its checkout/);
});
