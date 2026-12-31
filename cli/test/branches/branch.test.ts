import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { cart, world } from "../world.ts";

type World = ReturnType<typeof world>;
/** What a branch command says, or why it won't. */
const branch = (w: World, args: string[], cwd = w.repo) => {
  const { status, stdout, stderr } = w.wbc(["branch", ...args], cwd);
  return status ? `${status}: ${stderr.trim()}` : stdout.trimEnd();
};
/** A commit on origin's branch that this repo hasn't fetched. */
const elsewhere = (w: World, file: string, on = "main", from = "main") => {
  const other = join(w.top, `other ${file}`);
  w.git(["clone", "-q", "-b", from, join(w.top, "origin.git"), other]);
  if (on !== from) w.git(["switch", "-qc", on], other);
  w.write(file, "new = 1\n", other);
  w.commit(`feat: Add ${file}`, other);
  w.git(["push", "-q", "origin", on], other);
};
const on = (w: World, cwd = w.repo) => w.git(["branch", "--show-current"], cwd);
const has = (w: World, name: string) => w.git(["branch", "--list", name]) !== "";

test("a new branch starts from origin's default branch, fetched, even when the base names it", () => {
  const w = world();
  elsewhere(w, "a.py");
  assert.equal(branch(w, ["new", "feat/a"]), "feat/a from origin/main");
  assert.ok(existsSync(join(w.repo, "a.py")));
  elsewhere(w, "b.py");
  assert.equal(branch(w, ["new", "feat/b", "main"]), "feat/b from origin/main");
  assert.ok(existsSync(join(w.repo, "b.py")));
  // A plain push or pull from it never lands on main.
  assert.equal(w.sh("git rev-parse --abbrev-ref '@{u}'").status, 128);
});

test("a new branch can stack on another one, here or only on origin", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/a"]);
  w.write("here.py", "a = 1\n");
  w.commit("feat: Add here");
  w.git(["switch", "-q", "main"]);
  assert.equal(branch(w, ["new", "feat/b", "feat/a"]), "feat/b from feat/a");
  assert.ok(existsSync(join(w.repo, "here.py")));
  elsewhere(w, "there.py", "feat/there");
  assert.equal(branch(w, ["new", "feat/c", "feat/there"]), "feat/c from origin/feat/there");
  assert.equal(branch(w, ["new", "feat/d", "feat/none"]), "1: no branch feat/none here or on origin");
  assert.equal(on(w), "feat/c");
});

test("a name already taken, here or on origin, stops it, and so does an origin it can't reach", () => {
  const w = world();
  w.git(["branch", "feat/here"]);
  assert.equal(branch(w, ["new", "feat/here"]), "1: branch feat/here already exists here");
  elsewhere(w, "a.py", "feat/there");
  assert.equal(branch(w, ["new", "feat/there"]), "1: branch feat/there already exists on origin");
  w.git(["remote", "set-url", "origin", join(w.top, "gone.git")]);
  assert.equal(branch(w, ["new", "feat/a"]), "1: can't reach origin to check whether feat/a is taken");
  assert.equal(on(w), "main");
});

test("with no origin a new branch starts from a local one", () => {
  const w = world({ origin: false });
  assert.equal(branch(w, ["new", "feat/a"]), "feat/a from main");
  assert.equal(branch(w, ["new", "feat/b", "feat/none"]), "1: no branch feat/none here");
});

test("uncommitted changes come along, and ones that clash stay where they are", () => {
  const w = world();
  w.write("shop.py", "total = 2\n");
  assert.equal(branch(w, ["new", "feat/a"]), "feat/a from origin/main");
  assert.equal(w.read(join(w.repo, "shop.py")), "total = 2\n");
  elsewhere(w, "shop.py");
  assert.match(branch(w, ["new", "feat/b"]), /^1: .*shop\.py/s);
  assert.equal(on(w), "feat/a");
  assert.equal(w.read(join(w.repo, "shop.py")), "total = 2\n");
  assert.equal(w.git(["stash", "list"]), "");
});

test("a fetch that trips over another session's gets one more try, and any other failure none", () => {
  const w = world();
  const real = w.sh("command -v git").stdout.trim();
  const count = join(w.top, "fetches");
  const failing = (says: string) =>
    writeFileSync(
      join(w.top, "tools/git"),
      `#!/bin/sh
case " $* " in *" fetch "*)
  echo once >> "${count}"
  [ "$(grep -c . "${count}")" -gt 1 ] || { echo "${says}" >&2; exit 1; } ;;
esac
exec "${real}" "$@"
`,
      { mode: 0o755 },
    );
  failing("error: cannot lock ref 'refs/remotes/origin/main': is at 1a2b but expected 3c4d");
  assert.equal(branch(w, ["new", "feat/a"]), "feat/a from origin/main");
  assert.equal(readFileSync(count, "utf8"), "once\nonce\n");
  writeFileSync(count, "");
  failing("fatal: the remote end hung up");
  assert.equal(branch(w, ["new", "feat/b"]), "1: can't fetch origin/main");
  assert.equal(readFileSync(count, "utf8"), "once\n");
});

/** Merges a branch into origin's main the way a host does, squashed into one commit or not. */
const land = (w: World, name: string, how: "--squash" | "--no-ff") => {
  const host = join(w.top, `host ${name.replace("/", " ")}`);
  w.git(["push", "-q", "origin", name]);
  w.git(["clone", "-q", join(w.top, "origin.git"), host]);
  w.git(["merge", "-q", how, ...(how === "--no-ff" ? ["--no-edit"] : []), `origin/${name}`], host);
  if (how === "--squash") w.git(["commit", "-qm", `feat: ${name}`], host);
  w.git(["push", "-q", "origin", "main"], host);
};
const work = (w: World, name: string, file: string, from = "main") => {
  w.git(["switch", "-qc", name, from]);
  for (const text of ["one = 1\n", "one = 1\ntwo = 2\n"]) {
    w.write(file, text);
    w.commit(`feat: Add ${text.split("\n").length - 1} to ${file}`);
  }
};

