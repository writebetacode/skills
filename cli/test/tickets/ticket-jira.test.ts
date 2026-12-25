import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { commented } from "../comments/comments.ts";
import { ticketTests } from "./tickets.ts";
import { tracked } from "./trackers.ts";

ticketTests("jira");

const NO_PROJECT = "✗ Error: No project could be found with key 'CART'.\n";
const filed = (w: ReturnType<typeof tracked>, ...more: string[]) =>
  w.wbc(["ticket", "create", "--title", "Take gift cards", "--body-file", w.file("b.md", "Pay by card.\n"), ...more]);

test("a project Jira doesn't have is refused with the ones it does, and nothing is filed", () => {
  const w = tracked("jira");
  w.answer("acli", "jira project view --key CART *", NO_PROJECT, 1);
  w.answer("acli", "jira project list *", [{ key: "SHOP" }, { key: "WEB" }]);
  const { status, stderr } = filed(w, "--in", "CART", "--type", "Bug");
  assert.equal(status, 1);
  assert.match(stderr, /Jira has no project CART\. It has: SHOP, WEB/);
  assert.match(filed(w, "--in", "jira", "--type", "Bug").stderr, /which project is it for\?.*one of: SHOP, WEB/);
  assert.deepEqual(w.writes(), []);
});

test("a type its project doesn't have is refused with the ones it does, and nothing is filed or changed", () => {
  const w = tracked("jira");
  const has = "It has: Epic, Task, Bug, Sub-task";
  assert.match(filed(w, "--in", "SHOP", "--type", "Story").stderr, new RegExp(`SHOP has no type Story\\. ${has}`));
  assert.match(filed(w, "--in", "SHOP").stderr, new RegExp(`a ticket in SHOP needs a --type\\. ${has}`));
  assert.match(w.wbc(["ticket", "edit", "SHOP-42", "--type", "Story"]).stderr, /SHOP has no type Story/);
  assert.deepEqual(w.writes(), []);
  // As the project spells it.
  assert.equal(filed(w, "--in", "SHOP", "--type", "bug").status, 0);
  assert.match(w.writes()[0] ?? "", /--type Bug /);
});

