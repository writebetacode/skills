import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { localDay } from "../../src/when.ts";
import { type Hosted, hosted } from "../hosts/hosts.ts";

/** A shop on GitHub released as v1.2.0, and `wbc release` to call: what it printed, or `<status>: <why>`. */
function shop(tag: string | null = "v1.2.0") {
  const w = hosted("github");
  w.git(["switch", "-q", "main"]);
  if (tag) w.git(["tag", "-a", tag, "-m", tag]);
  const push = () => w.git(["push", "-q", "origin", "main", "--tags"]);
  push();
  let made = 0;
  /** A commit on main with a subject and a body, pushed. */
  const lands = (subject: string, body?: string) => {
    w.write(`file-${++made}.txt`, `${made}\n`);
    w.git(["add", "."]);
    w.git(["commit", "-qm", subject, ...(body ? ["-m", body] : [])]);
    push();
    return w.git(["rev-parse", "HEAD"]);
  };
  const release = (...args: string[]) => {
    const { status, stdout, stderr } = w.wbc(["release", ...args]);
    return status ? `${status}: ${stderr.trimEnd()}` : stdout.trimEnd();
  };
  const branch = (version: string) => w.git(["switch", "-qc", `chore/release-v${version}`]);
  return { ...w, lands, release, push, branch };
}
/** The version the commits call for. */
const next = (w: ReturnType<typeof shop>, ...args: string[]) =>
  /^version: (.*)$/m.exec(w.release("next", ...args))?.[1] ?? w.release("next", ...args);

test("the version is the last one, bumped by the biggest change since it", () => {
  const w = shop();
  assert.equal(w.release("next"), "1: nothing to release since v1.2.0: no commits since it");
  w.lands("docs: Say how");
  w.lands("chore: Tidy");
  assert.equal(w.release("next"), "1: nothing to release since v1.2.0: no feat, fix, perf or breaking commit since it");
  w.lands("perf(cart): Add up faster");
  assert.equal(next(w), "1.2.1");
  w.lands("feat(cart): Save a cart");
  assert.equal(next(w), "1.3.0");
  w.lands("fix: Drop an old field", "BREAKING CHANGE: carts have no total");
  assert.equal(next(w), "2.0.0");
  assert.equal(
    w.release("next"),
    `last: v1.2.0
version: 2.0.0

- Other: docs: Say how
- Other: chore: Tidy
- Fixes: perf(cart): Add up faster
- Features: feat(cart): Save a cart
- Breaking: fix: Drop an old field`,
  );
});

test("a first release is 0.1.0, a break below 1.0.0 is a minor one, and a pre-release isn't the last", () => {
  const first = shop(null);
  assert.match(first.release("next"), /^last: none\nversion: 0\.1\.0\n\n- Features: feat: Start a shop$/);
  assert.equal(next(first, "major"), "1.0.0, your choice: the commits call for 0.1.0");
  const w = shop("v0.4.1");
  w.lands("feat!: Drop carts");
  for (const odd of ["v0.5.0-rc.1", "v0.5.0rc1", "v0.5.0.1"]) w.git(["tag", "-a", odd, "-m", "x"]);
  w.lands("fix: A total");
  assert.equal(next(w), "0.5.0");
});

test("a repo that tags without a v goes on that way, from its highest tag on the last release", () => {
  const w = shop("1.1.0");
  w.git(["tag", "1.2.0"]);
  w.git(["tag", "1.2.0-rc.1"]);
  w.lands("feat: Save a cart");
  assert.match(w.release("next"), /^last: 1\.2\.0\nversion: 1\.3\.0\n/);
  w.branch("1.3.0");
  w.release("changelog", "1.3.0", "Carts");
  assert.match(
    w.read(join(w.repo, "CHANGELOG.md")),
    /\n\[1\.2\.0\.\.\.1\.3\.0\]\(\S+\/compare\/1\.2\.0\.\.\.1\.3\.0\)\n/,
  );
  w.commit("chore(release): v1.3.0");
  w.git(["push", "-q", "origin", "HEAD:main"]);
  const merged = w.git(["rev-parse", "HEAD"]);
  assert.equal(w.release("tag", "1.3.0", merged), `tagged ${merged} as 1.3.0, here and on origin`);
  w.answer("gh", "release view 1.3.0 *", "release not found\n", 1);
  w.answer("gh", "release create 1.3.0 *", "https://x.co\n");
  assert.equal(w.release("publish", "1.3.0"), "published 1.3.0: https://x.co");
  w.git(["switch", "-q", "main"]);
  w.git(["pull", "-q", "origin", "main"]);
  w.git(["branch", "-D", "chore/release-v1.3.0"]);
  w.lands("fix: A total");
  assert.match(w.release("next"), /^last: 1\.3\.0\nversion: 1\.3\.1\n/);
  assert.equal(next(w, "1.3.0"), "1: 1.3.0 is already tagged here");
});

