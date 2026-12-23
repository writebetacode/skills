import assert from "node:assert/strict";
import { test } from "node:test";
import { tracked } from "../tickets/trackers.ts";
import { commented, ticketCommentTests } from "./comments.ts";

ticketCommentTests("jira");

const panel = { type: "panel", content: [{ type: "paragraph", content: [{ type: "text", text: "Heads up" }] }] };
for (const [what, more, why] of [
  ["limited to a role", { visibility: { type: "role", value: "Administrators" } }, /shown only to Administrators/],
  ["the customer can't see", { jsdPublic: false }, /shown only to the team, not the customer/],
  [
    "holding what Markdown can't say",
    { body: { type: "doc", version: 1, content: [panel] } },
    /has what new text would lose \(panel\)/,
  ],
] as const)
  test(`a Jira comment ${what} is left as it is, with why`, () => {
    const w = tracked("jira");
    const { you } = commented(w, { more });
    const { status, stderr } = w.wbc(["comment", "edit", you, "--body-file", w.file("n.md", "New words\n")]);
    assert.equal(status, 1);
    assert.match(stderr, why);
    assert.ok(stderr.includes(`change it in Jira, ${you}`), stderr);
    assert.deepEqual(w.writes(), []);
  });

test("a comment acli says it deleted, and that's still there, isn't said to be gone", () => {
  const w = tracked("jira");
  const { you } = commented(w);
  const { status, stderr } = w.wbc(["comment", "delete", you]);
  assert.equal(status, 1);
  assert.match(stderr, /acli said it deleted the comment, and it's still there/);
});

test("a comment on a Jira ticket is found by the longer link its page gives", () => {
  const w = tracked("jira");
  const { you } = commented(w);
  const long = you.replace("?", "?page=com.atlassian.jira.plugin.system.issuetabpanels%3Acomment-tabpanel&");
  const said = w.wbc(["comment", "edit", `${long}#comment-8002`, "--body-file", w.file("n.md", "New\n")]);
  assert.match(said.stdout, /^edited /, said.stderr);
});
