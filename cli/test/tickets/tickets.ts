// What `wbc` does with a ticket, the same on each tracker.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fromAdf, toAdf } from "../../src/hosts/adf.ts";
import { commented } from "../comments/comments.ts";
import { type Tracked, type TrackerName, tracked } from "./trackers.ts";

const NAMED = { github: "GitHub", gitlab: "GitLab", jira: "Jira" };
const TITLE = "fix: Show a zero total for an empty cart";

export function ticketTests(tracker: TrackerName) {
  const isJira = tracker === "jira";
  const title = isJira ? "Show a zero total for an empty cart" : TITLE;
  const says = (w: Tracked, args: string[]) => {
    const { status, stdout, stderr } = w.wbc(["ticket", ...args]);
    assert.equal(status, 0, stderr);
    return stdout.trimEnd();
  };
  const refuses = (w: Tracked, args: string[], why: RegExp, status = 1) => {
    const said = w.wbc(["ticket", ...args]);
    assert.equal(said.status, status, said.stdout);
    assert.match(said.stderr, why);
    return said.stderr;
  };
  /** What a write handed over, whichever way its tracker takes it. */
  const sent = (w: Tracked) => w.writes().join("\n");
  const filing = (w: Tracked, ...more: string[]) => [
    ...["create", "--title", "Take gift cards", "--body-file", w.file("body.md", "## Description\n\nPay by card.\n")],
    ...(isJira ? ["--type", "Task"] : []),
    ...w.place,
    ...more,
  ];

  test(`${tracker}: a ticket is shown the same way, by its key or its link`, () => {
    const w = tracked(tracker);
    const parent = { github: "parent #40", gitlab: "parent &5", jira: "parent SHOP-40" }[tracker];
    const shown = `${w.key(42)} ${title}
url: ${w.url42}
state: open${isJira ? ", In Progress" : ""}
${isJira ? "type: Bug\npriority: High\n" : ""}assigned: you (${isJira ? "Eval User" : "eval-user"})
labels: bug
links: ${parent}, blocks ${w.key(12)}

## Description

An empty cart shows no total.`;
    for (const given of [w.key(42), w.url42, ...(isJira ? ["shop-42"] : ["42", "acme/shop#42"])])
      assert.equal(says(w, ["view", given]), shown, given);
    const at = isJira ? "2026-12-15T10:00:00.000+0000" : /2026-12-15T10:00:00(\.000)?Z/.source;
    assert.match(
      says(w, ["view", w.key(42), "--comments"]),
      new RegExp(
        `shows no total\\.\\n\\ncomments:\\n- ${isJira ? "D" : "d"}ana, ${at.replace("+", "\\+")}, \\S+:\\n  Seen on mobile too\\.$`,
      ),
    );
    w.ticket({ open: false, assignee: "none", links: [], body: "" });
    const bare = says(w, ["view", w.key(42)]);
    assert.match(bare, isJira ? /^state: closed, Done$/m : /^state: closed$/m);
    assert.match(bare, /^assigned: nobody$/m);
    assert.doesNotMatch(bare, /^links: .*blocks/m);
    assert.deepEqual(w.writes(), []);
  });

  test(`${tracker}: a ticket that isn't there, or a key of no tracker's shape, is said`, () => {
    const w = tracked(tracker);
    w.gone(9);
    refuses(w, ["view", w.key(9)], new RegExp(`no ticket ${w.key(9)} there`));
    refuses(w, ["view", "cart"], /cart is neither a ticket's key nor its link/, 2);
    refuses(w, ["view", "https://example.com/42"], /is neither a ticket's key nor its link/, 2);
  });

  test(`${tracker}: tickets are found by words, state, label and whose they are, a line each`, () => {
    const w = tracked(tracker);
    w.lists([{}, { number: 41, title: "Carts empty themselves", assignee: "dana" }, { number: 40, assignee: "none" }]);
    const state = isJira ? "In Progress" : "open";
    const [dana, first] = isJira ? ["Dana", "Eval User"] : ["dana", "eval-user"];
    assert.equal(
      says(w, ["find", "empty cart", ...w.place]),
      `${w.key(42)} ${title} (${state}, you) ${w.url42}
${w.key(41)} Carts empty themselves (${state}, ${dana}) ${w.link(41)}
${w.key(40)} ${title} (${state}, nobody) ${w.link(40)}`,
      first,
    );
    const asked = () =>
      w
        .log()
        .split("\n")
        .filter((line) => line.includes("list") || /search|issues\?/.test(line))
        .at(-1);
    const open = {
      github: /issue list .*--search empty cart .*--state open/,
      gitlab: /search=empty%20cart.*state=opened|state=opened.*search=empty%20cart/,
      jira: /project = "SHOP" AND text ~ "empty cart" AND statusCategory != Done/,
    }[tracker];
    assert.match(asked() ?? "", open);
    says(w, ["find", ...w.place, "--state", "all", "--mine", "--label", "bug"]);
    const mine = {
      github: /--state all .*--assignee @me .*--label bug/,
      gitlab: /^(?!.*state=).*assignee_username=eval-user.*labels=bug/,
      jira: /project = "SHOP" AND assignee = currentUser\(\) AND labels = "bug" ORDER BY updated DESC/,
    }[tracker];
    assert.match(asked() ?? "", mine);
    says(w, ["find", ...w.place, "--state", "closed"]);
    const closed = { github: /--state closed/, gitlab: /state=closed/, jira: /AND statusCategory = Done ORDER/ }[
      tracker
    ];
    assert.match(asked() ?? "", closed);
    refuses(w, ["find", ...w.place, "--state", "done"], /--state: open, closed or all/, 2);
    w.lists([]);
    assert.equal(says(w, ["find", "nothing", ...w.place]), "none");
    assert.deepEqual(w.writes(), []);
  });

  test(`${tracker}: tickets are found by who they're assigned to and the parent they're under`, () => {
    const w = tracked(tracker);
    w.lists([{ number: 41, assignee: "dana" }]);
    const asked = () =>
      w
        .log()
        .split("\n")
        .filter((line) => /issue list|workitem search|issues[?]/.test(line))
        .at(-1) ?? "";
    says(w, ["find", ...w.place, "--assignee", "dana"]);
    const dana = { github: /--assignee dana /, gitlab: /assignee_username=dana&/, jira: /AND assignee = "dana" ORDER/ };
    assert.match(asked(), dana[tracker]);
    refuses(w, ["find", ...w.place, "--assignee", "dana", "--mine"], /--mine and --assignee: one or the other/, 2);

    // GitLab's only parents are epics. With no --in, it's looked for where its parent is.
    if (tracker === "gitlab")
      w.answer("glab", "api groups/acme/epics/12 *", {
        ...{ id: 906, title: "Carts", web_url: "https://gitlab.com/groups/acme/-/epics/12" },
      });
    else w.there(12);
    const parent = tracker === "gitlab" ? "&12" : isJira ? "SHOP-12" : "acme/shop#12";
    const under = {
      github: /--repo github.com\/acme\/shop --search parent-issue:acme\/shop#12 sort:updated-desc /,
      gitlab: /projects\/acme%2Fshop\/issues[?].*epic_id=906&/,
      jira: /project = "SHOP" AND statusCategory != Done AND parent = "SHOP-12" ORDER/,
    }[tracker];
    says(w, ["find", "--parent", parent]);
    assert.match(asked(), under);
    says(w, ["find", ...w.place, "--parent", parent]);
    assert.match(asked(), under);
    const elsewhere = isJira ? "https://github.com/acme/shop/issues/9" : "SHOP-9";
    if (isJira) w.answer("gh", "issue view 9 *", { number: 9, title: "x", url: elsewhere, state: "OPEN" });
    else {
      w.answer("acli", "jira auth status*", "✓ Authenticated\n  Site: acme.atlassian.net\n  Email: eval@example.com\n");
      w.answer("acli", "jira workitem view SHOP-9 *", {
        key: "SHOP-9",
        fields: { summary: "x", status: { name: "To Do" } },
      });
    }
    refuses(
      w,
      ["find", ...w.place, "--parent", elsewhere],
      /9 isn't on (GitHub|GitLab|Jira), so nothing there is under it/,
    );
    if (!isJira) refuses(w, ["find", ...w.place, "--status", "Done"], /only Jira's tickets have statuses/);
    assert.deepEqual(w.writes(), []);
  });

  test(`${tracker}: a search cut short says there may be more`, () => {
    const w = tracked(tracker);
    const many = (count: number) => Array.from({ length: count }, (_, i) => ({ number: 100 - i }));
    w.lists(many(20));
    assert.doesNotMatch(says(w, ["find", "cart", ...w.place]), /more/);
    w.lists(many(21));
    const cut = says(w, ["find", "cart", ...w.place]).split("\n");
    assert.equal(cut.length, 21);
    assert.match(cut.at(-1) ?? "", /^there may be more: .*20/);
  });

  test(`${tracker}: a ticket is filed whole and assigned to you, its URL told`, () => {
    const w = tracked(tracker);
    assert.equal(says(w, filing(w, "--label", "bug", "--label", "cart")), `filed ${w.key(43)}: ${w.link(43)}`);
    const [only, ...others] = w.writes();
    assert.deepEqual(others, []);
    assert.match(only ?? "", /Take gift cards/);
    assert.match(only ?? "", /Pay by card\./);
    assert.match(
      only ?? "",
      { github: /--assignee @me/, gitlab: /"assignee_ids":\[1\]/, jira: /--assignee @me/ }[tracker],
    );
    assert.match(only ?? "", /bug.*cart/s);
    const [, , , , file = ""] = filing(w);
    refuses(w, ["create", "--title", "x", ...w.place], /needs a --title and a --body-file/, 2);
    refuses(w, ["create", "--title", "x", "--body-file", `${file}.none`, ...w.place], /no such file/);
    refuses(w, ["create", "--title", "x", "--body-file", w.file("empty.md", "\n"), ...w.place], /is empty/);
    assert.equal(w.writes().length, 1);
  });

  test(`${tracker}: a new ticket's links are its tracker's own, or a line in its body where it has none`, () => {
    const w = tracked(tracker);
    w.there(12);
    const said = says(w, filing(w, "--blocks", w.key(12), "--related", w.key(42)));
    assert.match(said, new RegExp(`^filed ${w.key(43)}: .*\\nlinked: blocks ${w.key(12)}`));
    const calls = sent(w);
    const blocks = {
      github: /issue edit 43 .*--add-blocking https:\/\/github\.com\/acme\/shop\/issues\/12/,
      gitlab: /issues\/43\/links .*\n.*"target_project_id":"acme\/shop","target_issue_iid":12,"link_type":"blocks"/,
      jira: /workitem link create --out SHOP-43 --in SHOP-12 --type Blocks --yes/,
    }[tracker];
    assert.match(calls, blocks);
    if (tracker === "github") {
      assert.match(said, /\nin its body, since GitHub has no such link: Related: #42$/);
      assert.match(w.writes()[0] ?? "", /Pay by card\.\n +\n +Related: #42/);
    } else {
      assert.match(said, new RegExp(`related ${w.key(42)}$`));
      assert.match(
        calls,
        isJira ? /--out SHOP-43 --in SHOP-42 --type Relates/ : /"target_issue_iid":42,"link_type":"relates_to"/,
      );
      assert.doesNotMatch(calls, /Related:/);
    }
    // One that isn't there stops it before anything is filed.
    const before = w.writes().length;
    w.gone(99);
    refuses(w, filing(w, "--blocks", w.key(99)), new RegExp(`no ticket ${w.key(99)} there`));
    assert.equal(w.writes().length, before);
  });

  test(`${tracker}: a link the tracker refuses becomes a line at the end of the body, the rest as it was`, () => {
    const w = tracked(tracker);
    const refusal = {
      github: "issue edit 42 *--add-blocked-by*",
      gitlab: "api --method POST *issues/42/links *",
      jira: "jira workitem link create *",
    };
    w.answer(w.cli, refusal[tracker], "403 Forbidden: not on your plan\n", 1);
    w.there(13);
    assert.match(
      says(w, ["link", w.key(42), "blocked-by", w.key(13)]),
      new RegExp(
        `^in its body, since ${NAMED[tracker]} refused the link: Blocked by: ${w.key(13)}\\n.*not on your plan`,
      ),
    );
    const last = w.writes().at(-1) ?? "";
    assert.match(last, /An empty cart shows no total\./);
    assert.match(last, new RegExp(`Blocked by: ${w.key(13)}`));
  });

  test(`${tracker}: a link is added once and taken off again`, () => {
    const w = tracked(tracker);
    const pair = [w.key(42), "blocks", w.key(12)];
    w.there(12);
    assert.equal(says(w, ["link", ...pair]), `${w.key(42)} blocks ${w.key(12)} already: ${w.url42}`);
    assert.deepEqual(w.writes(), []);
    assert.equal(says(w, ["link", ...pair, "--remove"]), `${w.key(42)} no longer blocks ${w.key(12)}: ${w.url42}`);
    const off = {
      github: /issue edit 42 .*--remove-blocking https:\/\/github\.com\/acme\/shop\/issues\/12/,
      gitlab: /--method DELETE projects\/acme%2Fshop\/issues\/42\/links\/20001/,
      jira: /workitem link delete --id 20001 --yes/,
    }[tracker];
    assert.match(sent(w), off);
    w.ticket({ links: [] });
    refuses(w, ["link", ...pair, "--remove"], /has no such link/);
    assert.equal(says(w, ["link", ...pair]), `${w.key(42)} blocks ${w.key(12)} now: ${w.url42}`);
    refuses(w, ["link", w.key(42), "near", w.key(12)], /blocks, blocked-by, related or parent/, 2);
    refuses(w, ["link", w.key(42), "blocks", w.key(42)], /itself/, 2);
  });

  test(`${tracker}: an edit changes only what it's given`, () => {
    const w = tracked(tracker);
    assert.equal(says(w, ["edit", w.key(42), "--title", "Empty carts total zero"]), `${w.url42}\nchanged: its title`);
    const [titled = ""] = w.writes();
    assert.match(titled, /Empty carts total zero/);
    assert.doesNotMatch(titled, /label|assign|descr|body/i);
    assert.equal(
      says(w, [
        "edit",
        w.key(42),
        "--label",
        "cart",
        "--unlabel",
        "bug",
        "--assign",
        "me",
        "--body-file",
        w.file("b.md", "New words\n"),
      ]),
      `${w.url42}\nchanged: its body, its labels, who it's assigned to`,
    );
    const rest = w.writes().slice(1).join("\n");
    assert.match(rest, /New words/);
    const label = {
      github: /--add-label cart --remove-label bug/,
      gitlab: /"add_labels":"cart","remove_labels":"bug"/,
      jira: /--labels cart --remove-labels bug/,
    }[tracker];
    assert.match(rest, label);
    assert.match(
      rest,
      {
        github: /--add-assignee @me/,
        gitlab: /"assignee_ids":\[1\]/,
        jira: /workitem assign --key SHOP-42 --assignee @me --yes/,
      }[tracker],
    );
    says(w, ["edit", w.key(42), "--unassign", "me"]);
    assert.match(
      w.writes().at(-1) ?? "",
      {
        github: /--remove-assignee @me/,
        gitlab: /"assignee_ids":\[0?\]/,
        jira: /workitem assign --key SHOP-42 --remove-assignee --yes/,
      }[tracker],
    );
    const sentSoFar = w.writes().length;
    refuses(w, ["edit", w.key(42)], /say what to change/, 2);
    refuses(w, ["edit", w.key(42), w.key(41), "--title", "x"], /one thing too many/, 2);
    assert.equal(w.writes().length, sentSoFar);
  });

  test(`${tracker}: a comment is posted whole, its link told`, () => {
    const w = tracked(tracker);
    const said = says(w, [
      "comment",
      w.key(42),
      "--body-file",
      w.file("c.md", 'It\'s `null` "again".\n\nOn mobile.\n'),
    ]);
    const link = {
      github: `${w.url42}#issuecomment-9100`,
      gitlab: `${w.url42}#note_9100`,
      jira: w.url42,
    }[tracker];
    assert.equal(said, link);
    const [call = "", ...others] = w.writes();
    assert.deepEqual(others, []);
    for (const words of [/null/, /again/, /On mobile\./]) assert.match(call, words);
    refuses(w, ["comment", w.key(42)], /needs a --body-file/, 2);
    refuses(w, ["comment", w.key(42), "--body-file", w.file("e.md", " \n")], /is empty/);
    assert.equal(w.writes().length, 1);
  });

  test(`${tracker}: a comment of yours that's the last one there already isn't posted again`, () => {
    const w = tracked(tracker);
    const body = "See [the **cart**](https://e.co/r):\n\n* one\n* two";
    const { link } = commented(w, { after: [{ id: 8003, body: tracker === "jira" ? fromAdf(toAdf(body)) : body }] });
    const comment = (text: string) => ["comment", w.key(42), "--body-file", w.file("c.md", `${text}\n`)];
    assert.equal(says(w, comment(body)), `${link(8003)}\nthere already, so not posted again`);
    assert.deepEqual(w.writes(), []);
    // Said by you before, and not last.
    says(w, comment("On it."));
    assert.equal(w.writes().length, 1);
  });

  test(`${tracker}: a line that links in a body is added once`, () => {
    const w = tracked(tracker);
    const other = isJira ? "https://github.com/acme/shop/issues/9" : "SHOP-9";
    w.answer("gh", "issue view 9 *", { number: 9, title: "Refunds", url: other, state: "OPEN" });
    w.answer("acli", "jira auth status*", "✓ Authenticated\n  Site: acme.atlassian.net\n  Email: eval@example.com\n");
    if (!isJira) w.answer("acli", "jira workitem view SHOP-9 *", { key: "SHOP-9", fields: { summary: "Refunds" } });
    const line = `Related: ${isJira ? other : "https://acme.atlassian.net/browse/SHOP-9"}`;
    w.ticket({ body: `Carts.\n\n${line}` });
    assert.match(says(w, ["link", w.key(42), "related", other]), new RegExp(`^in its body already: ${line}\n`));
    assert.deepEqual(w.writes(), []);
  });

  test(`${tracker}: close and reopen are read however they're typed`, () => {
    const w = tracked(tracker);
    w.lists([{ open: false, status: "Done" }]);
    w.ticket({ open: false });
    w.ticket({}, true);
    assert.match(says(w, ["move", w.key(42), "Close"]), / is closed/);
    w.lists([{ status: "To Do" }]);
    w.ticket({ status: "To Do" });
    w.ticket({ open: false }, true);
    assert.match(says(w, ["move", w.key(42), "REOPEN"]), / is open/);
    assert.equal(w.writes().length, 2);
  });

  test(`${tracker}: a ticket is closed and reopened, and one there already is left alone`, () => {
    const w = tracked(tracker);
    w.lists([{ open: false, status: "Done" }]);
    w.ticket({ open: false });
    w.ticket({}, true);
    assert.equal(says(w, ["move", w.key(42), "close"]), `${w.key(42)} is closed${isJira ? ", Done" : ""}: ${w.url42}`);
    const closing = {
      github: /^gh issue close 42 --repo github\.com\/acme\/shop$/m,
      gitlab: /--method PUT projects\/acme%2Fshop\/issues\/42 .*\n.*"state_event":"close"/,
      jira: /workitem transition --key SHOP-42 --status Done --yes/,
    }[tracker];
    assert.match(sent(w), closing);
    const count = w.writes().length;
    assert.match(says(w, ["move", w.key(42), "close"]), /closed.* already/);
    assert.equal(w.writes().length, count);
    w.lists([{ status: "To Do" }]);
    w.ticket({ status: "To Do" });
    w.ticket({ open: false }, true);
    assert.equal(says(w, ["move", w.key(42), "reopen"]), `${w.key(42)} is open${isJira ? ", To Do" : ""}: ${w.url42}`);
    const opening = { github: /gh issue reopen 42 /, gitlab: /"state_event":"reopen"/, jira: /--status To Do --yes/ }[
      tracker
    ];
    assert.match(w.writes().at(-1) ?? "", opening);
  });

  test(`${tracker}: a move the tracker took but didn't make is said, with where it can go`, () => {
    const w = tracked(tracker);
    w.lists([{ status: "To Do" }, {}, { open: false }]);
    const said = refuses(w, ["move", w.key(42), "Shipped"], new RegExp(`${w.key(42)} not moved to Shipped`));
    const there = {
      github: /GitHub has: open, closed, not planned/,
      gitlab: /GitLab has: open, closed/,
      jira: /its project's tickets are in: To Do, In Progress, Done/,
    }[tracker];
    assert.match(said, there);
    if (!isJira) assert.deepEqual(w.writes(), []);
    refuses(w, ["move", w.key(42), "close"], /not closed: it's still (open|In Progress)/);
  });

  test(`${tracker}: a duplicate is closed as one of the other`, () => {
    const w = tracked(tracker);
    w.lists([{ open: false, status: "Done" }]);
    w.there(12);
    w.ticket({ open: false });
    w.ticket({}, true);
    says(w, ["move", w.key(42), "close", "--duplicate-of", w.key(12)]);
    const how = {
      github: /issue close 42 .*--duplicate-of https:\/\/github\.com\/acme\/shop\/issues\/12/,
      gitlab: /issues\/42\/notes .*\n.*\/duplicate https:\/\/gitlab\.com\/acme\/shop\/-\/issues\/12/,
      jira: /link create --out SHOP-42 --in SHOP-12 --type Duplicate --yes[\s\S]*transition --key SHOP-42 --status Done/,
    }[tracker];
    assert.match(sent(w), how);
    refuses(w, ["move", w.key(42), "reopen", "--duplicate-of", w.key(12)], /--duplicate-of goes with close/, 2);
  });

  test(`${tracker}: one closed already isn't said to be a duplicate when nothing marked it one`, () => {
    const w = tracked(tracker);
    w.there(12);
    w.ticket({ open: false });
    const why = new RegExp(`${w.key(42)} is closed.* already, so it wasn't marked a duplicate of ${w.key(12)}`);
    refuses(w, ["move", w.key(42), "close", "--duplicate-of", w.key(12)], why);
    assert.deepEqual(w.writes(), []);
  });

  test(`${tracker}: nothing here deletes a ticket`, () => {
    const w = tracked(tracker);
    for (const word of ["delete", "remove"]) assert.equal(w.wbc(["ticket", word, w.key(42)]).status, 2);
    const source = readFileSync(
      join(import.meta.dirname, "../../src/hosts", `${isJira ? "jira" : `${tracker}-tracker`}.ts`),
      "utf8",
    );
    assert.doesNotMatch(source, /"issue", "delete"|workitem", "delete"/);
    assert.deepEqual(w.writes(), []);
  });
}
