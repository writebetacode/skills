import assert from "node:assert/strict";
import { chmodSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { both, building } from "../build/building.ts";

test("the ticket on the branch goes in the subject", () => {
  const w = building({ branch: "feat/abc-12-cart" });
  assert.equal(w.done(both, "feat!: Ship big orders free").status, 0);
  assert.equal(w.git(["log", "-1", "--format=%s"]), "feat(ABC-12)!: Ship big orders free");
});

test("a message's accents are kept, whatever encoding git is set to write them in", () => {
  const w = building();
  const { status, stderr } = w.done(both, "feat: Ship café orders free");
  assert.equal(status, 0, stderr);
  assert.equal(w.git(["log", "-1", "--format=%s"]), "feat: Ship café orders free");
});

test("a message that breaks the format is refused, and nothing is committed", () => {
  const w = building();
  const before = w.head();
  const { status, stderr } = w.done(both, "feat: ship big orders free");
  assert.equal(status, 1);
  assert.match(stderr, /Nothing committed.*capital/s);
  assert.equal(w.head(), before);
  assert.equal(w.git(["diff", "--cached", "--name-only"]), "");
});

test("only changed files can be named, and nothing else may be staged", () => {
  const w = building();
  assert.match(w.done(["README.md"]).stderr, /README\.md.*no change/s);
  assert.match(w.done(["gone.py"]).stderr, /gone\.py.*no change/s);
  assert.match(w.done(["tests"]).stderr, /tests.*no change/s);
  w.write("README.md", "# mine\n");
  w.git(["add", "README.md"]);
  const { status, stderr } = w.done(both);
  assert.equal(status, 1);
  assert.match(stderr, /README\.md.*staged/s);
  assert.equal(w.git(["diff", "--cached", "--name-only"]), "README.md");
});

test("files are named from the folder it's run in, and a deleted one counts", () => {
  const w = building();
  w.git(["rm", "-q", "--cached", "README.md"]);
  w.sh("rm README.md");
  const args = [
    "done",
    "feat: Ship",
    "--model",
    "Haiku",
    "--test",
    "true",
    "--",
    "test shipping.py",
    "../shop.py",
    "../README.md",
  ];
  const { status, stderr } = w.wbc(args, join(w.repo, "tests"));
  assert.equal(status, 0, stderr);
  assert.deepEqual(w.files(), ["README.md", ...both]);
});

function hook(w: ReturnType<typeof building>, script: string) {
  w.write(".git/hooks/pre-commit", `#!/bin/sh\necho ran >> .git/hook.log\n${script}\n`);
  chmodSync(join(w.repo, ".git/hooks/pre-commit"), 0o755);
  return () => w.read(join(w.repo, ".git/hook.log")).split("\n").length - 1;
}

test("a hook's rewrites are taken in once", () => {
  const w = building();
  const ran = hook(
    w,
    `grep -q formatted shop.py && exit 0; echo '# formatted' >> shop.py; echo reformatted shop.py; exit 1`,
  );
  const { status, stderr } = w.done(both);
  assert.equal(status, 0, stderr);
  assert.equal(ran(), 2);
  assert.match(w.git(["show", "HEAD:shop.py"]), /# formatted/);
  assert.deepEqual(w.files(), both);
});

test("a hook that still refuses is shown, never bypassed, with nothing left staged", () => {
  for (const [script, times] of [
    ["echo 'no secrets here'; exit 1", 1],
    ["echo x >> shop.py; echo 'no secrets here'; exit 1", 2],
  ] as const) {
    const w = building();
    const ran = hook(w, script);
    const before = [w.head(), w.tasks()];
    const { status, stderr } = w.done(both);
    assert.equal(status, 1);
    assert.match(stderr, /no secrets here/);
    assert.equal(ran(), times);
    assert.deepEqual([w.head(), w.tasks()], before);
    assert.equal(w.git(["diff", "--cached", "--name-only"]), "");
  }
});