/** Changes made on origin's main after a branch landed there, each a commit, from the clone that landed it. */
const later = (w: World, name: string, ...changes: ((host: string) => void)[]) => {
  const host = join(w.top, `host ${name.replace("/", " ")}`);
  for (const change of changes) change(host);
  w.git(["push", "-q", "origin", "main"], host);
};
const edit = (w: World, file: string, text: string) => (host: string) => {
  w.write(file, text, host);
  w.commit(`fix: Change ${file}`, host);
};

test("pruning goes back to the default branch and deletes what's merged, squashed or not, and nothing else", () => {
  const w = world();
  work(w, "feat/squashed", "a.py");
  work(w, "feat/open", "c.py");
  work(w, "feat/merged", "b.py");
  land(w, "feat/squashed", "--squash");
  land(w, "feat/merged", "--no-ff");
  assert.equal(
    branch(w, ["prune", "feat/squashed", "feat/merged", "feat/open", "feat/none"]),
    "deleted feat/squashed\ndeleted feat/merged\nkept feat/open: not fully merged into origin/main\nfeat/none: no local branch",
  );
  assert.equal(on(w), "main");
  assert.ok(existsSync(join(w.repo, "a.py")));
});

test("pruning sees what has merged in a clone made to fetch another branch alone", () => {
  const w = world();
  w.git(["push", "-q", "origin", "main:develop"]);
  w.git(["config", "remote.origin.fetch", "+refs/heads/develop:refs/remotes/origin/develop"]);
  work(w, "feat/a", "a.py");
  land(w, "feat/a", "--squash");
  w.git(["update-ref", "refs/remotes/origin/main", "main"]);
  assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
  assert.ok(existsSync(join(w.repo, "a.py")));
});

test("pruning works in a clone of the merged branch alone, once origin has deleted it", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  w.git(["push", "-q", "origin", "feat/a", "feat/a:main"]);
  const clone = join(w.top, "clone");
  w.git(["clone", "-q", "--single-branch", "-b", "feat/a", join(w.top, "origin.git"), clone], w.top);
  w.git(["push", "-q", "origin", "--delete", "feat/a"]);
  assert.equal(branch(w, ["prune", "feat/a"], clone), "deleted feat/a");
  w.git(["push", "-q", "origin", "main:feat/b"]);
  w.git(["switch", "-qc", "feat/b"], clone);
  w.git(["remote", "set-url", "origin", join(w.top, "gone.git")], clone);
  assert.match(branch(w, ["prune", "feat/b"], clone), /^1: kept feat\/b: fetch failed: /);
});

test("pruning deletes a squash-merged branch though its lines have changed since, more than once", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", edit(w, "a.py", "one = 1\ntwo = 3\n"), edit(w, "a.py", "one = 4\ntwo = 3\n"));
  assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
});

test("pruning keeps a squash-merged branch whose work was taken out again, whenever its lines changed", () => {
  const kept = "kept feat/a: not fully merged into origin/main";
  const takenOut = (...changes: ((w: World) => ((host: string) => void)[])[]) => {
    const w = world();
    work(w, "feat/a", "a.py");
    w.write("b.py", "b = 1\n");
    w.commit("feat: Add b");
    land(w, "feat/a", "--squash");
    later(w, "feat/a", ...changes.flatMap((change) => change(w)));
    return branch(w, ["prune", "feat/a"]);
  };
  const revert = (w: World) => [(host: string) => void w.git(["revert", "--no-edit", "HEAD"], host)];
  const change = (w: World) => [edit(w, "a.py", "one = 9\n")];
  const dropB = (w: World) => [
    (host: string) => {
      w.git(["rm", "-q", "b.py"], host);
      w.commit("fix: Drop b", host);
    },
  ];
  assert.equal(takenOut(revert), kept);
  assert.equal(takenOut(revert, change), kept);
  assert.equal(takenOut(change, dropB), kept);
});

test("pruning keeps a squash-merged branch once a file it changed is deleted, or one it deleted is back", () => {
  const prices = (total: number) => `total = ${total}\n${"# The shop's prices, in cents.\n".repeat(9)}`;
  const after = (own: (w: World) => void, since: (host: string, w: World) => void) => {
    const w = world();
    w.write("shop.py", prices(1));
    w.commit("feat: Price the shop");
    w.git(["push", "-q", "origin", "main"]);
    w.git(["switch", "-qc", "feat/a"]);
    own(w);
    w.commit("feat: Work on the shop");
    land(w, "feat/a", "--squash");
    later(w, "feat/a", (host) => {
      since(host, w);
      w.commit("fix: Change it since", host);
    });
    return branch(w, ["prune", "feat/a"]);
  };
  const kept = "kept feat/a: not fully merged into origin/main";
  const raise = (w: World) => w.write("shop.py", prices(5));
  const drop = (w: World, cwd = w.repo) => void w.git(["rm", "-q", "shop.py"], cwd);
  assert.equal(
    after(raise, (host, w) => drop(w, host)),
    kept,
  );
  assert.equal(
    after(drop, (host, w) => w.write("shop.py", prices(7), host)),
    kept,
  );
  // Moved and changed is changed since, not taken out.
  const moved = (host: string, w: World) => {
    w.git(["mv", "shop.py", "store.py"], host);
    w.write("store.py", prices(6), host);
  };
  assert.equal(after(raise, moved), "deleted feat/a");
});

/** A branch squash-merged into a shop that has a file already, and changes made since. */
const changedIn = (file: string, from: string, to: string, ...since: ((w: World) => (host: string) => void)[]) => {
  const w = world();
  w.write(file, from);
  w.commit("chore: Start");
  w.git(["push", "-q", "origin", "main"]);
  w.git(["switch", "-qc", "feat/a"]);
  w.write(file, to);
  w.commit("feat: Change the shop");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", ...since.map((change) => change(w)));
  return w;
};
/** What pruning says of one, in a file with a plain name. */
const prunedAfter = (from: string, to: string, ...since: ((w: World) => (host: string) => void)[]) =>
  branch(changedIn("shop.py", from, to, ...since), ["prune", "feat/a"]);
const KEPT = "kept feat/a: not fully merged into origin/main";
const set =
  (text: string, file = "shop.py") =>
  (w: World) =>
    edit(w, file, text);
