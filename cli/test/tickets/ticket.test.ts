import assert from "node:assert/strict";
import { test } from "node:test";
import { placeOf, ticketAt } from "../../src/hosts/pick.ts";
import { ticketTests } from "./tickets.ts";
import { tracked } from "./trackers.ts";

ticketTests("github");

test("a pull request's number is said to be one, not shown as a ticket", () => {
  const w = tracked("github");
  w.answer("gh", "issue view 7 *", {
    number: 7,
    title: "x",
    url: "https://github.com/acme/shop/pull/7",
    state: "OPEN",
  });
  assert.match(w.wbc(["ticket", "view", "7"]).stderr, /#7 is a pull request, not a ticket/);
});

test("a type is Jira's alone: elsewhere it's in the title", () => {
  const w = tracked("github");
  const body = w.file("b.md", "Words\n");
  for (const args of [
    ["create", "--title", "x", "--body-file", body, ...w.place],
    ["edit", "42"],
    ["find", "x", ...w.place],
  ])
    assert.match(w.wbc(["ticket", ...args, "--type", "Bug"]).stderr, /type in the title/);
  assert.deepEqual(w.writes(), []);
});

test("why a ticket was closed is its status, and one closed as not planned is moved there by name", () => {
  const w = tracked("github");
  const closed = { number: 42, title: "x", url: w.url42, state: "CLOSED", stateReason: "NOT_PLANNED" };
  w.answer("gh", "issue view 42 *", closed);
  w.ticket({}, true);
  assert.match(w.wbc(["ticket", "move", "42", "not planned"]).stdout, /^#42 is closed, not planned: /);
  assert.match(w.writes()[0] ?? "", /issue close 42 .*--reason not planned/);
});

test("a ticket's tracker is told by the shape of its key or its link", () => {
  const w = tracked("github");
  const shop = { host: "github", site: "github.com", path: "acme/shop" };
  const at = (given: string) => ticketAt(w.repo, given);
  assert.deepEqual(at("shop-42"), { place: { host: "jira", project: "SHOP" }, key: "SHOP-42" });
  for (const link of [
    "browse/SHOP-42",
    "jira/software/projects/SHOP/boards/1?selectedIssue=SHOP-42",
    "jira/browse/SHOP-42?x=1",
    "jira/software/c/projects/SHOP/issues/SHOP-42",
    "jira/software/c/projects/SHOP/issues/?jql=project%20%3D%20SHOP&selectedIssue=SHOP-42",
    "jira/core/projects/SHOP/board?selectedIssue=SHOP-42",
    "jira/servicedesk/projects/SHOP/queues/custom/12/SHOP-42",
    "projects/SHOP/issues/SHOP-42?filter=allopenissues",
    "servicedesk/customer/portal/3/SHOP-42",
  ])
    assert.deepEqual(at(`https://acme.atlassian.net/${link}`)?.key, "SHOP-42");
  for (const given of ["42", "#42"]) assert.deepEqual(at(given), { place: shop, key: "#42" });
  assert.deepEqual(at("acme/web#3"), { place: { ...shop, path: "acme/web" }, key: "#3" });
  assert.deepEqual(at("https://gitlab.com/a/b/c/-/issues/3"), {
    place: { host: "gitlab", site: "gitlab.com", path: "a/b/c" },
    key: "#3",
  });
  for (const neither of [
    "&5",
    "shop#3",
    "cart",
    "https://github.com/acme/shop/pull/7",
    "https://github.com/acme/shop/tree/SHOP-42",
  ])
    assert.equal(at(neither), undefined);
});

test("where a ticket goes: the place named, else where the branch's ticket is, else the user says", () => {
  const w = tracked("github");
  const shop = { host: "github", site: "github.com", path: "acme/shop" };
  assert.throws(() => placeOf(w.repo), /GitHub, for acme\/shop → --in github\), else ask, your guess --in github/);
  assert.equal(w.wbc(["ticket", "find", "cart"]).status, 4);
  for (const own of ["github", "GitHub"]) assert.deepEqual(placeOf(w.repo, own), shop);
  assert.throws(() => placeOf(w.repo, "gitlab"), /this repo isn't on gitlab: --in takes the link/);
  assert.deepEqual(placeOf(w.repo, "SHOP"), { host: "jira", project: "SHOP" });
  assert.deepEqual(placeOf(w.repo, "jira"), { host: "jira" });
  assert.deepEqual(placeOf(w.repo, "acme/web"), { ...shop, path: "acme/web" });
  assert.deepEqual(placeOf(w.repo, "https://gitlab.acme.test/a/b/"), {
    host: "gitlab",
    site: "gitlab.acme.test",
    path: "a/b",
  });
  for (const odd of ["shop", "https://example.com/a/b"]) assert.throws(() => placeOf(w.repo, odd), /--in takes/);
  w.git(["switch", "-qc", "feat/shop-12-gift-cards"]);
  assert.deepEqual(placeOf(w.repo), { host: "jira", project: "SHOP" });
  w.git(["switch", "-qc", "feat/12-gift-cards"]);
  assert.deepEqual(placeOf(w.repo), shop);
  w.git(["remote", "remove", "origin"]);
  assert.throws(() => placeOf(w.repo), /this repo has no origin: --in the tracker the user named, else ask/);
});

test("Close takes --duplicate-of", () => {
  const w = tracked("github");
  w.there(12);
  w.ticket({ open: false });
  w.ticket({}, true);
  const { status, stderr } = w.wbc(["ticket", "move", w.key(42), "Close", "--duplicate-of", w.key(12)]);
  assert.equal(status, 0, stderr);
});
