import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { lastLine } from "../world.ts";
import { shop } from "./shop.ts";

/** A shop with a version file and a feature to release, and what a draft could change of it. */
function ready(version = "1.2.0") {
  const w = shop(null);
  w.write("package.json", `{\n  "name": "shop",\n  "version": "${version}"\n}\n`);
  w.write("README.md", "Now at 1.2.0.\n");
  w.commit("chore: Start");
  w.git(["tag", "-a", "v1.2.0", "-m", "v1.2.0"]);
  w.lands("feat: Save a cart");
  const state = () => [
    w.git(["branch", "--show-current"]),
    w.git(["branch", "--format=%(refname) %(objectname)"]),
    w.git(["status", "--porcelain"]),
    w.git(["diff"]),
    existsSync(join(w.repo, "CHANGELOG.md")),
  ];
  return { ...w, state };
}

test("a draft is on a branch of its own, with the section, the versions, the lines to judge and what ships it", () => {
  const w = ready();
  w.write("notes.txt", "mine\n");
  const said = w.release("draft", "1.3.0", "Carts that last");
  assert.match(
    said,
    /^chore\/release-v1\.3\.0, from origin\/main\nCHANGELOG\.md\npackage\.json\ncheck: README\.md:1:Now at 1\.2\.0\.\n/,
  );
  assert.match(
    lastLine(said),
    /^cd '?\S.*&& .*release ship 1\.3\.0 --change .* --model .* -- CHANGELOG\.md package\.json$/,
  );
  assert.equal(w.git(["branch", "--show-current"]), "chore/release-v1.3.0");
  assert.match(w.read(join(w.repo, "CHANGELOG.md")), /^# Changelog\n\n## 1\.3\.0 .*\n\n\*\*Carts that last\*\*\n/);
  assert.match(w.read(join(w.repo, "package.json")), /"version": "1\.3\.0"/);
  assert.equal(w.git(["rev-parse", "HEAD"]), w.git(["rev-parse", "origin/main"]));
  assert.equal(w.git(["diff", "--cached", "--name-only"]), "");
});

test("a line of the changelog its linter won't have is said, to be put right before it ships", () => {
  const w = ready();
  w.lands("fix: A BAD total");
  assert.match(w.release("draft", "1.3.0", "Carts"), /^lint: .*CHANGELOG\.md:\d+ .*A BAD total/m);
});

test("a draft that's refused leaves nothing behind, wherever it stopped", () => {
  const off = ready("1.1.0");
  off.git(["switch", "-qc", "feat/mine"]);
  off.write("README.md", "Mine, not committed.\n");
  const twice = ready();
  twice.write("CHANGELOG.md", "# Changelog\n\n## 1.3.0\n");
  twice.commit("docs: Write it early");
  twice.push();
  const cases: [w: ReturnType<typeof ready>, args: string[], says: RegExp][] = [
    [off, ["1.3.0", "Carts"], /^1: not the last release's version \(1\.2\.0\).*package\.json holds 1\.1\.0/s],
    [ready(), ["1.2.0", "Carts"], /^1: v1\.2\.0 is already tagged/],
    [ready(), ["1.3.0", " "], /^2: .*theme/],
    [twice, ["1.3.0", "Carts"], /^1: a release is under way|has a section for 1\.3\.0 already/],
  ];
  for (const [w, args, says] of cases) {
    const before = w.state();
    assert.match(w.release("draft", ...args), says);
    assert.deepEqual(w.state(), before);
  }
});

test("changes of the user's own to a file it writes stop it before it starts, since the release would take them in", () => {
  for (const file of ["package.json", "CHANGELOG.md"]) {
    const w = ready();
    w.write(file, "{}\n");
    const before = w.state();
    assert.match(w.release("draft", "1.3.0", "Carts"), new RegExp(`^1: ${file.replace(".", "\\.")}: uncommitted`));
    assert.deepEqual(w.state(), before);
  }
});
