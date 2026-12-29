import assert from "node:assert/strict";
import { mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { address, hostName } from "../../src/repo/address.ts";
import { branchTicket } from "../../src/repo/repo.ts";
import { world } from "../world.ts";

/** A world, and what a command answers in it: its words, or why not. */
function asking(options?: Parameters<typeof world>[0]) {
  const w = world(options);
  const ask = (args: string[], cwd = w.repo) => {
    const { status, stdout, stderr } = w.wbc(args, cwd);
    return status ? `${status}: ${stderr.trim()}` : stdout.replace(/\n$/, "");
  };
  return { ...w, repo: realpathSync(w.repo), vault: realpathSync(w.vault), top: realpathSync(w.top), ask };
}

test("a worktree, a folder in one and a removed one of Claude Code's all have the main checkout", () => {
  const w = asking();
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", own]);
  const claude = join(w.repo, ".claude/worktrees/fix");
  w.git(["worktree", "add", "-q", claude]);
  mkdirSync(join(claude, "docs"));
  for (const folder of [w.repo, own, claude, join(claude, "docs")])
    assert.equal(w.ask(["repo", "main"], folder), w.repo);
  const gone = join(w.repo, ".claude/worktrees/gone");
  w.git(["worktree", "add", "-q", gone]);
  w.git(["worktree", "remove", gone]);
  for (const folder of [gone, join(gone, "docs")]) assert.equal(w.ask(["repo", "main", folder]), w.repo);
});

test("a submodule has its own checkout, in a worktree of its parent too", () => {
  const w = asking();
  w.git(["-c", "protocol.file.allow=always", "submodule", "--quiet", "add", join(w.top, "origin.git"), "lib"]);
  w.commit("feat: Add a library");
  assert.equal(w.ask(["repo", "main"], join(w.repo, "lib")), join(w.repo, "lib"));
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", own]);
  w.git(["-c", "protocol.file.allow=always", "submodule", "--quiet", "update", "--init"], own);
  assert.equal(w.ask(["repo", "main"], join(own, "lib")), join(w.repo, "lib"));
});

test("in a bare repo git won't look into, the default branch is git's refusal, never none", () => {
  const w = asking();
  assert.match(w.ask(["repo", "default-branch"], join(w.top, "origin.git")), /^1: .*cannot use bare repository/);
});

test("a bare repo's worktree is its own checkout, and its git folder is never one", () => {
  const w = asking();
  const bare = join(w.top, "origin.git");
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", own, "main"], bare);
  assert.equal(w.ask(["repo", "main"], own), own);
  assert.match(w.ask(["repo", "main"], bare), /^1: .*a git folder or a bare repo's own folder, with no checkout$/);
  assert.match(w.ask(["repo", "main", join(w.repo, ".git")]), /with no checkout$/);
});

test("a git folder kept elsewhere still has its checkout", () => {
  const w = asking();
  const apart = join(w.top, "apart");
  w.git(["clone", "-q", "--separate-git-dir", join(w.top, "apart.git"), join(w.top, "origin.git"), apart]);
  assert.equal(w.ask(["repo", "main"], apart), apart);
});

test("outside a repo there's no main checkout, and it says so", () => {
  const w = asking();
  assert.equal(w.ask(["repo", "main"], w.vault), `1: not in a git repo: ${w.vault}`);
  assert.equal(w.ask(["repo", "main", "nowhere"]), "1: no such folder: nowhere");
});

test("the default branch is origin's own, asked afresh", () => {
  const w = asking();
  assert.equal(w.ask(["repo", "default-branch"]), "main");
  w.git(["branch", "trunk", "main"], join(w.top, "origin.git"));
  w.git(["fetch", "-q"]);
  w.git(["symbolic-ref", "HEAD", "refs/heads/trunk"], join(w.top, "origin.git"));
  assert.equal(w.ask(["repo", "default-branch", w.repo], w.home), "trunk");
});

test("with no origin the default branch is a local one: git's setting, main, master, else the one checked out", () => {
  const w = asking({ origin: false });
  w.git(["switch", "-qc", "work"]);
  assert.equal(w.ask(["repo", "default-branch"]), "main");
  w.git(["branch", "-qm", "main", "master"]);
  assert.equal(w.ask(["repo", "default-branch"]), "master");
  w.git(["branch", "-qm", "master", "trunk"]);
  assert.equal(w.ask(["repo", "default-branch"]), "work");
  w.git(["config", "init.defaultBranch", "trunk"]);
  assert.equal(w.ask(["repo", "default-branch"]), "trunk");
});

test("an origin that's broken is never covered up by a local branch", () => {
  const w = asking();
  w.git(["remote", "set-head", "origin", "-d"]);
  w.git(["remote", "set-url", "origin", join(w.top, "gone.git")]);
  assert.equal(w.ask(["repo", "default-branch"]), "1: origin has no default branch");
});

const hosts: [string, string][] = [
  ["git@github.com:acme/shop.git", "github"],
  ["ssh://git@ssh.github.com:443/acme/shop.git", "github"],
  ["https://user:secret@gitlab.com/acme/github-sync.git", "gitlab"],
  ["https://gitlab.example.com:8443/acme/shop", "gitlab"],
  ["ssh://git@altssh.gitlab.com:443/acme/shop.git", "gitlab"],
  ["git@work:acme/shop.git", "gitlab"],
];
test("the host is judged by origin's host name, an alias seen through, never by its path", () => {
  const w = asking();
  // ssh reads its config from the account's home, whatever HOME says, so a stand-in answers for the alias.
  const ssh = `#!/bin/sh\n[ "$2" = work ] && host=gitlab.example.com || host=$2\necho "user git"; echo "hostname $host"\n`;
  writeFileSync(join(w.top, "tools/ssh"), ssh, { mode: 0o755 });
  for (const [url, host] of hosts) {
    w.git(["remote", "set-url", "origin", url]);
    assert.equal(w.ask(["repo", "host"]), host, url);
  }
  assert.equal(w.ask(["repo", "host", "--name"]), "gitlab.example.com");
  assert.equal(w.ask(["repo", "host", "--name", "https://github.com/acme/shop/pull/3"]), "github.com");
});

test("no remote is told apart from a host nobody recognizes", () => {
  const w = asking();
  for (const tool of ["gh", "glab"]) writeFileSync(join(w.top, "tools", tool), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  assert.match(w.ask(["repo", "host"]), /^1: can't tell whether origin is on GitHub or GitLab: ask the user$/);
  writeFileSync(join(w.top, "tools/glab"), "#!/bin/sh\n", { mode: 0o755 });
  assert.equal(w.ask(["repo", "host"]), "gitlab");
  w.git(["remote", "remove", "origin"]);
  assert.equal(w.ask(["repo", "host"]), "none");
  assert.equal(w.ask(["repo", "host", "--name"]), "1: no origin remote");
});

test("a repo's name is its hub's, whose origin is the same however it's written, else its address's last part", () => {
  const w = asking();
  w.git(["remote", "set-url", "origin", "git@github.com:Acme/Shop.git"]);
  assert.equal(w.ask(["repo", "name"]), "shop");
  w.write("repos/other.md", "---\norigin: https://github.com/acme/other\n---\n", w.vault);
  w.write("repos/a note.md", "One.\n\n---\norigin: git@github.com:acme/shop.git\n---\n", w.vault);
  w.write("repos/the store.md", '---\ntype: repo\norigin: "https://github.com/acme/shop"\n---\n', w.vault);
  const own = join(w.top, "beside");
  w.git(["worktree", "add", "-q", own]);
  assert.equal(w.ask(["repo", "name"], own), "the store");
  w.git(["remote", "remove", "origin"]);
  assert.equal(w.ask(["repo", "name"], own), "shop");
  assert.equal(w.ask(["repo", "name", w.vault]), "my vault");
});

test("related repos come from both files of the main checkout, a sibling folder when no path is given", () => {
  const w = asking();
  const beside = join(w.top, "web");
  mkdirSync(beside);
  w.write(
    "CLAUDE.md",
    "# Shop\n\n## Related repos\n\n- acme/web: shows the shop\n- api (~/api): prices\n\n## Other\n\n- no: this\n",
  );
  w.write("CLAUDE.local.md", "## Related repos\n- gone (../gone)\n");
  const lines = [
    `acme/web\t${beside}\tshows the shop`,
    `api\t${join(w.home, "api")}\tprices`,
    `gone\t${w.repo}/../gone\t`,
  ];
  assert.equal(w.ask(["repo", "related"]), lines.join("\n"));
  const own = join(w.repo, ".claude/worktrees/fix");
  w.git(["worktree", "add", "-q", own]);
  assert.equal(w.ask(["repo", "related"], own), lines.join("\n"));
  assert.equal(w.ask(["repo", "related"], w.vault), "");
  assert.match(w.ask(["repo", "related", join(w.repo, ".git")]), /^1: no checkout to read Related repos from/);
});

test("a related repo's folder can have brackets in its name, and what follows it brackets of its own", () => {
  const w = asking();
  const lines = [
    ["- acme/web (../web (old)): shows the shop (its front)", "acme/web", "../web (old)", "shows the shop (its front)"],
    ["- api (../api (v2) (new))", "api", "../api (v2) (new)", ""],
    ["- till (../till) takes payments (cards)", "till", "../till", "takes payments (cards)"],
    ["- jobs (../jobs): run (nightly): all", "jobs", "../jobs", "run (nightly): all"],
    ["- open (../open (half): left open", "open", "../open (half", "left open"],
  ];
  w.write("CLAUDE.md", `## Related repos\n${lines.map(([line]) => `${line}\n`).join("")}`);
  const said = lines.map(([, name, path, how]) => `${name}\t${w.repo}/${path}\t${how}`);
  assert.equal(w.ask(["repo", "related"]), said.join("\n"));
});

test("an example in a code block isn't a related repo, with a heading of its own or under the real one", () => {
  const w = asking();
  const example = (text: string) => `\`\`\`md\n${text}- acme/made-up (../made-up): an example\n\`\`\`\n`;
  w.write("CLAUDE.md", `# Shop\n\n${example("## Related repos\n\n")}`);
  assert.equal(w.ask(["repo", "related"]), "");
  w.write("CLAUDE.md", `## Related repos\n\nAs in:\n\n${example("")}\n- acme/web (../web): shows the shop\n`);
  assert.equal(w.ask(["repo", "related"]), `acme/web\t${w.repo}/../web\tshows the shop`);
});

test("related repos are read from a file with Windows line endings", () => {
  const w = asking();
  w.write("CLAUDE.md", "# Shop\r\n\r\n## Related repos\r\n\r\n- acme/web (../web): shows the shop\r\n\r\n## Other\r\n");
  assert.equal(w.ask(["repo", "related"]), `acme/web\t${w.repo}/../web\tshows the shop`);
});

test("a pull request's link finds the checkout whose origin it's in, never one that only starts alike", () => {
  const w = asking();
  w.git(["remote", "set-url", "origin", "git@github.com:acme/shop.git"]);
  w.git(["clone", "-q", join(w.top, "origin.git"), join(w.top, "web")]);
  w.git(["remote", "set-url", "origin", "https://github.com/acme/shop-web.git"], join(w.top, "web"));
  w.write("CLAUDE.md", "## Related repos\n- web\n- gone\n");
  const find = (url: string) => w.ask(["repo", "related", "--origin", url]);
  assert.equal(find("https://github.com/acme/shop/pull/3"), `shop\t${w.repo}`);
  assert.equal(find("https://github.com/Acme/shop-web/pull/9#discussion_r1"), `web\t${join(w.top, "web")}`);
  assert.match(find("https://github.com/acme/api/pull/1"), /^1: no checkout here or in ## Related repos has /);
});

test("spec folders are those holding tracked Markdown, most specs first", () => {
  const w = asking();
  assert.equal(w.ask(["repo", "specs"]), "docs/specs");
  assert.equal(w.ask(["repo", "specs", "--existing"]), "");
  for (const file of ["docs/specs/a.md", "openspec/specs/a.md", "openspec/specs/specs/b.md", "specs.md", "specs/x.txt"])
    w.write(file, "# One\n");
  w.commit("docs: Specify");
  w.write("untracked/specs/a.md", "# One\n");
  assert.equal(w.ask(["repo", "specs"]), "openspec/specs\ndocs/specs");
  assert.equal(w.ask(["repo", "specs", "--existing", w.repo], w.home), "openspec/specs\ndocs/specs");
  assert.equal(w.ask(["repo", "specs"], w.vault), `1: not in a git repo: ${w.vault}`);
});

const tickets: Record<string, string | undefined> = {
  "feat/abc-123-login": "ABC-123",
  "ABC-123": "ABC-123",
  "fix/login-142": "LOGIN-142",
  "fix/http-500-retries": "HTTP-500",
  "feat/123-login": "#123",
  "feat-123": "#123",
  "FEAT-123/x": "#123",
  "feat/fix-9-it": "#9",
  "acme/abc-7_x": "ABC-7",
  "renovate/lodash-4.x": undefined,
  "fix/login-timeout": undefined,
  "fix/a-1": undefined,
  "fix/abcdefghijk-1": undefined,
  "fix/123abc": undefined,
  "a/b/abc-1": undefined,
  main: undefined,
};
test("a branch's ticket is read at its start or right after its type, and nowhere else", () => {
  for (const [branch, ticket] of Object.entries(tickets)) assert.equal(branchTicket(branch), ticket, branch);
  const w = asking();
  assert.equal(w.ask(["repo", "ticket"]), "none");
  w.git(["switch", "-qc", "feat/abc-12-x"]);
  assert.equal(w.ask(["repo", "ticket"]), "ABC-12");
  assert.equal(w.ask(["repo", "ticket", "fix/9-y"]), "#9");
  w.git(["switch", "-q", "--detach"]);
  assert.equal(w.ask(["repo", "ticket"]), "1: no branch given, and none checked out");
});

test("one address is one repo, however it's written", () => {
  const same = ["git@h.com:A/b.git", "ssh://git@h.com:22/a/b", "https://u:p@h.com/a/b.git/", "https://h.com/a/b/"];
  assert.deepEqual([...new Set([...same, "HTTPS://h.com/a/b", "git@h.com:/a/b"].map(address))], ["h.com/a/b"]);
  // An owner that's all digits is no port.
  assert.equal(address("git@h.com:1234/b.git"), "h.com/1234/b");
  assert.equal(address("/some/folder/origin.git"), "/some/folder/origin");
  assert.equal(address("/some/folder/.git"), "/some/folder");
  assert.equal(hostName("HTTPS://u:p@H.com/a/b"), "h.com");
  assert.equal(hostName("/some/folder/origin.git"), "");
  assert.equal(hostName("https://h.com:8443/a/b"), "h.com");
});

test("a folder that's gone is nobody's checkout", () => {
  const w = asking();
  const gone = join(w.top, "gone");
  mkdirSync(gone);
  rmSync(gone, { recursive: true });
  assert.equal(w.ask(["repo", "name", gone]), `1: no such folder: ${gone}`);
});

test("a default branch renamed on origin is seen before it's been fetched", () => {
  const w = asking();
  w.git(["branch", "-m", "main", "trunk"], join(w.top, "origin.git"));
  assert.equal(w.ask(["repo", "default-branch"]), "trunk");
  // Out of reach, it's the one git last saw there.
  w.git(["remote", "set-url", "origin", join(w.top, "gone.git")]);
  assert.equal(w.ask(["repo", "default-branch"]), "main");
});

test("a repo git won't read is told in git's words, not as no repo", () => {
  const w = asking();
  w.write(".git/config", "[core\n");
  assert.match(w.ask(["repo", "main"]), /^1: .*bad config/);
});

test("offline, the default branch is the one wbc last heard of", () => {
  const w = world();
  const origin = join(w.top, "origin.git");
  w.git(["branch", "-m", "main", "trunk"], origin);
  w.git(["symbolic-ref", "HEAD", "refs/heads/trunk"], origin);
  w.git(["fetch", "-q", "origin"]);
  assert.equal(w.wbc(["repo", "default-branch"]).stdout, "trunk\n");
  w.git(["remote", "set-url", "origin", join(w.top, "gone.git")]);
  assert.equal(w.wbc(["repo", "default-branch"]).stdout, "trunk\n");
});

test("the default branch goes by its own name, whatever tag or branch here has the same", () => {
  const w = asking();
  w.git(["branch", "origin/main"]);
  w.git(["remote", "set-url", "origin", join(w.top, "gone.git")]);
  assert.equal(w.ask(["repo", "default-branch"]), "main");

  const alone = asking({ origin: false });
  alone.git(["branch", "-qm", "main", "work"]);
  alone.git(["tag", "work"]);
  assert.equal(alone.ask(["repo", "default-branch"]), "work");
});