const renamed = (from: string, to: string) => (w: World) => (host: string) => {
  mkdirSync(dirname(join(host, to)), { recursive: true });
  w.git(["mv", from, to], host);
  w.commit("refactor: Rename the shop", host);
};
const rename = renamed("shop.py", "store.py");
const SHOP = "# The shop's prices, in cents.\n".repeat(20);

test("pruning keeps a squash-merged branch whose work was taken out after a line was added beside it", () => {
  // All of it, half of it, and a line put back as it was.
  const all = [set("a = 1\none = 1\ntwo = 2\nthree = 3\n"), set("a = 1\nthree = 3\n")];
  assert.equal(prunedAfter("a = 1\n", "a = 1\none = 1\ntwo = 2\n", ...all), KEPT);
  const half = [set("a = 1\none = 1\ntwo = 2\nthree = 3\n"), set("a = 1\none = 1\nthree = 3\n")];
  assert.equal(prunedAfter("a = 1\n", "a = 1\none = 1\ntwo = 2\n", ...half), KEPT);
  const back = [set("price = 5\ntax = 1\n"), set("price = 1\ntax = 1\n")];
  assert.equal(prunedAfter("price = 1\n", "price = 5\n", ...back), KEPT);
  const w = world();
  work(w, "feat/a", "a.py");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", edit(w, "a.py", "one = 1\ntwo = 2\nthree = 3\n"), edit(w, "a.py", "three = 3\n"));
  assert.equal(branch(w, ["prune", "feat/a"]), KEPT);
  assert.ok(has(w, "feat/a"));
});

test("pruning keeps a squash-merged branch whose work was taken out after its file was renamed", () => {
  const total = (is: number) => `${SHOP}total = ${is}\n`;
  const out = [rename, set(total(1), "store.py"), set(total(9), "store.py")];
  assert.equal(prunedAfter(total(1), total(5), ...out), KEPT);
  // Only changed since, under either name, is still merged.
  assert.equal(prunedAfter(total(1), total(5), rename, set(total(9), "store.py")), "deleted feat/a");
});

test("pruning deletes a squash-merged branch once the folder of a file it added is renamed", () => {
  const w = world();
  w.write("lib/one.py", "one = 1\n");
  w.write("lib/two.py", "two = 2\n");
  w.commit("feat: Add a library");
  w.git(["push", "-q", "origin", "main"]);
  work(w, "feat/a", "lib/a.py");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", (host) => {
    w.git(["mv", "lib", "src"], host);
    w.commit("refactor: Rename the folder", host);
  });
  assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
});

/** Names git prints in quotes, each for a reason of its own. */
const ODD = ["café.py", 'a "b".py', "a\\b.py"];

const TWO = "a = 1\none = 1\ntwo = 2\n";
/** A line added beside those two, then both taken out. */
const outOf = (file: string) => [set(`${TWO}three = 3\n`, file), set("a = 1\nthree = 3\n", file)];

test("pruning keeps a squash-merged branch whose work was taken out, whatever its files are called", () => {
  const total = (is: number) => `${SHOP}total = ${is}\n`;
  for (const file of ODD)
    assert.equal(branch(changedIn(file, "a = 1\n", TWO, ...outOf(file)), ["prune", "feat/a"]), KEPT, file);
  for (const [from, to] of [
    ["plain.py", 'a/"b".py'],
    ['a/"b".py', "plain.py"],
  ] as const) {
    const moved = [renamed(from, to), set(total(1), to), set(total(9), to)];
    assert.equal(branch(changedIn(from, total(1), total(5), ...moved), ["prune", "feat/a"]), KEPT, `${from} → ${to}`);
  }
  // Only changed since is still merged.
  const changed = changedIn("café.py", "a = 1\n", TWO, set("a = 1\none = 7\ntwo = 8\n", "café.py"));
  assert.equal(branch(changed, ["prune", "feat/a"]), "deleted feat/a");
});

test("rebasing keeps merged work that was taken out, whatever its files are called", () => {
  for (const file of ["shop.py", ...ODD]) {
    const w = changedIn(file, "a = 1\n", TWO, ...outOf(file));
    w.write("more.py", "more = 1\n");
    w.commit("feat: Add more");
    assert.match(branch(w, ["rebase", "main"]), /^1: .*stopped on a conflict rebasing onto origin\/main/s, file);
    w.git(["rebase", "--abort"]);
    assert.match(w.git(["log", "--format=%s", "origin/main..HEAD"]), /^feat: Change the shop$/m, file);
  }
});

test("pruning keeps a squash-merged branch whose work was put back as it was, or taken out once changed", () => {
  const two = "a = 1\none = 1\ntwo = 2\n";
  const cases: [string, string, string, ...string[]][] = [
    ["one edit of two put back", "a = 1\nb = 1\n", "a = 2\nb = 2\n", "a = 2\nb = 2\nd = 4\n", "a = 1\nb = 2\nd = 4\n"],
    ["changed, then taken out", "a = 1\n", two, "a = 1\none = 7\ntwo = 8\nthree = 3\n", "a = 1\nthree = 3\n"],
    ["changed, then put back", "p = 1\n", "p = 5\n", "p = 7\nt = 1\n", "p = 1\nt = 1\n"],
    ["a line it dropped is back", "a = 1\nb = 1\nc = 1\n", "a = 1\nc = 1\n", "a = 1\nc = 2\n", "a = 1\nb = 1\nc = 2\n"],
    ["not in English", "начало\n", "начало\nпервая\nвторая\n", "начало\nпервая\nвторая\nтретья\n", "начало\nтретья\n"],
  ];
  for (const [what, from, to, ...since] of cases)
    assert.equal(prunedAfter(from, to, ...since.map((text) => set(text))), KEPT, what);
  // The same line, new in another file, isn't this one moved.
  const swap = (w: World) => (host: string) => {
    w.write("other.py", "def f():\n  return x\n", host);
    edit(w, "shop.py", "a = 1\nthree = 3\n")(host);
  };
  assert.equal(prunedAfter("a = 1\n", "a = 1\nreturn x\n", set("a = 1\nreturn x\nthree = 3\n"), swap), KEPT);
});

