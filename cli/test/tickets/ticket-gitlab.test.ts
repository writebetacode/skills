import assert from "node:assert/strict";
import { test } from "node:test";
import { ticketTests } from "./tickets.ts";
import { tracked } from "./trackers.ts";

ticketTests("gitlab");

test("a GitLab ticket's parent is an epic, of its own group unless another is named", () => {
  const w = tracked("gitlab");
  const epic = (group: string, iid: number) => {
    const url = `https://gitlab.com/groups/${group}/-/epics/${iid}`;
    w.answer("glab", `api groups/${encodeURIComponent(group)}/epics/${iid} *`, {
      id: 900 + iid,
      title: "Carts",
      web_url: url,
    });
    return url;
  };
  const url = epic("acme", 6);
  assert.match(w.wbc(["ticket", "link", "#42", "parent", "&6"]).stdout, /^#42 is under &6 now/);
  assert.match(w.writes()[0] ?? "", /--method PUT .*issues\/42 .*\n.*"epic_id":906/);
  assert.match(w.wbc(["ticket", "link", "#42", "parent", url]).stdout, /^#42 is under /);
  epic("acme/tools", 7);
  assert.match(w.wbc(["ticket", "link", "#42", "parent", "acme/tools&7"]).stdout, /^#42 is under /);
  const { stderr } = w.wbc(["ticket", "view", "&6"]);
  assert.match(stderr, /&6 is an epic, which can only be a ticket's parent here/);
  // Any other parent is a line in the body.
  w.there(12);
  assert.match(
    w.wbc(["ticket", "link", "#42", "parent", "#12"]).stdout,
    /^in its body, since GitLab takes no such parent: Parent: #12/,
  );
  epic("acme", 5);
  assert.match(w.wbc(["ticket", "link", "#42", "parent", "&5", "--remove"]).stdout, /^#42 is no longer under &5/);
  assert.match(w.writes().at(-1) ?? "", /"epic_id":0/);
});

test("whoever else a GitLab ticket is assigned to stays, since it takes them all at once", () => {
  const w = tracked("gitlab");
  w.answer("glab", "api users[?]username=dana *", [{ id: 2, username: "dana" }]);
  w.answer("glab", "api users[?]username=sam *", []);
  w.wbc(["ticket", "edit", "42", "--assign", "@dana"]);
  assert.match(w.writes()[0] ?? "", /"assignee_ids":\[1,2\]/);
  assert.match(w.wbc(["ticket", "edit", "42", "--assign", "sam"]).stderr, /GitLab has nobody called sam/);
  assert.equal(w.writes().length, 1);
});

test("only an epic has GitLab tickets under it", () => {
  const w = tracked("gitlab");
  w.there(12);
  const { status, stderr } = w.wbc(["ticket", "find", "--parent", "#12"]);
  assert.equal(status, 1);
  assert.match(stderr, /GitLab's tickets have only an epic as their parent, and #12 isn't one/);
});

test("a label a project lacks is refused on a ticket too, never made", () => {
  const w = tracked("gitlab");
  const lacks = /acme\/shop has no label bgu, and GitLab would make a new one: /;
  assert.match(w.wbc(["ticket", "edit", "42", "--label", "cart", "--label", "bgu"]).stderr, lacks);
  const file = w.file("b.md", "Pay by card.\n");
  const filing = ["ticket", "create", "--title", "x", "--body-file", file, "--label", "bgu", ...w.place];
  assert.match(w.wbc(filing).stderr, lacks);
  assert.deepEqual(w.writes(), []);
});
