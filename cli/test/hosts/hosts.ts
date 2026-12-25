import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { find } from "../../src/commands.ts";
import { type World, world } from "../world.ts";

// A world whose origin is on GitHub or GitLab, its answers saved in the shape each really gives, names made up.

export const HOSTS = ["github", "gitlab"] as const;
export type HostName = (typeof HOSTS)[number];
type Json = Record<string, unknown>;

const saved = (path: string) => JSON.parse(readFileSync(join(import.meta.dirname, "answers", path), "utf8"));
const CLI = { github: "gh", gitlab: "glab" };
const SITE = { github: "github.com", gitlab: "gitlab.com" };
export const PULL = {
  github: "https://github.com/acme/shop/pull/7",
  gitlab: "https://gitlab.com/acme/shop/-/merge_requests/7",
};
/** Each note's link in the saved threads: Dana's on a line, yours in it, yours alone and resolved, Dana's general one. */
export const NOTE = {
  github: {
    dana: "#discussion_r9001",
    you: "#discussion_r9002",
    own: "#discussion_r9003",
    general: "#issuecomment-8001",
  },
  gitlab: { dana: "#note_9001", you: "#note_9002", own: "#note_9003", general: "#note_8001" },
};

/** A pull request's state in words, as each host gives it. */
export type Pulled = Partial<{
  state: "open" | "merged" | "closed";
  draft: boolean;
  title: string;
  body: string;
  mine: boolean;
  head: string;
  checks: "pass" | "fail" | "pending" | "none";
  mergedAs: string;
  branch: string;
  base: string;
  /** The commit of its base the host last compared it with. */
  onto: string;
  fork: boolean;
  /** Whose review is waited for, what it's labelled and who it's assigned to; `null`, the host doesn't tell. */
  asked: string[] | null;
  labels: string[] | null;
  assignees: string[] | null;
}>;
/** Everyone there is, by login. */
const IDS: Record<string, number> = { "eval-user": 1, dana: 2, sam: 3 };
const people = (names: string[]) => names.map((name) => ({ id: IDS[name], login: name, username: name }));
/** What's given of a pull request's people and labels, under the names its host has for them. */
const tagged = ({ asked, labels, assignees }: Pulled, called: string, asLabel: (name: string) => unknown): Json => ({
  ...(asked === undefined ? {} : { [called]: asked ? people(asked) : undefined }),
  ...(labels === undefined ? {} : { labels: labels ? labels.map(asLabel) : undefined }),
  ...(assignees === undefined ? {} : { assignees: assignees ? people(assignees) : undefined }),
});

const AS: Record<HostName, (json: Json, pulled: Pulled) => Json> = {
  github: (json, { state = "open", draft = false, title, body, mine = true, head, checks = "pass", ...more }) => ({
    ...json,
    ...tagged(more, "reviewRequests", (name) => ({ name })),
    isCrossRepository: more.fork ?? false,
    ...(more.branch ? { headRefName: more.branch } : {}),
    ...(more.base ? { baseRefName: more.base } : {}),
    ...(more.onto ? { baseRefOid: more.onto } : {}),
    ...(more.mergedAs ? { mergeCommit: { oid: more.mergedAs } } : {}),
    state: state.toUpperCase(),
    isDraft: draft,
    ...(title === undefined ? {} : { title }),
    ...(body === undefined ? {} : { body }),
    ...(mine ? {} : { author: { login: "dana" } }),
    headRefOid: head,
    statusCheckRollup:
      checks === "none"
        ? []
        : [
            {
              __typename: "CheckRun",
              status: checks === "pending" ? "IN_PROGRESS" : "COMPLETED",
              conclusion: { pass: "SUCCESS", fail: "FAILURE", pending: "" }[checks],
            },
          ],
  }),
  gitlab: (json, { state = "open", draft = false, title, body, mine = true, head, checks = "pass", ...more }) => ({
    ...json,
    ...tagged(more, "reviewers", (name) => name),
    source_project_id: more.fork ? 99 : json.project_id,
    target_project_id: json.project_id,
    ...(more.branch ? { source_branch: more.branch } : {}),
    ...(more.base ? { target_branch: more.base } : {}),
    ...(more.onto ? { diff_refs: { base_sha: more.onto, start_sha: "bbb", head_sha: head } } : {}),
    ...(more.mergedAs ? { merge_commit_sha: more.mergedAs } : {}),
    state: state === "open" ? "opened" : state,
    draft,
    title: `${draft ? "Draft: " : ""}${title ?? json.title}`,
    ...(body === undefined ? {} : { description: body }),
    ...(mine ? {} : { author: { id: 2, username: "dana" } }),
    sha: head,
    head_pipeline:
      checks === "none"
        ? null
        : { ...(json.head_pipeline as Json), status: { pass: "success", fail: "failed", pending: "running" }[checks] },
  }),
};

