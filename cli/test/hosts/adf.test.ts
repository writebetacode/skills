import assert from "node:assert/strict";
import { test } from "node:test";
import { beyondMarkdown, fromAdf, type Node, toAdf } from "../../src/hosts/adf.ts";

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
    if (/listItem|blockquote/.test(inside)) assert.doesNotMatch(node.type, /heading|rule|blockquote/);
    for (const child of node.content ?? []) each(child, node.type);
  };
  for (const odd of [
    TICKET,
    "",
    "- ",
    "**`x`**",
    "[`x`](https://e.co)",
    "> # Big\n> ---",
    ">",
    "- a\n  > # b\n  > > c",
    "- a\n\n- b",
    "```\n```",
    "##  ",
  ])
    each(toAdf(odd));
  assert.deepEqual(toAdf("**`x`**").content[0]?.content, [{ type: "text", text: "x", marks: [{ type: "code" }] }]);
});

const code = (text: string, language?: string): Node => ({
  type: "codeBlock",
  ...(language ? { attrs: { language } } : {}),
  content: [{ type: "text", text }],
});

test("a block of code stays one, whichever marks fence it", () => {
  for (const [markdown, ...blocks] of [
    ["```sh\nls\n```", code("ls", "sh")],
    ["````md\n```sh\nls\n```\n````", code("```sh\nls\n```", "md")],
    ["~~~\n# Total\n```\n~~~", code("# Total\n```")],
    ["~~~~ js\na\n~~~\n~~~~~", code("a\n~~~", "js")],
    ["```\na\n``` b\nc\n```", code("a\n``` b\nc")],
    ["```\nnever closed\n\n~~~", code("never closed\n\n~~~")],
    ["Run it:\n~~~\nls\n~~~\nThen", toAdf("Run it:").content[0], code("ls"), toAdf("Then").content[0]],
  ] as [string, ...Node[]][])
    assert.deepEqual(toAdf(markdown).content, blocks, markdown);
  // Code in a line opens none.
  assert.deepEqual(
    toAdf("```ls``` lists\nthem").content.map(({ type }) => type),
    ["paragraph"],
  );
});

test("a block of code comes back from a ticket as it was, whatever lines it holds and wherever it is", () => {
  const item = (...content: Node[]): Node => ({ type: "bulletList", content: [{ type: "listItem", content }] });
  const step: Node = { type: "paragraph", content: [{ type: "text", text: "Run it" }] };
  for (const text of [
    "ls",
    "```sh\nls\n```",
    "  ````\n```",
    "~~~\nls\n~~~",
    "one\n\n\n\ntwo",
    "- a\n\n\n- b\n# c\n> d\n---",
    "  two = 2\n\n\n    four = 4",
  ])
    for (const block of [
      code(text, "md"),
      item(step, code(text), step),
      item(code(text)),
      item(step, item(step, code(text))),
      { type: "blockquote", content: [code(text), step] },
    ]) {
      const doc: Node = { type: "doc", content: [step, block, step] };
      assert.deepEqual(beyondMarkdown(doc), [], fromAdf(doc));
    }
});

test("a box to tick, which Jira shows as brackets, is a bullet", () => {
  assert.equal(fromAdf(toAdf("- [ ] An empty cart costs nothing")), "- An empty cart costs nothing");
});

const said = (...content: Node[]): Node => ({ type: "doc", content: [{ type: "paragraph", content }] });
const words = (text: string, ...marks: (string | NonNullable<Node["marks"]>[number])[]): Node => ({
  ...{ type: "text", text },
  marks: marks.map((mark) => (typeof mark === "string" ? { type: mark } : mark)),
});
const LINK = { type: "link", attrs: { href: "https://e.co/r" } };

test("marks on the same words come back together, in whichever order Jira gives them", () => {
  for (const [doc, markdown] of [
    [said(words("cart()", LINK, "code")), "[`cart()`](https://e.co/r)"],
    [said(words("cart()", "code", LINK)), "[`cart()`](https://e.co/r)"],
    [said(words("Really", "strong", "em")), "**_Really_**"],
    [said(words("Really", "em", "strong")), "**_Really_**"],
    [said(words("Gone", "em", "strike", LINK)), "[~~*Gone*~~](https://e.co/r)"],
  ] as const) {
    assert.equal(fromAdf(doc), markdown);
    assert.deepEqual(beyondMarkdown(doc), []);
    assert.equal(fromAdf(toAdf(markdown)), markdown);
  }
});