test("pruning deletes a squash-merged branch whose lines were changed or moved since, not taken out", () => {
  // A line it dropped turns up again in someone's new code further down, which puts none of its work back.
  const loads = (a: number, more = "") => `load(tree)\na = ${a}\nb = 1\n${more}`;
  const from = "load(\n  tree,\n)\na = 1\nb = 1\n";
  assert.equal(prunedAfter(from, loads(2), set(loads(3)), set(loads(4, "save(\n  tree,\n)\n"))), "deleted feat/a");
  const two = "a = 1\none = 1\ntwo = 2\n";
  assert.equal(
    prunedAfter("a = 1\n", two, set(`${two}three = 3\n`), set("a = 1\none = 7\ntwo = 8\nthree = 3\n")),
    "deleted feat/a",
  );
  assert.equal(
    prunedAfter("a = 1\n", two, set("a = 1\ntwo = 2\none = 1\n"), set("a = 1\ntwo = 2\none = 4\n")),
    "deleted feat/a",
  );
});

test("pruning keeps a branch never merged, though its lines changed on the default one", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/a"]);
  w.write("shop.py", "total = 5\n");
  w.commit("feat: Change the total");
  elsewhere(w, "shop.py");
  assert.equal(branch(w, ["prune", "feat/a"]), "kept feat/a: not fully merged into origin/main");
});

test("pruning leaves a worktree and a checkout with changes where they are, and says why", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  land(w, "feat/a", "--squash");
  w.write("shop.py", "total = 2\n");
  assert.equal(
    branch(w, ["prune", "feat/a"]),
    `kept feat/a: still checked out in ${realpathSync(w.repo)} (uncommitted changes)`,
  );
  assert.equal(on(w), "feat/a");
  w.git(["checkout", "-q", "shop.py"]);
  w.git(["switch", "-q", "main"]);
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", own, "feat/a"]);
  for (const from of [own, w.repo])
    assert.equal(branch(w, ["prune", "feat/a"], from), "kept feat/a: checked out in a worktree");
  assert.ok(has(w, "feat/a"));
});

test("pruning from a worktree does what it does from the main checkout, so a session in one needs no cd", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  land(w, "feat/a", "--squash");
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", "-b", "feat/theirs", own, "main"]);
  assert.equal(branch(w, ["prune", "feat/a"], own), "deleted feat/a");
  assert.equal(on(w), "main");
  assert.ok(existsSync(join(w.repo, "a.py")));
  assert.equal(w.git(["branch", "--show-current"], own), "feat/theirs");
});

test("pruning keeps a branch that only moves a submodule on, whatever the user's diffs leave out", () => {
  const w = world();
  w.git(["-c", "protocol.file.allow=always", "submodule", "--quiet", "add", join(w.top, "origin.git"), "lib"]);
  w.commit("feat: Take in a library");
  w.git(["push", "-q", "origin", "main"]);
  w.git(["switch", "-q", "-c", "feat/lib"]);
  w.git(["commit", "-q", "--allow-empty", "-m", "feat: Move on"], join(w.repo, "lib"));
  w.commit("feat: Move the library on");
  w.git(["switch", "-q", "main"]);
  const { stdout, stderr } = w.wbc(["branch", "prune", "feat/lib"]);
  assert.match(w.git(["branch", "--list", "feat/lib"]), /feat\/lib/, stdout + stderr);
});

test("in a bare repo, which has no main checkout, pruning works from the worktree it's run in", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  land(w, "feat/a", "--squash");
  const hub = join(w.top, "hub/.bare");
  w.git(["clone", "-q", "--bare", w.repo, hub], w.top);
  w.git(["remote", "set-url", "origin", join(w.top, "origin.git")], hub);
  w.git(["config", "remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*"], hub);
  const [main, own] = ["main", "feat/a"].map((name) => {
    const at = join(w.top, "hub", name.replace("/", "-"));
    w.git(["worktree", "add", "-q", at, name], hub);
    return at;
  }) as [string, string];
  const prune = (from: string) => branch(w, ["prune", "--base", "main", "feat/a"], from);
  assert.equal(
    prune(own),
    `kept feat/a: still checked out in ${realpathSync(own)} (a linked worktree keeps its branch)`,
  );
  assert.equal(prune(main), "kept feat/a: checked out in a worktree");
  assert.ok(existsSync(join(main, "a.py")));
  w.git(["worktree", "remove", own], hub);
  assert.equal(prune(main), "deleted feat/a");
});

test("pruning on the default branch with uncommitted changes only fetches, and still deletes what's merged", () => {
  for (const file of ["a.py", "shop.py"]) {
    const w = world();
    work(w, "feat/a", file);
    land(w, "feat/a", "--squash");
    w.git(["switch", "-q", "main"]);
    w.write("shop.py", "total = 2\n");
    const before = w.git(["rev-parse", "main"]);
    assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
    assert.equal(w.git(["rev-parse", "main"]), before);
    assert.equal(w.git(["status", "--porcelain"]), " M shop.py");
  }
});

test("pruning keeps every branch when origin can't be reached", () => {
  const w = world();
  w.git(["branch", "feat/a"]);
  w.git(["remote", "set-url", "origin", join(w.top, "gone.git")]);
  assert.match(branch(w, ["prune", "--base", "main", "feat/a"]), /^1: kept feat\/a: fetch failed: /);
  assert.ok(has(w, "feat/a"));
});