test("a status Jira refuses is told with the ones the project's tickets are in, though acli says all is well", () => {
  const w = tracked("jira");
  w.lists([{ status: "To Do" }, {}, { open: false }]);
  w.answer("acli", "jira workitem transition *", "✗ SHOP-42: No allowed transitions found for given status\n");
  const { status, stderr } = w.wbc(["ticket", "move", "SHOP-42", "Shipped"]);
  assert.equal(status, 1);
  assert.match(stderr, /SHOP-42 not moved to Shipped: .*No allowed transitions/);
  assert.match(stderr, /its project's tickets are in: To Do, In Progress, Done/);
});

test("closing takes the status of the done kind there is, and asks for one when there are several", () => {
  const w = tracked("jira");
  w.lists([{ open: false, status: "Released" }]);
  w.ticket({ open: false, status: "Released" });
  w.ticket({}, true);
  assert.equal(w.wbc(["ticket", "move", "SHOP-42", "close"]).status, 0);
  assert.match(w.writes()[0] ?? "", /--status Released --yes/);
  w.ticket();
  w.lists([
    { open: false, status: "Released" },
    { open: false, status: "Won't do" },
  ]);
  const { stderr } = w.wbc(["ticket", "move", "SHOP-42", "close"]);
  assert.match(stderr, /SHOP has several statuses for that, so name one: Released, Won't do/);
  assert.equal(w.writes().length, 1);
});

test("a body is written in Jira's own format, and one that holds more than words is left to Jira", () => {
  const w = tracked("jira");
  filed(w, "--in", "SHOP", "--type", "Task", "--parent", "SHOP-42");
  const [made = ""] = w.writes();
  assert.match(made, /--description \{"type":"doc","version":1,"content":\[\{"type":"paragraph"/);
  // Its parent goes in as it's filed: acli can't set one later.
  assert.match(made, /--parent SHOP-42/);
  const panel = { type: "panel", content: [{ type: "paragraph", content: [{ type: "text", text: "Heads up" }] }] };
  w.ticket({ body: { type: "doc", version: 1, content: [panel] } as unknown as string });
  const { status, stderr } = w.wbc(["ticket", "edit", "SHOP-42", "--body-file", w.file("n.md", "New\n")]);
  assert.equal(status, 1);
  assert.match(stderr, /what new text would lose \(panel\): change it in Jira/);
  assert.equal(w.writes().length, 1);
  // A line at its end leaves the rest as it was.
  w.answer("acli", "jira workitem link create *", "✗ not allowed\n", 1);
  w.there(12);
  w.wbc(["ticket", "link", "SHOP-42", "related", "SHOP-12"]);
  assert.match(w.writes().at(-1) ?? "", /"type":"panel".*"text":"Related: SHOP-12"/);
});

test("a search is Jira's own words, marks it reads as its own left out, and all of Jira needs something to go by", () => {
  const w = tracked("jira");
  w.answer("acli", "jira workitem search *", { issues: [] });
  assert.equal(w.wbc(["ticket", "find", 'cart: "Total" (null)', "--in", "jira", "--type", "Bug"]).stdout, "none\n");
  assert.match(w.log(), /--jql text ~ "cart Total null" AND statusCategory != Done AND issuetype = "Bug" ORDER BY/);
  const { status, stderr } = w.wbc(["ticket", "find", "--in", "jira", "--type", "Bug"]);
  assert.equal(status, 2);
  assert.match(stderr, /all of Jira is too much to list/);
});

test("a link to a ticket on another tracker is a line with its whole address", () => {
  const w = tracked("jira");
  const other = "https://github.com/acme/shop/issues/9";
  w.answer("gh", "issue view 9 *", { number: 9, title: "Refunds", url: other, state: "OPEN" });
  const { stdout } = w.wbc(["ticket", "link", "SHOP-42", "related", other]);
  assert.match(stdout, new RegExp(`^in its body, since Jira has no such link: Related: ${other}\n`));
  assert.match(w.writes().join("\n"), /"text":"https:\/\/github\.com\/acme\/shop\/issues\/9"/);
});

test("a comment posted on a Jira ticket is told by its own link, found by reading it back", () => {
  const w = tracked("jira");
  const { link } = commented(w, { after: [{ id: 8004, body: "Any news?", by: "dana" }] });
  const said = w.wbc(["ticket", "comment", "SHOP-42", "--body-file", w.file("c.md", "On it.\n")]);
  assert.equal(said.stdout.trim(), link(8002));
  assert.equal(w.writes().length, 1);
});

test("Jira's tickets are found by a status of its own, whatever that counts as, and by it alone in all of Jira", () => {
  const w = tracked("jira");
  w.answer("acli", "jira workitem search *", { issues: [] });
  const asked = () => /--jql (.*?) ORDER BY/.exec(w.log().trim().split("\n").at(-1) ?? "")?.[1];
  assert.equal(w.wbc(["ticket", "find", "--in", "jira", "--status", "In Review"]).stdout, "none\n");
  assert.equal(asked(), 'status = "In Review"');
  w.wbc(["ticket", "find", "--in", "SHOP", "--status", "Done", "--state", "closed"]);
  assert.equal(asked(), 'project = "SHOP" AND statusCategory = Done AND status = "Done"');
  w.wbc(["ticket", "find", "--in", "jira", "--assignee", "dana@example.com"]);
  assert.equal(asked(), 'statusCategory != Done AND assignee = "dana@example.com"');
});

test("taking someone off a Jira ticket leaves it with anyone else it's assigned to", () => {
  const w = tracked("jira");
  w.ticket({ assignee: "dana" });
  for (const who of ["me", "sam@example.com"])
    assert.match(w.wbc(["ticket", "edit", "SHOP-42", "--unassign", who]).stderr, /SHOP-42 is assigned to Dana, not /);
  // Nor does the rest of the change go without it.
  assert.equal(w.wbc(["ticket", "edit", "SHOP-42", "--title", "New", "--unassign", "me"]).status, 1);
  assert.deepEqual(w.writes(), []);
  for (const who of ["dana", "Dana@example.com"])
    assert.equal(w.wbc(["ticket", "edit", "SHOP-42", "--unassign", who]).status, 0);
  assert.equal(w.writes().length, 2);
  w.ticket({ assignee: "none" });
  assert.match(w.wbc(["ticket", "edit", "SHOP-42", "--unassign", "me"]).stderr, /SHOP-42 is assigned to nobody/);
});

test("with acli missing, that's what is said, never that there's no ticket", () => {
  const w = tracked("jira");
  rmSync(join(w.tools, "acli"));
  w.env.PATH = `${w.tools}:/usr/bin:/bin`;
  assert.match(w.wbc(["ticket", "view", "SHOP-42"]).stderr, /acli isn't installed: https:/);
});

test("a change Jira took half of says which half", () => {
  const w = tracked("jira");
  w.there(43);
  w.lists([{ status: "Done", open: false }]);
  w.answer("acli", "jira workitem transition *", "✗ Error: No allowed transitions found\n", 1);
  w.answer("acli", "jira workitem assign *", "✗ Error: User 'dana' not found\n", 1);
  assert.match(
    w.wbc(["ticket", "move", "SHOP-42", "close", "--duplicate-of", "SHOP-43"]).stderr,
    /No allowed transitions found\nit's linked as a duplicate of SHOP-43 already/,
  );
  assert.match(
    w.wbc(["ticket", "edit", "SHOP-42", "--title", "New", "--assign", "dana"]).stderr,
    /'dana' not found\nthe rest of it is changed already/,
  );
  assert.doesNotMatch(w.wbc(["ticket", "edit", "SHOP-42", "--assign", "dana"]).stderr, /changed already/);
});