test("words whose look or meaning a trip through Markdown would change are named", () => {
  assert.deepEqual(beyondMarkdown(said(words("not", "underline"), words("H"), words("2", "subsup"))), [
    "underline",
    "subsup",
  ]);
  for (const text of ["2 *is* not a stress", "`a` typed bare", "# not a heading", "1. not a list"])
    assert.deepEqual(beyondMarkdown(said({ type: "text", text })), ["words Markdown would read another way"], text);
  assert.deepEqual(beyondMarkdown(said(words("re"), words("al", "em"), words("ly"))), [
    "words Markdown would read another way",
  ]);
});

test("what Jira adds that changes nothing isn't in the way", () => {
  const doc: Node = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2, localId: "a1" }, content: [{ type: "text", text: "Steps " }] },
      {
        type: "orderedList",
        attrs: { order: 1 },
        content: [{ type: "listItem", content: [{ type: "paragraph", content: [words("Open"), words(" it")] }] }],
      },
      { type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text: "x" }] },
      { type: "paragraph", content: [{ type: "text", text: "See https://e.co/r" }, { type: "hardBreak" }] },
      { type: "paragraph", content: [{ type: "inlineCard", attrs: { url: "https://e.co/r" } }] },
      { type: "paragraph" },
    ],
  };
  assert.deepEqual(beyondMarkdown(doc), []);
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

test("a link whose address holds spaces, parentheses or brackets goes whole, and comes back", () => {
  const link = (markdown: string) => {
    const [first] = toAdf(markdown).content[0]?.content ?? [];
    return [first?.text, first?.marks?.[0]?.attrs?.href];
  };
  const wiki = "https://en.wikipedia.org/wiki/Cart_(shop)";
  assert.deepEqual(link(`[Carts](${wiki})`), ["Carts", wiki]);
  assert.deepEqual(link(wiki), [wiki, wiki]);
  assert.deepEqual(link(`${wiki}.`), [wiki, wiki]);
  assert.deepEqual(link("[[SHOP-1] Carts](https://e.co/r)"), ["[SHOP-1] Carts", "https://e.co/r"]);
  assert.deepEqual(link("[Notes](<https://e.co/My notes (1>)"), ["Notes", "https://e.co/My notes (1"]);
  assert.deepEqual(link("(https://e.co/r)")[0], "(");
  for (const href of [wiki, "https://e.co/My notes", "https://e.co/a)b", "https://e.co/[x]"])
    for (const text of ["here", href]) {
      const doc = said(words(text, { type: "link", attrs: { href } }));
      assert.deepEqual(beyondMarkdown(doc), [], fromAdf(doc));
    }
});

test("an item's second line stays in its paragraph, and a second paragraph of its own", () => {
  const items = (markdown: string) => toAdf(markdown).content[0]?.content?.[0]?.content ?? [];
  const wrapped = "- Open the cart\n  then reload\n  - On mobile";
  assert.deepEqual(items(wrapped)[0]?.content, [
    { type: "text", text: "Open the cart" },
    { type: "hardBreak" },
    { type: "text", text: "then reload" },
  ]);
  const apart = "1. Open the cart\n\n   Any cart will do\n2. Reload";
  assert.deepEqual(
    items(apart).map(({ type }) => type),
    ["paragraph", "paragraph"],
  );
  for (const markdown of [wrapped, apart]) {
    assert.equal(toAdf(markdown).content.length, 1);
    assert.equal(fromAdf(toAdf(markdown)), markdown);
    assert.deepEqual(beyondMarkdown(toAdf(markdown)), []);
  }
});

test("an empty paragraph in a list's item changes nothing", () => {
  const p = (text?: string): Node => ({ type: "paragraph", content: text ? [{ type: "text", text }] : [] });
  const item = (...content: Node[]): Node => ({ type: "listItem", content });
  const doc: Node = { type: "doc", content: [{ type: "bulletList", content: [item(p("One"), p()), item(p("Two"))] }] };
  assert.equal(fromAdf(doc), "- One\n- Two");
  assert.deepEqual(beyondMarkdown(doc), []);
});
