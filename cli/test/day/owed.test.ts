import assert from "node:assert/strict";
import { test } from "node:test";
import { vaultWorld } from "../vault/vault.ts";

const LINK = "https://github.com/acme/shop/pull/7#discussion_r1";
function standups() {
  const w = vaultWorld();
  const standup = (day: string, ...lines: string[]) =>
    w.put(
      `daily/${day.slice(0, 4)}/${day.slice(5, 7)}/${day}.md`,
      `---\ntype: day\n---\n\n## Standup\n\n${lines.join("\n")}\n\n## EOD\n\n- [x](${LINK}) (since then)\n`,
    );
  const owed = (day: string, ...links: string[]) => {
    const { status, stdout, stderr } = w.wbc(["day", "owed", "--on", day, ...links]);
    return status ? `${status}: ${stderr.trimEnd().split("\n")[0]}` : stdout.trimEnd();
  };
  return { ...w, standup, owed };
}

test("a reply owed dates from the first standup that listed it as one, and a new one from today", () => {
  const w = standups();
  // The PR itself, listed as one of yours, and an EOD's line start no clock.
  w.standup("2026-11-30", `- [Speed up checkout](${LINK}): checks fail`);
  w.standup("2026-12-01", `- reply owed: [dana's comment](${LINK}): why? (since Dec 1)`);
  w.standup("2026-12-02", "- None");
  w.standup("2026-12-05", `- reply owed: [dana's comment](${LINK}): why? (since Dec 5)`);
  assert.equal(
    w.owed("2026-12-04", LINK, "https://x.co/new"),
    `${LINK}\t(since Dec 1)\nhttps://x.co/new\t(since Dec 4)`,
  );
  // A link that only starts the same is another one.
  assert.equal(w.owed("2026-12-04", `${LINK}2`), `${LINK}2\t(since Dec 4)`);
  // A day note still to come says nothing yet.
  assert.equal(w.owed("2026-11-30", LINK), `${LINK}\t(since Nov 30)`);
});

test("after 21 weekdays one is named once more, then left out", () => {
  const w = standups();
  const line = `- [Refunds](${LINK}): mention (since Nov 2)`;
  w.standup("2026-11-02", line);
  w.standup("2026-11-30", line);
  // 2026-11-02 is a Monday: 20 weekdays after it is Monday the 30th.
  assert.equal(w.owed("2026-11-30", LINK), `${LINK}\t(since Nov 2)`);
  assert.equal(w.owed("2026-12-01", LINK), `${LINK}\taged out: named once in the reply, not listed`);
  w.standup("2026-12-01", "- None");
  assert.equal(w.owed("2026-12-01", LINK), `${LINK}\taged out: named once in the reply, not listed`);
  assert.equal(w.owed("2026-12-02", LINK), `${LINK}\tleft out: aged out before today`);
});

test("asked again since a standup that no longer listed it, it's a new wait", () => {
  const w = standups();
  w.standup("2026-11-02", `- [Refunds](${LINK}): mention (since Nov 2)`);
  w.standup("2026-11-03", "- None");
  assert.equal(w.owed("2026-11-10", LINK, "2026-11-09"), `${LINK}\t(since Nov 10)`);
  assert.equal(
    w.owed("2026-12-10", LINK, "2026-12-09", "https://x.co/new"),
    `${LINK}\t(since Dec 10)\nhttps://x.co/new\t(since Dec 10)`,
  );
  assert.equal(w.owed("2026-12-10", LINK, "2026-11-02"), `${LINK}\tleft out: aged out before today`);
  assert.match(w.owed("2026-12-10", "2026-12-09", LINK), /^2: .*a day goes after the link/);
});

test("it needs a link and a day that is one", () => {
  const w = standups();
  assert.match(w.owed("2026-12-01"), /^2: /);
  assert.match(w.owed("soon", LINK), /^2: /);
});
