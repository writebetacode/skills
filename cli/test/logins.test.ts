import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { hosted } from "./hosts.ts";

test("each host the repos are on and each other place there's a login is named with how to get in", () => {
  const w = hosted("github");
  w.answer(
    "glab",
    "auth status --all",
    "gitlab.com\n  ✓ Logged in to gitlab.com as eval-user\nold.acme.test\n  x No token\n",
    1,
  );
  w.answer("glab", "auth status --hostname gitlab.acme.test", "x No token found\n", 1);
  w.answer("acli", "jira auth status", "✗ Error: unauthorized\n", 1);
  const web = join(w.top, "web");
  w.write("web/README.md", "Web\n", w.top);
  w.git(["init", "-q"], web);
  w.git(["remote", "add", "origin", "git@gitlab.acme.test:acme/web.git"], web);
  const says = (...args: string[]) => w.wbc(["repo", "logins", ...args]).stdout.trimEnd();
  assert.equal(says(), "GitHub: logged in\nGitLab: gitlab.com: logged in");
  assert.equal(
    says(w.repo, web, "--jira"),
    `GitHub: logged in
GitLab: gitlab.acme.test: not logged in: \`glab auth login --hostname gitlab.acme.test --web\`
GitLab: gitlab.com: logged in
Jira: not logged in: \`acli jira auth login --web\``,
  );
  assert.deepEqual(w.writes(), []);
});

test("a tool that isn't there says where to get it, a check with no network says so, and a repo on no host is said", () => {
  const w = hosted("github");
  w.answer("gh", "auth status *", "dial tcp: lookup github.com: no such host\n", 1);
  w.sh("rm ~/tools/gh 2>/dev/null; true");
  const alone = join(w.top, "alone");
  w.write("alone/README.md", "Alone\n", w.top);
  w.git(["init", "-q"], alone);
  const said = w.wbc(["repo", "logins", w.repo, alone, join(w.top, "gone")]).stdout;
  assert.match(said, /^GitHub: couldn't check: dial tcp/m);
  assert.match(said, /^.*alone: no origin remote, so it's on no host$/m);
  assert.match(said, /^.*gone: /m);
});

test("a repo's page is told from its remote, however that's written", () => {
  assert.equal(hosted("github").wbc(["repo", "url"]).stdout, "https://github.com/acme/shop\n");
  const w = hosted("gitlab");
  assert.equal(w.wbc(["repo", "url", w.repo]).stdout, "https://gitlab.com/acme/shop\n");
  w.git(["remote", "remove", "origin"]);
  assert.match(w.wbc(["repo", "url"]).stderr, /no origin remote/);
});