test("a commit's type counts in any case, and only a release's own commit is left out", () => {
  const w = shop();
  w.lands("Fix(cart): A total");
  assert.equal(next(w), "1.2.1");
  w.lands("FEAT: Save a cart");
  for (const own of ["chore(release): v1.2.0", "chore(release): v1.2.0 (#12)"]) w.lands(own);
  assert.equal(next(w), "1.3.0");
  w.lands("chore(release): Sign the tags");
  w.lands("chore(release)!: Drop the old installer");
  assert.equal(
    w.release("next").split("\n").slice(1).join("\n"),
    `version: 2.0.0

- Fixes: Fix(cart): A total
- Features: FEAT: Save a cart
- Other: chore(release): Sign the tags
- Breaking: chore(release)!: Drop the old installer`,
  );
});

test("a tag moved on the remote doesn't stop a release, and what does is said in git's words", () => {
  const w = shop();
  w.git(["tag", "nightly"]);
  w.push();
  w.lands("feat: Save a cart");
  const moved = w.sh(
    `git clone -q "${w.top}/origin.git" "${w.top}/other" && cd "${w.top}/other" && git tag -f nightly && git push -qf origin refs/tags/nightly`,
  );
  assert.equal(moved.status, 0, moved.stderr);
  assert.equal(next(w), "1.3.0");
  w.sh(`mv "${w.top}/origin.git" "${w.top}/gone.git"`);
  assert.match(w.release("next"), /^1: couldn't fetch main from origin: .*does not appear to be a git repository/);
});

test("a release goes by the default branch and its own, whatever tag or stray branch has their name", () => {
  const w = shop();
  w.lands("feat: Save a cart");
  // Only the remote's main has the new commit: the tag, the stray branch and what git last fetched are all behind.
  w.git(["push", "-q", "origin", "v1.2.0^{}:refs/tags/main"]);
  w.git(["update-ref", "refs/remotes/origin/main", "v1.2.0^{}"]);
  assert.equal(next(w), "1.3.0");
  w.git(["branch", "origin/main", "v1.2.0^{}"]);
  assert.equal(next(w), "1.3.0");
  w.git(["tag", "chore/release-v1.3.0"]);
  w.branch("1.3.0");
  assert.doesNotMatch(w.release("changelog", "1.3.0", "Carts"), /^\d: /);
});

test("a clone made to fetch another branch alone still sees what's new to release", () => {
  const w = shop();
  w.lands("feat: Save a cart");
  w.git(["config", "remote.origin.fetch", "+refs/heads/develop:refs/remotes/origin/develop"]);
  w.git(["update-ref", "refs/remotes/origin/main", "v1.2.0^{}"]);
  assert.equal(next(w), "1.3.0");
});

test("a changelog that's a link is written, read and published where it leads", () => {
  const w = shop();
  w.write("docs/CHANGELOG.md", "# Changelog\n");
  w.sh("ln -s docs/CHANGELOG.md CHANGELOG.md");
  w.commit("feat: Save a cart");
  w.push();
  w.branch("1.3.0");
  assert.equal(w.release("changelog", "1.3.0", "Carts"), "docs/CHANGELOG.md");
  assert.match(w.read(join(w.repo, "docs/CHANGELOG.md")), /^# Changelog\n\n## 1\.3\.0/);
  w.commit("chore(release): v1.3.0");
  assert.match(w.git(["show", "--stat", "--format="]), /^ docs\/CHANGELOG\.md \|/);
  w.git(["push", "-q", "origin", "HEAD:main"]);
  w.git(["switch", "-q", "main"]);
  w.git(["branch", "-D", "chore/release-v1.3.0"]);
  assert.match(w.release("next", "1.4.0"), /^1: a release is under way: main's CHANGELOG\.md has 1\.3\.0/);
  w.release("tag", "1.3.0", w.git(["rev-parse", "origin/main"]));
  answers(w, "1.3.0", "https://x.co\n");
  assert.equal(w.release("publish", "1.3.0"), "published v1.3.0: https://x.co");
});

test("a changelog with Windows line endings keeps them, its new section's too", () => {
  for (const [before, after] of [
    ["# Changelog\r\n\r\n", "\r\n## 1.2.0 — 2026-12-01\r\n\r\nCarts.\r\n"],
    ["# Changelog\r\n", ""],
  ] as const) {
    const w = shop();
    w.write("CHANGELOG.md", `${before}${after.trimStart()}`);
    w.lands("feat: Save a cart");
    w.branch("1.3.0");
    assert.equal(w.release("changelog", "1.3.0", "Carts"), "CHANGELOG.md");
    const text = w.read(join(w.repo, "CHANGELOG.md"));
    assert.match(text, /^# Changelog\r\n\r\n## 1\.3\.0 .*\r\n\r\n\*\*Carts\*\*\r\n/);
    assert.ok(text.endsWith(after || "\r\n"));
    assert.doesNotMatch(text, /[^\r]\n/);
    w.write("CHANGELOG.md", "# Changelog\r\n\r\n## 1.3.0\r\n");
    assert.equal(w.release("changelog", "1.3.0", "Carts"), "1: CHANGELOG.md has a section for 1.3.0 already");
  }
});

test("a version or bump you name wins, saying what the commits called for", () => {
  const w = shop();
  assert.equal(w.release("next", "patch"), "1: nothing to release since v1.2.0: no commits since it");
  w.lands("docs: Say how");
  assert.equal(next(w, "patch"), "1.2.1, your choice: the commits call for no release");
  w.lands("feat: Save a cart");
  assert.equal(next(w, "minor"), "1.3.0");
  assert.equal(next(w, "patch"), "1.2.1, your choice: the commits call for 1.3.0");
  assert.equal(next(w, "major"), "2.0.0, your choice: the commits call for 1.3.0");
  assert.equal(next(w, "v1.4.0"), "1.4.0, your choice: the commits call for 1.3.0");
  for (const odd of ["1.4", "go", "1.4.0-rc.1"]) assert.match(w.release("next", odd), /^2: /);
});

test("commits come from origin's default branch, a merge and an earlier release's commit left out", () => {
  const w = shop();
  w.git(["switch", "-qc", "side"]);
  w.lands("fix: On a side branch");
  w.git(["switch", "-q", "main"]);
  w.lands("feat: On main");
  w.git(["merge", "-q", "--no-ff", "-m", "Merge pull request #7", "side"]);
  w.push();
  w.lands("chore(release): v1.2.0");
  w.write("local.txt", "x\n");
  w.commit("feat!: Not pushed");
  const said = w.release("next");
  assert.match(said, /^version: 1\.3\.0$/m);
  assert.deepEqual(said.match(/^- .*$/gm)?.sort(), ["- Features: feat: On main", "- Fixes: fix: On a side branch"]);
});

test("a release under way, or a version that's tagged, stops it before anything is made", () => {
  const w = shop();
  w.lands("feat: Save a cart");
  w.git(["branch", "chore/release-v1.3.0"]);
  assert.equal(w.release("next"), "1: a release is under way: branch chore/release-v1.3.0 is still here");
  w.git(["push", "-q", "origin", "chore/release-v1.3.0"]);
  w.git(["branch", "-D", "chore/release-v1.3.0"]);
  assert.equal(w.release("next"), "1: a release is under way: branch chore/release-v1.3.0 is still on origin");
  w.git(["push", "-q", "origin", ":chore/release-v1.3.0"]);
  w.git(["tag", "v1.3.0", w.git(["commit-tree", "HEAD^{tree}", "-m", "Off to one side"])]);
  assert.equal(next(w), "1: v1.3.0 is already tagged here");
  // Tagged from another clone, on a commit that isn't on the default branch: the fetch doesn't bring it.
  w.git(["switch", "-q", "--orphan", "alone"]);
  w.write("alone.txt", "x\n");
  w.commit("x");
  w.git(["tag", "-f", "v1.3.0"]);
  w.git(["push", "-q", "origin", "refs/tags/v1.3.0"]);
  w.git(["tag", "-d", "v1.3.0"]);
  w.git(["switch", "-q", "main"]);
  assert.match(next(w), /^1: v1\.3\.0 is already tagged (?:here|on origin)$/);
  w.write("CHANGELOG.md", "# Changelog\n\n## 1.4.0 — 2026-12-01\n");
  w.commit("chore(release): v1.4.0");
  w.push();
  assert.equal(
    w.release("next", "1.5.0"),
    "1: a release is under way: main's CHANGELOG.md has 1.4.0, which origin has no tag for",
  );
});

test("a repo it can't publish for is refused at the start", () => {
  const lab = hosted("gitlab");
  assert.match(lab.wbc(["release", "next"]).stderr, /published only on GitHub, and this repo is on GitLab/);
  const w = shop();
  w.git(["remote", "remove", "origin"]);
  assert.match(w.release("next"), /^1: a release needs an origin remote/);
});

test("the changelog's section holds each subject as written, under its group, with links that lead there", () => {
  const w = shop();
  const [cart, total, docs] = [
    w.lands("feat(cart): Save a cart's `items` & more"),
    w.lands("fix!: Drop the null total"),
    w.lands("docs: Say how"),
  ];
  w.branch("2.0.0");
  const url = "https://github.com/acme/shop";
  const line = (subject: string, hash = "") => `- ${subject} ([${hash.slice(0, 7)}](${url}/commit/${hash}))`;
  const section = `## 2.0.0 — ${localDay()}

**Carts that last**
[v1.2.0...v2.0.0](${url}/compare/v1.2.0...v2.0.0)

### Breaking

${line("fix!: Drop the null total", total)}

### Features

${line("feat(cart): Save a cart's `items` & more", cart)}

### Other

${line("docs: Say how", docs)}
`;
  assert.equal(w.release("changelog", "2.0.0", "Carts that last"), "CHANGELOG.md");
  const file = join(w.repo, "CHANGELOG.md");
  assert.equal(w.read(file), `# Changelog\n\n${section}`);
  assert.equal(w.release("changelog", "v2.0.0", "Again"), "1: CHANGELOG.md has a section for 2.0.0 already");
  // Above the newest one there is, and after what's there when there's none.
  w.write("CHANGELOG.md", "# Changelog\n\nAll of it.\n\n## 1.2.0 — 2026-11-20\n\nOld.\n");
  w.release("changelog", "2.0.0", "Carts that last");
  assert.equal(w.read(file), `# Changelog\n\nAll of it.\n\n${section}\n## 1.2.0 — 2026-11-20\n\nOld.\n`);
  w.write("CHANGELOG.md", "# Changelog\n\nAll of it.\n");
  w.release("changelog", "2.0.0", "Carts that last");
  assert.equal(w.read(file), `# Changelog\n\nAll of it.\n\n${section}`);
});

test("a subject's accents are whole in the changelog, whichever encoding git is set to write or show them in", () => {
  const w = shop();
  w.lands("feat: Open the Café");
  const said = /^- Features: feat: Open the Café$/m;
  assert.match(w.release("next"), said);
  w.git(["config", "--global", "--unset", "i18n.logOutputEncoding"]);
  assert.match(w.release("next"), said);
});

test("a first release links to its commits, and a theme is one line, however many words it takes", () => {
  const w = shop(null);
  for (const theme of ["", " ", "two\nlines"]) assert.match(w.release("changelog", "0.1.0", theme), /^[12]: .*theme/);
  assert.equal(existsSync(join(w.repo, "CHANGELOG.md")), false);
  w.branch("0.1.0");
  w.release("changelog", "0.1.0", "A shop that keeps your cart, and opens on Sundays too");
  assert.match(
    w.read(join(w.repo, "CHANGELOG.md")),
    /\*\*A shop that keeps your cart, and opens on Sundays too\*\*\n\[v0\.1\.0\]\(https:\/\/github\.com\/acme\/shop\/commits\/v0\.1\.0\)\n/,
  );
});

test("a tag goes on the merged commit, once it's on origin's default branch, and only where there's none", () => {
  const w = shop();
  const merged = w.lands("chore(release): v1.3.0");
  w.git(["switch", "-qc", "side"]);
  w.write("x", "x");
  w.commit("x");
  const off = w.git(["rev-parse", "HEAD"]);
  assert.equal(w.release("tag", "1.3.0", off), `1: ${off} isn't on origin's main, so it isn't tagged`);
  assert.match(w.release("tag", "1.3.0", "0".repeat(40)), /^1: no commit 0+ here, even after fetching origin's main$/);
  assert.equal(w.release("tag", "v1.3.0", merged), `tagged ${merged} as v1.3.0, here and on origin`);
  assert.equal(w.git(["cat-file", "-t", "v1.3.0"]), "tag");
  assert.equal(w.git(["ls-remote", "--tags", "origin", "refs/tags/v1.3.0"]).split("\t")[1], "refs/tags/v1.3.0");
  assert.equal(w.release("tag", "1.3.0", merged), "1: v1.3.0 is already tagged here");
  w.git(["tag", "-d", "v1.3.0"]);
  assert.match(w.release("tag", "1.3.0", merged), /^1: v1\.3\.0 is already tagged (?:here|on origin)$/);
});

/** The changelog as it's tagged. */
test("a release's tag goes out alone, though git is set to push others along", () => {
  const w = shop();
  const merged = w.lands("feat: Save a cart");
  w.git(["tag", "-a", "my-own-mark", "-m", "mine", merged]);
  w.git(["config", "--global", "push.followTags", "true"]);
  w.release("tag", "1.3.0", merged);
  const tags = w.git(["ls-remote", "--tags", "--refs", "origin"]).split("\n");
  assert.deepEqual(
    tags.map((line) => line.split("refs/tags/")[1]),
    ["v1.2.0", "v1.3.0"],
  );
});

function tagged(w: ReturnType<typeof shop>, version: string, section: string) {
  w.write("CHANGELOG.md", `# Changelog\n\n## ${version} — 2026-12-01\n${section}\n## 1.2.0 — 2026-11-20\n\nOld.\n`);
  w.commit(`chore(release): v${version}`);
  w.git(["tag", "-a", `v${version}`, "-m", `v${version}`]);
  // What's checked out since says nothing of it.
  w.write("CHANGELOG.md", "# Changelog\n");
}
const answers = (w: Hosted, version: string, says: string, code = 0) => {
  w.answer("gh", `release view v${version} *`, "release not found\n", 1);
  w.answer("gh", `release create v${version} *`, says, code);
};

test("a release is published with its own section of the changelog, whole, under a tag the host has", () => {
  const w = shop();
  const url = "https://github.com/acme/shop/releases/tag/v1.3.0";
  tagged(w, "1.3.0", "\n**Saved carts**\n\n### Features\n\n- feat: Save a cart\n");
  answers(w, "1.3.0", `${url}\n`);
  assert.equal(w.release("publish", "1.3.0"), `published v1.3.0: ${url}`);
  assert.match(
    w.log(),
    /^WRITE gh release create v1\.3\.0 .*--title v1\.3\.0 --notes-file - --verify-tag\n {4}\*\*Saved carts\*\*\n *\n {4}### Features\n *\n {4}- feat: Save a cart\n(?! {4})/m,
  );
});

test("one published already isn't published twice, and what can't be published is said before anything goes", () => {
  const w = shop();
  const url = "https://github.com/acme/shop/releases/tag/v1.3.0";
  w.answer("gh", "release view v1.3.0 *", { url });
  tagged(w, "1.3.0", "\n**Saved carts**\n");
  assert.equal(w.release("publish", "v1.3.0"), `v1.3.0 is published already: ${url}`);
  assert.match(w.release("publish", "1.3"), /^2: /);
  answers(w, "1.4.0", "");
  assert.equal(w.release("publish", "1.4.0"), "1: no tag v1.4.0 here: `wbc release tag` makes it");
  tagged(w, "1.4.0", "\n");
  assert.equal(
    w.release("publish", "1.4.0"),
    "1: no notes for 1.4.0: its section in v1.4.0's CHANGELOG.md is missing or empty",
  );
  tagged(w, "1.5.0", "\nx\n");
  answers(w, "1.5.0", "tag v1.5.0 doesn't exist in the repo acme/shop, aborting due to --verify-tag flag\n", 1);
  assert.match(w.release("publish", "1.5.0"), /tag v1\.5\.0 doesn't exist/);
  assert.equal(w.writes().length, 1);
  const none = hosted("gitlab");
  none.git(["tag", "v1.3.0"]);
  const { status, stderr } = none.wbc(["release", "publish", "1.3.0"]);
  assert.equal(status, 1);
  assert.match(stderr, /releases are published only on GitHub, and this repo is on GitLab/);
  assert.deepEqual(none.writes(), []);
});

test("a deploy's date tag is no release", () => {
  const w = hosted("github");
  w.git(["switch", "-q", "main"]);
  w.git(["tag", "-a", "v1.2.0", "-m", "v1.2.0"]);
  const lands = (subject: string) => {
    w.write(`${subject}.txt`, "");
    w.commit(subject);
    w.git(["push", "-q", "origin", "main", "--tags"]);
  };
  lands("fix: A");
  w.git(["tag", "2026.12.01"]);
  lands("feat: B");
  assert.match(w.wbc(["release", "next"]).stdout, /^last: v1\.2\.0\nversion: 1\.3\.0\n/);
});