test("pruning never merges or rebases a default branch that has commits of its own", () => {
  const w = world();
  w.git(["branch", "feat/a"]);
  w.write("mine.py", "mine = 1\n");
  w.commit("feat: Add mine");
  elsewhere(w, "a.py");
  const before = w.git(["rev-parse", "main"]);
  assert.match(branch(w, ["prune", "feat/a"]), /^1: kept feat\/a: main here can't move up to origin\/main: /);
  assert.equal(w.git(["rev-parse", "main"]), before);
});

test("with no origin, merging moves the base up to the branch and prunes it", () => {
  const w = world({ origin: false });
  w.git(["branch", "-qm", "trunk"]);
  work(w, "feat/a", "a.py", "trunk");
  assert.match(branch(w, ["merge", "feat/a", "trunk"]), /^merged feat\/a into trunk, now at \w+\ndeleted feat\/a$/);
  assert.equal(on(w), "trunk");
  assert.ok(existsSync(join(w.repo, "a.py")));
});

test("merging works from a linked worktree, whichever checkout holds the base", () => {
  const w = world({ origin: false });
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", "-b", "feat/a", own]);
  w.write("a.py", "one = 1\n", own);
  w.commit("feat: Add a", own);
  assert.match(
    branch(w, ["merge", "feat/a", "main"], own),
    /^merged feat\/a into main, .*\nkept feat\/a: checked out in a worktree$/,
  );
  assert.ok(existsSync(join(w.repo, "a.py")));
});

test("merging is refused, changing nothing, where it isn't a plain step forward", () => {
  const w = world({ origin: false });
  work(w, "feat/a", "a.py");
  assert.equal(branch(w, ["merge", "feat/a", "feat/a"]), "1: feat/a is its own base: nothing to merge");
  assert.equal(branch(w, ["merge", "feat/a", "trunk"]), "1: no local branch trunk");
  w.git(["switch", "-q", "main"]);
  w.write("b.py", "b = 1\n");
  w.commit("feat: Add b");
  const before = w.git(["rev-parse", "main", "feat/a"]);
  assert.match(branch(w, ["merge", "feat/a", "main"]), /^1: main has commits feat\/a lacks: rebase feat\/a onto main/);
  assert.equal(w.git(["rev-parse", "main", "feat/a"]), before);
  const theirs = world();
  theirs.git(["branch", "feat/a"]);
  assert.match(branch(theirs, ["merge", "feat/a", "main"]), /^1: .*goes through a PR$/);
});

test("rebasing drops the work its base already has, and does nothing when there's none and no conflict", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  work(w, "feat/b", "b.py", "feat/a");
  elsewhere(w, "z.py");
  const before = w.git(["rev-parse", "HEAD"]);
  assert.match(branch(w, ["rebase", "main"]), /^no rebase needed: .* merges cleanly into origin\/main$/);
  assert.equal(w.git(["rev-parse", "HEAD"]), before);
  land(w, "feat/a", "--squash");
  assert.match(branch(w, ["rebase", "main"]), /^rebased onto origin\/main, dropping \w+ and older: main already has/);
  assert.deepEqual(w.git(["log", "--format=%s", "origin/main..HEAD"]).split("\n"), [
    "feat: Add 2 to b.py",
    "feat: Add 1 to b.py",
  ]);
});

test("rebasing drops merged work its base has changed since, rather than stopping on it", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  work(w, "feat/b", "b.py", "feat/a");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", edit(w, "a.py", "one = 1\ntwo = 3\n"));
  const inside = join(w.repo, "inside");
  mkdirSync(inside);
  assert.match(
    branch(w, ["rebase", "main"], inside),
    /^rebased onto origin\/main, dropping \w+ and older: main already has/,
  );
  assert.deepEqual(w.git(["log", "--format=%s", "origin/main..HEAD"]).split("\n"), [
    "feat: Add 2 to b.py",
    "feat: Add 1 to b.py",
  ]);
  assert.equal(w.read(join(w.repo, "a.py")), "one = 1\ntwo = 3\n");
});

test("rebasing drops merged work whose lines were folded into fewer since", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  work(w, "feat/b", "b.py", "feat/a");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", edit(w, "a.py", "both = (1, 2)\n"));
  assert.match(branch(w, ["rebase", "main"]), /^rebased onto origin\/main, dropping \w+ and older: main already has/);
});

test("rebasing skips a commit its base picked and changed since, above one the base lacks", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/a"]);
  w.write("shop.py", "total = 5\n");
  w.commit("feat: Change the total");
  w.write("a.py", "one = 1\n");
  w.commit("feat: Add a");
  const host = join(w.top, "host");
  w.git(["push", "-q", "origin", "feat/a"]);
  w.git(["clone", "-q", join(w.top, "origin.git"), host]);
  edit(w, "shop.py", "total = 1\ntax = 1\n")(host);
  w.git(["cherry-pick", "origin/feat/a"], host);
  edit(w, "a.py", "one = 2\n")(host);
  w.git(["push", "-q", "origin", "main"], host);
  assert.match(branch(w, ["rebase", "main"]), /^1: .*Merge conflict in shop\.py/s);
  assert.doesNotMatch(w.git(["status", "--porcelain"]), /a\.py/);
  w.sh("git checkout --theirs . && git add . && GIT_EDITOR=true git rebase --continue");
  assert.equal(w.git(["log", "--format=%s", "origin/main..HEAD"]), "feat: Change the total");
  assert.equal(w.read(join(w.repo, "a.py")), "one = 2\n");
});

/** Moves some lines out of one file into a new one, leaving the rest. */
const move = (lines: string, rest: string, file: string) => (w: World) => (host: string) => {
  w.write("moved.py", `import shop\n${lines}`, host);
  edit(w, file, rest)(host);
};

test("merged work whose lines all moved to another file still counts, until they're taken out of there", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  work(w, "feat/b", "b.py", "feat/a");
  land(w, "feat/a", "--squash");
  const own = "one = 1\ntwo = 2\n";
  later(w, "feat/a", edit(w, "a.py", `${own}three = 3\n`), move(own, "three = 3\n", "a.py")(w));
  assert.match(branch(w, ["rebase", "main"]), /^rebased onto origin\/main, dropping \w+ and older: main already has/);

  const since = [set(`a = 1\n${own}three = 3\n`), move(own, "a = 1\nthree = 3\n", "shop.py")];
  const gone = (at: World) => edit(at, "moved.py", "import shop\n");
  assert.equal(prunedAfter("a = 1\n", `a = 1\n${own}`, ...since), "deleted feat/a");
  assert.equal(prunedAfter("a = 1\n", `a = 1\n${own}`, ...since, gone), KEPT);
});

