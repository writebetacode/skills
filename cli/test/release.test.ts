import assert from "node:assert/strict";
import { test } from "node:test";
import { hosted } from "./hosts.ts";

const publish = (
  w: ReturnType<typeof hosted>,
  version = "1.3.0",
  file = w.file("notes.md", "**Saved carts**\n\n- feat: Save a cart\n"),
) => w.wbc(["release", "publish", version, "--notes-file", file]);

test("a release is published whole under its tag, which has to be on the host already", () => {
  const w = hosted("github");
  const url = "https://github.com/acme/shop/releases/tag/v1.3.0";
  w.answer("gh", "release view v1.3.0 *", "release not found\n", 1);
  w.answer("gh", "release create v1.3.0 *", `${url}\n`);
  assert.equal(publish(w).stdout, `published v1.3.0: ${url}\n`);
  assert.match(
    w.log(),
    /^WRITE gh release create v1\.3\.0 .*--title v1\.3\.0 --notes-file - --verify-tag\n {4}\*\*Saved carts\*\*\n *\n {4}- feat: Save a cart\n/m,
  );
});

test("one published already isn't published twice, and what it can't publish it says before anything goes", () => {
  const w = hosted("github");
  const url = "https://github.com/acme/shop/releases/tag/v1.3.0";
  w.answer("gh", "release view v1.3.0 *", { url });
  assert.equal(publish(w, "v1.3.0").stdout, `v1.3.0 is published already: ${url}\n`);
  assert.equal(publish(w, "1.3").status, 2);
  assert.match(publish(w, "1.4.0", w.file("empty.md", "\n")).stderr, /is empty/);
  w.answer("gh", "release view v1.4.0 *", "release not found\n", 1);
  w.answer(
    "gh",
    "release create *",
    "tag v1.4.0 doesn't exist in the repo acme/shop, aborting due to --verify-tag flag\n",
    1,
  );
  assert.match(publish(w, "1.4.0").stderr, /tag v1\.4\.0 doesn't exist/);
  const none = hosted("gitlab");
  const { status, stderr } = publish(none);
  assert.equal(status, 1);
  assert.match(stderr, /releases are published only on GitHub, and this repo is on GitLab/);
  assert.deepEqual(none.writes(), []);
});