let ready = "";
/** The branch the pull request is for, two commits long and pushed, made once and copied. */
function branched(w: World) {
  const parts = [w.repo, join(w.top, "origin.git")];
  if (ready) {
    for (const part of parts) {
      rmSync(part, { recursive: true });
      cpSync(join(ready, basename(part)), part, { recursive: true });
    }
    return;
  }
  w.git(["switch", "-q", "-c", "feat/saved-carts"]);
  w.write("saved.py", "SAVED = {}\n\n\ndef save(user, items):\n    SAVED[user] = list(items)\n");
  w.commit(
    "feat: Save a cart\n\n- Shoppers lose their cart when they leave\n\nCo-Authored-By: Claude Opus 4.5 (high effort, 2026-12-14)",
  );
  w.write("shop.py", "total = 2\n");
  w.commit("feat: Restore it\n\n- A saved cart has to come back\n\nCo-Authored-By: Claude Opus 4.5 (1M context)");
  w.git(["push", "-q", "-u", "origin", "feat/saved-carts"]);
  ready = mkdtempSync(join(tmpdir(), "wbc-branched-"));
  process.on("exit", () => rmSync(ready, { recursive: true, force: true }));
  for (const part of parts) cpSync(part, join(ready, basename(part)), { recursive: true });
}

