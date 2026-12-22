import assert from "node:assert/strict";
import { test } from "node:test";
import { beyondMarkdown, fromAdf, type Node, toAdf } from "../src/hosts/adf.ts";

const TICKET = `## Description

A shopper who opens \`cart\` sees **Total: null**, per [the report](https://example.com/r).

## Steps to reproduce

1. Open the cart
2. Reload
   - On mobile
   - On desktop

> Dana saw it too

\`\`\`json
{ "total": null }
\`\`\`

---

See https://example.com/a_b_c.
Second line, with snake_case_name and *stress*.`;

test("a ticket's Markdown goes to Jira's format and comes back as it was", () => {
  assert.equal(fromAdf(toAdf(TICKET)), TICKET);
  assert.deepEqual(beyondMarkdown(toAdf(TICKET)), []);
});

test("what it makes is what Jira takes: no empty text, no list with no item, code with no mark but a link", () => {
  const each = (node: Node, inside = ""): void => {
    if (node.type === "text") {
      assert.ok(node.text);
      const marks = (node.marks ?? []).map(({ type }) => type);
      if (marks.includes("code")) assert.ok(marks.every((mark) => mark === "code" || mark === "link"));
    }
    if (/List$|^blockquote$/.test(node.type)) assert.ok(node.content?.length);
    if (/listItem|blockquote/.test(inside)) assert.doesNotMatch(node.type, /heading|rule/);
    for (const child of node.content ?? []) each(child, node.type);
  };
  for (const odd of [
    TICKET,
    "",
    "- ",
    "**`x`**",
    "[`x`](https://e.co)",
    "> # Big\n> ---",
    "- a\n\n- b",
    "```\n```",
    "##  ",
  ])
    each(toAdf(odd));
  assert.deepEqual(toAdf("**`x`**").content[0]?.content, [{ type: "text", text: "x", marks: [{ type: "code" }] }]);
});

test("a box to tick, which Jira shows as brackets, is a bullet", () => {
  assert.equal(fromAdf(toAdf("- [ ] An empty cart costs nothing")), "- An empty cart costs nothing");
});

test("what Jira alone has is read, and named as what Markdown would lose", () => {
  const text = (words: string) => ({ type: "paragraph", content: [{ type: "text", text: words }] });
  const doc: Node = {
    type: "doc",
    content: [
      { type: "panel", attrs: { panelType: "info" }, content: [text("Heads up")] },
      {
        type: "paragraph",
        content: [
          { type: "mention", attrs: { id: "1", text: "@Dana" } },
          { type: "text", text: " asked" },
        ],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              { type: "tableHeader", content: [text("Total")] },
              { type: "tableCell", content: [text("0")] },
            ],
          },
        ],
      },
      { type: "mediaSingle", content: [{ type: "media", attrs: { id: "f" } }] },
      { type: "paragraph", content: [{ type: "inlineCard", attrs: { url: "https://example.com" } }] },
    ],
  };
  assert.equal(
    fromAdf(doc),
    "Heads up\n\n@Dana asked\n\n| Total | 0 |\n\n(a file, on the ticket)\n\nhttps://example.com",
  );
  assert.deepEqual(beyondMarkdown(doc), ["panel", "mention", "table", "mediaSingle"]);
  assert.equal(fromAdf(null), "");
  assert.equal(fromAdf("Plain"), "Plain");
});