test("rebasing a branch far behind doesn't try each of its commits on every version of a busy file", () => {
  const w = world();
  const price = (n: number) => `price = ${n}\n`;
  w.write("shop.py", price(1));
  w.commit("chore: Start");
  w.git(["push", "-q", "origin", "main"]);
  w.git(["switch", "-qc", "feat/a"]);
  for (const n of [11, 12, 13, 14]) {
    w.write("shop.py", price(n));
    w.commit(`feat: Charge ${n}`);
  }
  w.git(["switch", "-qc", "feat/other", "main"]);
  w.write("other.py", "one = 1\n");
  w.commit("feat: Add another");
  land(w, "feat/other", "--squash");
  later(w, "feat/other", ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => edit(w, "shop.py", price(n))));
  w.git(["switch", "-q", "feat/a"]);
  const trace = join(w.top, "trace");
  w.env.GIT_TRACE = trace;
  assert.match(branch(w, ["rebase", "main"]), /^1: .*stopped on a conflict rebasing onto origin\/main/s);
  const tried = readFileSync(trace, "utf8").match(/built-in: git merge-tree/g) ?? [];
  assert.ok(tried.length <= 5, `${tried.length} merges tried, for 4 commits and one last look`);
});

/** A child branch squashed into its parent, which main then merged whole, and what main made of the shop since. */
const mergedInParent = (...since: string[]) => {
  const w = world();
  let day = 0;
  // Each commit a day after the last: made in the same second, git lists them another way.
  const next = () => {
    day += 1;
    w.env.GIT_COMMITTER_DATE = `2026-11-0${day}T09:00:00Z`;
  };
  const put = (file: string, text: string) => {
    next();
    w.write(file, text);
    w.commit(`feat: Change ${file}`);
  };
  put("shop.py", "price = 1\n\nname = 'shop'\n");
  w.git(["switch", "-qc", "feat/parent"]);
  put("parent.py", "one = 1\n");
  w.git(["switch", "-qc", "feat/a"]);
  put("shop.py", "price = 2\n\nname = 'shop'\n");
  w.git(["switch", "-q", "feat/parent"]);
  put("shop.py", "price = 2\n\nname = 'shop'\n");
  w.git(["switch", "-q", "main"]);
  next();
  w.git(["merge", "-q", "--no-ff", "-m", "Merge the parent", "feat/parent"]);
  for (const text of since) put("shop.py", text);
  w.git(["push", "-q", "origin", "main"]);
  return branch(w, ["prune", "feat/a"]);
};

test("work squashed into its parent branch, which main then merged, counts as merged", () => {
  assert.equal(mergedInParent("price = 2\n\nname = 'store'\n", "price = 3\n\nname = 'store'\n"), "deleted feat/a");
  // The merge itself is the only version that had it.
  assert.equal(mergedInParent("price = 3\n\nname = 'shop'\n"), "deleted feat/a");
});

test("a file the base merges its own way doesn't hide that the rest was merged", () => {
  const w = world();
  w.git(["config", "merge.ours.driver", "true"]);
  const put = (price: number, lock: string) => {
    w.write("shop.py", `price = ${price}\n`);
    w.write("app.lock", `hash = ${lock}\n`);
    w.commit(`feat: Charge ${price}`);
  };
  w.write(".gitattributes", "app.lock merge=ours\n");
  put(1, "start");
  w.git(["switch", "-qc", "feat/a"]);
  put(2, "branch");
  w.git(["switch", "-q", "main"]);
  put(2, "main");
  put(3, "main");
  w.git(["push", "-q", "origin", "main"]);
  assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
});

test("a rebase that stops on a conflict stays in progress and says how to go on", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/a"]);
  w.write("shop.py", "total = 5\n");
  w.commit("feat: Change the total");
  elsewhere(w, "shop.py");
  assert.match(
    branch(w, ["rebase", "main"]),
    /^1: .*shop\.py.*\nstopped on a conflict rebasing onto origin\/main: resolve it, then git rebase --continue; or git rebase --abort$/s,
  );
  assert.match(w.git(["status"]), /rebase in progress/);
  w.git(["rebase", "--abort"]);
  w.write("shop.py", "total = 6\n");
  assert.doesNotMatch(branch(w, ["rebase", "main"]), /stopped on a conflict/);
  assert.equal(branch(w, ["rebase", "nope"]), "1: couldn't fetch nope from origin");
});

test("pruning never removes a worktree the user made among the plans' own, nor the files git ignores in it", () => {
  const w = world();
  w.write(".gitignore", ".env\n");
  w.commit("chore: Ignore it");
  w.git(["push", "-q", "origin", "main"]);
  const mine = join(w.repo, ".worktrees/mine");
  w.git(["worktree", "add", "-q", "-b", "feat/a", mine, "main"]);
  w.write("a.py", "a = 1\n", mine);
  w.commit("feat: Add a", mine);
  w.write(".env", "KEY=1\n", mine);
  w.git(["push", "-q", "origin", "feat/a:main"], mine);
  assert.equal(branch(w, ["prune", "feat/a"]), "kept feat/a: checked out in a worktree");
  assert.ok(existsSync(join(mine, ".env")));
});

test("renaming a branch renames the checkout wbc made for it, uncommitted work and all, which still goes once merged", () => {
  const w = world();
  w.plan({ name: "cart-extras", spec: "draft", prs: [cart()] });
  assert.equal(w.wbc(["plan", "open", "cart-extras"]).status, 0);
  const was = w.tree("cart-extras");
  const now = join(dirname(was), "feat-142-cart-extras");
  w.write("docs/specs/cart.md", "# Cart\n", was);
  // From inside it, where the session that planned it may be.
  const said = branch(w, ["rename", "feat/cart-extras", "feat/142-cart-extras"], was);
  assert.equal(said, `renamed feat/cart-extras to feat/142-cart-extras, its checkout now ${now}`);
  assert.deepEqual([existsSync(was), on(w, now)], [false, "feat/142-cart-extras"]);
  assert.equal(w.read(join(now, "docs/specs/cart.md")), "# Cart\n");
  w.commit("docs: Specify cart", now);
  w.git(["push", "-q", "origin", "feat/142-cart-extras:main"]);
  assert.equal(branch(w, ["prune", "feat/142-cart-extras"]), `deleted feat/142-cart-extras and its checkout ${now}`);
});