export function hosted(host: HostName) {
  const w = world();
  branched(w);
  const tools = join(w.top, "tools");
  const sent = join(w.top, "sent");
  mkdirSync(sent);
  writeFileSync(join(tools, "sent-to"), `${sent}\n`);
  for (const cli of ["gh", "glab", "acli"]) {
    copyFileSync(join(import.meta.dirname, "../../../evals/lib/fake-cli"), join(tools, cli));
    mkdirSync(join(tools, `${cli}.answers`));
  }
  // git's ssh, serving the local origin; and waits that take no time.
  const ssh = `#!/bin/sh\n[ "$1" != -G ] || { echo "hostname $2"; exit; }\nfor last; do :; done\ncd "${w.top}/served" && exec sh -c "$last"\n`;
  writeFileSync(join(tools, "ssh"), ssh, { mode: 0o755 });
  writeFileSync(join(tools, "sleep"), `#!/bin/sh\necho "$1" >> "${sent}/slept"\n`, { mode: 0o755 });
  const served = join(w.top, "served/acme/shop.git");
  mkdirSync(dirname(served), { recursive: true });
  symlinkSync(join(w.top, "origin.git"), served);
  w.git(["remote", "set-url", "origin", `git@${SITE[host]}:acme/shop.git`]);

  let count = 0;
  /** An answer to each call a glob matches, before any given earlier; `once`, to the first alone. */
  const answer = (cli: string, glob: string, says: unknown, code: number | `${number} once` = 0) => {
    const name = `${1000 - ++count}`.padStart(4, "0");
    const text = typeof says === "string" ? says : `${JSON.stringify(says)}\n`;
    writeFileSync(join(tools, `${cli}.answers`, name), `${glob}\n${code}\n${text}`);
  };
  const cli = CLI[host];
  const pullJson = (pulled: Pulled) =>
    AS[host](saved(host === "github" ? "github/pull.json" : "gitlab/merge-request.json"), {
      head: head(),
      ...pulled,
    });
  const head = () => w.git(["rev-parse", "feat/saved-carts"]);
  /** The pull request as the host gives it from now on, or the next time alone. */
  const pull = (pulled: Pulled = {}, once = false) => {
    const code = once ? "0 once" : 0;
    const json = pullJson(pulled);
    const { checks = "pass" } = pulled;
    if (host === "github") {
      answer("gh", "pr view *", json, code);
      const buckets = [
        { name: "test", bucket: checks, link: "https://github.com/acme/shop/actions/runs/31/job/456789" },
      ];
      if (checks === "none") answer("gh", "pr checks *", "no checks reported on the 'feat/saved-carts' branch\n", 1);
      else answer("gh", "pr checks *", buckets, code);
    } else {
      answer("glab", "api projects/acme%2Fshop/merge_requests[?]source_branch=*", [json]);
      answer("glab", "api projects/acme%2Fshop/merge_requests/7 *", json, code);
    }
  };
  /** The host has no pull request for the branch. */
  const none = () => {
    if (host === "github") answer("gh", "pr view *", 'no pull requests found for branch "feat/saved-carts"\n', 1);
    else answer("glab", "api projects/acme%2Fshop/merge_requests[?]source_branch=*", []);
  };

  /** The open pull requests whose base is the branch, by number. */
  const stacked = (...numbers: number[]) => {
    const link = (number: number) => PULL[host].replace(/7$/, `${number}`);
    if (host === "github")
      answer(
        "gh",
        "pr list *--base feat/saved-carts *",
        numbers.map((number) => ({ number, url: link(number), title: `feat: Part ${number}`, isDraft: false })),
      );
    else
      answer(
        "glab",
        "api projects/acme%2Fshop/merge_requests[?]*target_branch=feat%2Fsaved-carts*",
        numbers.map((iid) => ({ iid, web_url: link(iid), title: `feat: Part ${iid}`, draft: false })),
      );
  };

  /** Whether the host lets the branch be deleted. */
  const kept = (isKept = true) => {
    if (host === "github") {
      answer("gh", "api *repos/acme/shop/branches/feat%2Fsaved-carts*", {
        protected: true,
        protection: { enabled: false },
      });
      answer("gh", "api *repos/acme/shop/rules/branches/feat%2Fsaved-carts*", [
        { type: "pull_request" },
        ...(isKept ? [{ type: "deletion" }] : []),
      ]);
    } else
      answer("glab", "api projects/acme%2Fshop/repository/branches/feat%2Fsaved-carts *", {
        name: "feat/saved-carts",
        protected: isKept,
      });
  };

  answer(cli, "auth status *", "Logged in as eval-user\n");
  if (host === "github") {
    answer("gh", "api user *", { login: "eval-user", id: 1 });
    answer("gh", "api graphql *reviewThreads*", saved("github/threads.json"));
    const pullRequest = { latestOpinionatedReviews: { nodes: [] } };
    answer("gh", "api graphql *latestOpinionatedReviews*", { data: { repository: { pullRequest } } });
  } else {
    answer("glab", "api user *", { id: 1, username: "eval-user" });
    answer(
      "glab",
      "api projects/acme%2Fshop/labels[?]search=* *",
      ["bug", "cart", "kept"].map((name) => ({ name })),
    );
    for (const [username, id] of Object.entries(IDS))
      answer("glab", `api users[?]username=${username} *`, [{ id, username }]);
    answer("glab", "api */merge_requests/7/approvals *", {
      approved: true,
      approvals_required: 1,
      approvals_left: 0,
      approved_by: [{ user: { id: 2, username: "dana" } }],
    });
    answer("glab", "api */merge_requests/7/reviewers *", [{ user: { id: 2, username: "dana" }, state: "approved" }]);
    answer("glab", "api */merge_requests/7/discussions[?]*", saved("gitlab/discussions.json"));
    answer("glab", "api */pipelines/31/jobs[?]*", [
      { id: 456789, name: "test", status: "failed", web_url: "https://gitlab.com/acme/shop/-/jobs/456789" },
      {
        id: 456790,
        name: "lint",
        status: "failed",
        allow_failure: true,
        web_url: "https://gitlab.com/acme/shop/-/jobs/456790",
      },
    ]);
  }

  pull();
  stacked();
  kept(false);

  const log = () => (existsSync(join(sent, "calls.log")) ? readFileSync(join(sent, "calls.log"), "utf8") : "");
  /** What was sent: each call that would change something there, with the text it handed over. */
  const writes = () => {
    const calls = log().split(/^(?=WRITE |read {2}\w)/m);
    return calls.filter((call) => call.startsWith("WRITE ")).map((call) => call.slice(6).trimEnd());
  };
  const file = (name: string, text: string) => {
    writeFileSync(join(w.top, name), text);
    return join(w.top, name);
  };
  /** The same, held to its command's own word on whether it sends anything. */
  const wbc = (args: string[], cwd?: string) => {
    const before = writes().length;
    const said = w.wbc(args, cwd);
    if (writes().length > before && !find(args)?.command.sends)
      throw new Error(`wbc ${args.join(" ")} changed something on a host, and isn't marked \`sends\``);
    return said;
  };
  return { ...w, wbc, host, cli, tools, answer, pull, none, stacked, kept, head, log, writes, file, url: PULL[host] };
}
export type Hosted = ReturnType<typeof hosted>;