test("renaming a branch leaves a checkout where it is when it's the user's, or its new place is taken", () => {
  const w = world();
  const mine = join(w.repo, ".worktrees/feat-a");
  w.git(["worktree", "add", "-q", "-b", "feat/a", mine, "main"]);
  assert.equal(branch(w, ["rename", "feat/a", "feat/b"]), "renamed feat/a to feat/b");
  assert.equal(on(w, mine), "feat/b");
  w.plan({ name: "cart-extras", spec: "draft", prs: [cart()] });
  assert.equal(w.wbc(["plan", "open", "cart-extras"]).status, 0);
  const tree = w.tree("cart-extras");
  const taken = join(dirname(tree), "feat-c");
  mkdirSync(taken);
  assert.equal(
    branch(w, ["rename", "feat/cart-extras", "feat/c"]),
    `renamed feat/cart-extras to feat/c, its checkout still ${tree}: ${taken} is taken`,
  );
  assert.equal(on(w, tree), "feat/c");
  assert.match(branch(w, ["rename", "feat/c", "feat/b"]), /^1: .*already exists/);
});

test("a branch whose checkout was deleted by hand is renamed all the same", () => {
  const w = world();
  w.plan({ name: "cart-extras", spec: "draft", prs: [cart()] });
  assert.equal(w.wbc(["plan", "open", "cart-extras"]).status, 0);
  rmSync(w.tree("cart-extras"), { recursive: true });
  assert.equal(branch(w, ["rename", "feat/cart-extras", "feat/a"]), "renamed feat/cart-extras to feat/a");
});

test("a tag or a file named like a branch changes nothing about what's merged, kept or deleted", () => {
  const w = world({ origin: false });
  w.git(["tag", "v2"]);
  w.git(["switch", "-qc", "v2"]);
  w.write("shop.py", "total = 2\n");
  w.commit("fix: Correct the total");
  w.git(["switch", "-q", "main"]);
  assert.equal(branch(w, ["prune", "v2"]), "kept v2: not fully merged into main");
  assert.match(branch(w, ["merge", "v2", "main"]), /^merged v2 into main, now at \w+\ndeleted v2$/);
  assert.equal(w.read(join(w.repo, "shop.py")), "total = 2\n");
  // One on a branch to start from, or on the one to merge into.
  w.git(["switch", "-qc", "v3"]);
  w.write("three.py", "");
  w.commit("feat: Add three");
  w.git(["tag", "v3", "main"]);
  w.git(["tag", "main", "v2"]);
  assert.equal(branch(w, ["new", "feat/on-v3", "v3"]), "feat/on-v3 from v3");
  assert.ok(existsSync(join(w.repo, "three.py")));
  assert.match(branch(w, ["merge", "feat/on-v3", "main"]), /^merged feat\/on-v3 into main, now at \w+\ndeleted /);

  const other = world();
  for (const name of ["main", "origin/main", "feat/a"]) other.write(name, "A file.\n");
  other.commit("docs: Name files like branches");
  other.git(["push", "-q", "origin", "main"]);
  work(other, "feat/a", "a.py");
  land(other, "feat/a", "--squash");
  later(other, "feat/a", edit(other, "a.py", "one = 1\ntwo = 3\n"));
  assert.equal(branch(other, ["prune", "feat/a"]), "deleted feat/a");
});

for (const kind of ["tag", "branch"])
  test(`a ${kind} here called origin/main is never taken for origin's own`, () => {
    const w = world();
    w.git([kind, "origin/main"]);
    elsewhere(w, "theirs.py");
    assert.equal(branch(w, ["new", "feat/a"]), "feat/a from origin/main");
    assert.ok(existsSync(join(w.repo, "theirs.py")));
    w.write("a.py", "");
    w.commit("feat: Add a");
    w.git(["push", "-q", "origin", "feat/a:main"]);
    assert.match(branch(w, ["rebase", "main"]), /^no rebase needed: .* into origin\/main$/);
    assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
  });

test("a worktree deleted by hand holds up neither a merge nor a clean-up", () => {
  const w = world({ origin: false });
  const gone = join(w.top, "gone");
  for (const name of ["feat/a", "feat/b"]) {
    w.git(["worktree", "add", "-q", "-b", name, gone, "main"]);
    w.write(`${name.slice(5)}.py`, "", gone);
    w.commit(`feat: Add ${name}`, gone);
    rmSync(gone, { recursive: true });
    assert.match(branch(w, ["merge", name, "main"]), new RegExp(`deleted ${name}$`));
    w.git(["reset", "-q", "--hard"]);
  }
});

test("cleaning up leaves the main checkout on a branch that isn't to go", () => {
  const w = world();
  work(w, "feat/a", "a.py");
  assert.equal(branch(w, ["prune", "feat/a"]), "kept feat/a: not fully merged into origin/main");
  assert.equal(on(w), "feat/a");
});

test("git settings of the user's own move no other branch and change no answer", () => {
  const w = world();
  w.git(["config", "--global", "rebase.updateRefs", "true"]);
  w.git(["config", "--global", "color.ui", "always"]);
  w.git(["config", "--global", "color.diff", "always"]);
  work(w, "feat/a", "a.py");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", edit(w, "a.py", "one = 1\ntwo = 3\n"));
  w.git(["switch", "-qc", "feat/b"]);
  w.write("b.py", "");
  w.commit("feat: Add b");
  w.git(["switch", "-qc", "feat/c"]);
  w.write("c.py", "");
  w.commit("feat: Add c");
  const was = w.git(["rev-parse", "feat/b"]);
  assert.match(branch(w, ["rebase", "main"]), /^rebased onto origin\/main, dropping /);
  assert.equal(w.git(["rev-parse", "feat/b"]), was);
  assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
});

test("a checkout hook that fails after the switch is no reason to say there's no branch", () => {
  const w = world();
  const hook = join(w.repo, ".git/hooks/post-checkout");
  writeFileSync(hook, "#!/bin/sh\necho no lfs here >&2\nexit 1\n", { mode: 0o755 });
  assert.equal(branch(w, ["new", "feat/a"]), "feat/a from origin/main");
  assert.equal(on(w), "feat/a");
  w.write("a.py", "");
  w.commit("feat: Add a");
  land(w, "feat/a", "--no-ff");
  assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
  assert.equal(on(w), "main");
});

test("a branch that changes more files than one command line holds is judged like any other", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/a"]);
  const folder = "a-folder-with-a-long-name-of-its-own/".repeat(18);
  for (let i = 0; i < 1800; i++) w.write(`${folder}${i}.py`, `x = ${i}\n`);
  w.commit("feat: Add many");
  land(w, "feat/a", "--squash");
  later(w, "feat/a", edit(w, `${folder}1.py`, "x = -1\n"));
  assert.equal(branch(w, ["prune", "feat/a"]), "deleted feat/a");
});

test("merging into a base halfway through a rebase isn't said to be done", () => {
  const w = world({ origin: false });
  w.write("b.py", "b = 1\n");
  w.commit("feat: Add b");
  const x = join(w.top, "x");
  w.git(["worktree", "add", "-q", "-b", "feat/x", x, "main"]);
  w.write("x.py", "x = 1\n", x);
  w.commit("feat: Add x", x);
  w.sh(`GIT_SEQUENCE_EDITOR="sed -i.bak 's/^pick/edit/'" git rebase -i HEAD~1`);
  const { stdout } = w.wbc(["branch", "merge", "feat/x", "main"], x);
  const isIn = w.sh("git merge-base --is-ancestor feat/x main").status === 0;
  assert.equal(/^merged feat\/x into main/.test(stdout), isIn, stdout);
});

test("a rebase in progress isn't thrown away by a merge", () => {
  const w = world({ origin: false });
  w.plan({ name: "cart-extras", prs: [cart({ checks: ["true"] })] });
  w.wbc(["start", "cart-extras", "--check", "true"]);
  const tree = w.tree("cart-extras");
  w.write("shop.py", "total = 2\n", tree);
  w.commit("feat: Two", tree);
  w.write("shop.py", "total = 3\n");
  w.git(["commit", "-qam", "feat: Three"]);
  w.sh("git rebase main", tree);
  w.write("shop.py", "total = 5\n", tree);
  w.commit("feat: Both", tree);
  w.wbc(["branch", "merge", "feat/cart-extras", "main"]);
  assert.equal(w.read(join(tree, "shop.py")), "total = 5\n");
});

test("commits made halfway through a rebase keep their checkout", () => {
  const w = world();
  w.plan({ name: "cart-extras", prs: [cart()] });
  w.wbc(["start", "cart-extras", "--check", "true"]);
  const tree = w.tree("cart-extras");
  w.write("a.py", "a = 1\n", tree);
  w.commit("feat: A", tree);
  w.git(["push", "-q", "origin", "feat/cart-extras:main"], tree);
  w.sh(`GIT_SEQUENCE_EDITOR="sed -i.bak 's/^pick/edit/'" git rebase -i HEAD~1`, tree);
  w.write("b.py", "b = 1\n", tree);
  w.commit("feat: B", tree);
  w.wbc(["branch", "prune", "feat/cart-extras"]);
  assert.ok(existsSync(join(tree, "b.py")));
});

test("a worktree on a disk that's away outlives the clean-up of another branch", () => {
  const w = world();
  const disk = join(w.top, "disk");
  mkdirSync(disk);
  w.git(["worktree", "add", "-q", "--detach", join(disk, "exp")]);
  w.write("exp.py", "x = 1\n", join(disk, "exp"));
  w.commit("wip: Try it", join(disk, "exp"));
  w.git(["branch", "feat/a"]);
  renameSync(disk, `${disk}-away`);
  w.wbc(["branch", "prune", "feat/a"]);
  renameSync(`${disk}-away`, disk);
  assert.equal(w.sh("git status", join(disk, "exp")).status, 0);
});

test("the main checkout stays when the default branch can't move up", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/a"]);
  w.write("a.py", "a = 1\n");
  w.commit("feat: Add a");
  w.git(["push", "-q", "origin", "feat/a:main"]);
  w.git(["switch", "-q", "main"]);
  w.write("own.py", "");
  w.commit("chore: Mine");
  w.git(["switch", "-q", "feat/a"]);
  assert.match(w.wbc(["branch", "prune", "feat/a"]).stderr, /^kept feat\/a/);
  assert.equal(w.git(["branch", "--show-current"]), "feat/a");
});

test("a clean-up keeps the branch work is merged into, and the repo's default one", () => {
  const w = world();
  w.git(["switch", "-qc", "feat/a"]);
  assert.equal(branch(w, ["prune", "main"]), "kept main: it's the default branch");
  assert.equal(branch(w, ["prune", "main", "feat/a"]), "kept main: it's the default branch\ndeleted feat/a");
  // Behind another one it was merged into, as where `next` is released from.
  w.git(["push", "-q", "origin", "main:next"]);
  w.git(["switch", "-qc", "next"]);
  assert.equal(branch(w, ["prune", "--base", "next", "main"]), "kept main: it's the default branch");
  w.git(["switch", "-q", "main"]);
  assert.equal(branch(w, ["prune", "--base", "next", "next"]), "kept next: it's the branch work is merged into");
  assert.ok(has(w, "main") && has(w, "next"));
});

test("with no origin a clean-up keeps the default branch where git can tell which it is, and the base anywhere", () => {
  const w = world({ origin: false });
  w.git(["branch", "feat/a"]);
  w.write("a.py", "");
  w.commit("feat: Add a");
  w.git(["switch", "-q", "feat/a"]);
  assert.equal(branch(w, ["prune", "main"]), "kept main: it's the default branch");
  assert.equal(branch(w, ["merge", "main", "feat/a"]).split("\n").at(-1), "kept main: it's the default branch");
  w.git(["switch", "-q", "main"]);
  assert.equal(branch(w, ["prune", "--base", "feat/a", "feat/a"]), "kept feat/a: it's the branch work is merged into");
  assert.ok(has(w, "main") && has(w, "feat/a"));
});

test("a clean-up keeps them however their names are typed, on a disk that ignores case", () => {
  const w = world({ origin: false });
  w.git(["branch", "feat/a"]);
  w.git(["switch", "-qc", "feat/b"]);
  branch(w, ["prune", "Main"]);
  assert.ok(has(w, "main"));
  branch(w, ["prune", "--base", "Feat/A", "feat/a"]);
  assert.ok(has(w, "feat/a"));
  branch(w, ["prune", "--base", "feat/a", "Feat/A"]);
  assert.ok(has(w, "feat/a"));
});
