import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { after } from "node:test";

import { REPORT } from "../src/usage.ts";
import { wbc as callWbc } from "../src/wbc.ts";

/** Read once: a test that gives `wbc` a temp folder of its own changes it for this process too. */
const TEMP = tmpdir();

const root = join(import.meta.dirname, "../..");

export type TaskSpec = { title: string; how?: string; criteria: [text: string, done: boolean][] };
export type PrSpec = {
  id: string;
  title: string;
  state: string;
  branch: string;
  base?: string;
  repo?: string;
  /** The PRs it needs, by number, and the AI tool to build it, by its command: neither in an older plan. */
  needs?: string;
  cli?: string;
  checks?: string[];
  tasks: TaskSpec[];
};
/**
 * `specs`: by area, committed on the branch of the plan's first PR, in the checkout that has it out or one of the plan's
 * own; `old`: kept in the plan's folder instead, as plans were before.
 */
export type PlanSpec = { name: string; spec?: string; prs: PrSpec[]; specs?: Record<string, string>; old?: boolean };
export type World = ReturnType<typeof world>;

/** What each AI tool sets in the shells it opens. */
const SET = { claude: { CLAUDECODE: "1" }, agy: { ANTIGRAVITY_CONVERSATION_ID: "c-1" } };
export type Running = keyof typeof SET;

/** A plan's one PR, two tasks long and not started, or as given. */
export const cart = (more: Partial<PrSpec> = {}): PrSpec => ({
  id: "01-cart-extras",
  title: "feat: Reward bigger orders",
  state: "todo",
  branch: "feat/cart-extras",
  tasks: [
    { title: "Shipping", criteria: [["An order of 50 or more ships free", false]] },
    { title: "One-line summary", criteria: [["The summary of an empty order reads `No items`", false]] },
  ],
  ...more,
});

/**
 * git settings a user may have that change what it prints or does, each with git's own way after it. Every made-up home
 * has them, so a command that trips over one fails here and not first in someone's work.
 */
export const AWKWARD: Record<string, [theirs: string, plain: string]> = {
  "branch.sort": ["-committerdate", "refname"],
  "color.ui": ["always", "never"],
  "color.diff": ["always", "never"],
  "color.grep": ["always", "never"],
  "column.ui": ["always", "never"],
  "column.tag": ["always", "never"],
  "core.quotePath": ["true", "false"],
  "core.warnAmbiguousRefs": ["false", "true"],
  "diff.algorithm": ["histogram", "myers"],
  "diff.context": ["0", "3"],
  "diff.ignoreSubmodules": ["all", "none"],
  "diff.interHunkContext": ["9", "0"],
  "diff.mnemonicPrefix": ["true", "false"],
  "diff.noprefix": ["true", "false"],
  "diff.relative": ["true", "false"],
  "diff.renameLimit": ["1", "1000"],
  "diff.renames": ["false", "true"],
  "diff.submodule": ["diff", "short"],
  "diff.suppressBlankEmpty": ["true", "false"],
  "format.pretty": ["oneline", "medium"],
  "grep.column": ["true", "false"],
  "grep.fullName": ["true", "false"],
  "grep.patternType": ["perl", "default"],
  "i18n.commitEncoding": ["ISO-8859-1", "UTF-8"],
  "i18n.logOutputEncoding": ["ISO-8859-1", "UTF-8"],
  "log.abbrevCommit": ["true", "false"],
  "log.date": ["relative", "default"],
  "log.decorate": ["short", "false"],
  "log.diffMerges": ["first-parent", "separate"],
  "log.follow": ["true", "false"],
  "log.showSignature": ["true", "false"],
  "merge.directoryRenames": ["false", "conflict"],
  "merge.renameLimit": ["1", "7000"],
  "merge.renames": ["false", "true"],
  "rebase.updateRefs": ["true", "false"],
  "safe.bareRepository": ["explicit", "all"],
  "status.branch": ["true", "false"],
  "status.renames": ["false", "true"],
  "status.short": ["true", "false"],
  "status.showUntrackedFiles": ["no", "normal"],
  "tag.sort": ["-version:refname", "refname"],
  "trailer.separators": ["=", ":"],
};
const PLAINLY = Object.entries(AWKWARD).flatMap(([name, [, plain]]) => ["-c", `${name}=${plain}`]);

let made = "";
/** The repo every world starts from, made once and copied, since git is most of a test's time. */
function template(): string {
  if (made) return made;
  made = mkdtempSync(join(TEMP, "wbc-template-"));
  // Not after(), which inside a test runs when that test ends.
  process.on("exit", () => rmSync(made, { recursive: true, force: true }));
  const script = `git init -q --bare origin.git && git init -q shop && cd shop &&
    echo '# shop' > README.md && echo 'total = 1' > shop.py && git add . && git commit -qm 'feat: Start a shop' &&
    git remote add origin ../origin.git && git push -q origin main && git remote set-head origin main`;
  const config = [
    "user.name=Eval User",
    "user.email=eval@example.com",
    "init.defaultBranch=main",
    "maintenance.auto=false",
  ];
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_COUNT: `${config.length}`,
  };
  config.forEach((entry, i) => {
    [env[`GIT_CONFIG_KEY_${i}`], env[`GIT_CONFIG_VALUE_${i}`]] = entry.split("=");
  });
  const { status, stderr } = spawnSync("sh", ["-c", script], { cwd: made, env, encoding: "utf8" });
  if (status) throw new Error(stderr);
  return made;
}

/**
 * A home folder with a vault, a repo on main with an origin, and a wbc to call, all under a folder with a space in its
 * name, since every path wbc prints gets pasted into a shell. `running`: the AI tools whose shell it's called from, both
 * when one was opened from the other's.
 */
export function world(options: { origin?: boolean; vault?: boolean; running?: Running[] } = {}) {
  const top = mkdtempSync(join(TEMP, "wbc world "));
  after(() => rmSync(top, { recursive: true, force: true }));
  const home = join(top, "home");
  const vault = join(home, "my vault");
  const repo = join(top, "shop");
  const bin = join(top, "a link", "wbc");
  for (const dir of [join(home, ".claude"), vault, repo, dirname(bin)]) mkdirSync(dir, { recursive: true });
  symlinkSync(join(root, "bin/wbc"), bin);
  if (options.vault !== false) writeFileSync(join(home, ".claude/CLAUDE.md"), "## Vault\n- Knowledge: ~/my vault\n");
  const theirs = Object.entries(AWKWARD).map(([name, [value]]) => {
    const [section, key] = name.split(".");
    return `[${section}]\n\t${key} = ${value}\n`;
  });
  writeFileSync(
    join(home, ".gitconfig"),
    `[user]\n\tname = Eval User\n\temail = eval@example.com\n[init]\n\tdefaultBranch = main\n[maintenance]\n\tauto = false\n${theirs.join("")}`,
  );
  // markdownlint comes through npx, from the network: a stand-in takes out each FIXABLE, reports each line saying BAD,
  // and keeps the folder it ran in with the names it was given.
  const tools = join(top, "tools");
  mkdirSync(tools);
  const npx = `#!/bin/sh
bad=0
for file; do
  case $file in :*) file=\${file#:} ;; *) continue ;; esac
  echo "$PWD $file" >> "$HOME/linted"
  ! grep -q ' FIXABLE' "$file" || { sed 's/ FIXABLE//' "$file" > "$file.new" && cat "$file.new" > "$file" && rm "$file.new"; }
  awk -v name="$file" '/BAD/ { print name ":" NR " " $0 > "/dev/stderr"; bad = 1 } END { exit bad }' "$file" || bad=1
done
exit $bad
`;
  writeFileSync(join(tools, "npx"), npx, { mode: 0o755 });
  // What any login shell has and what the tools running set: nothing of the shell the tests run in.
  const env = {
    ...{ HOME: home, PATH: `${tools}:${process.env.PATH}`, TMPDIR: TEMP },
    // One cache for every made-up home, or each would start wbc cold.
    XDG_CACHE_HOME: join(TEMP, "wbc-tests-cache"),
    ...Object.assign({}, ...(options.running ?? ["claude"]).map((tool) => SET[tool])),
    // As awkward as the git settings: gh colors even its JSON for it.
    CLICOLOR_FORCE: "1",
    // git takes it over any number of lines it's asked for.
    GIT_DIFF_OPTS: "--unified=0",
    // Where the repo's check has each call to a host's tool kept.
    ...(process.env.WBC_CALLS ? { WBC_CALLS: process.env.WBC_CALLS } : {}),
  };

  const sh = (command: string, cwd = repo) => {
    const { status, stdout, stderr } = spawnSync("sh", ["-c", command], { cwd, env, encoding: "utf8" });
    return { status, stdout, stderr };
  };
  /** A test's own git, which none of the awkward settings reach. */
  const git = (args: string[], cwd = repo) => {
    const own = { ...env, GIT_DIFF_OPTS: "" };
    const { status, stdout, stderr } = spawnSync("git", [...PLAINLY, ...args], { cwd, env: own, encoding: "utf8" });
    if (status) throw new Error(`git ${args.join(" ")}: ${stderr}`);
    return stdout.trimEnd();
  };
  const write = (path: string, text: string, cwd = repo) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), text);
  };
  const commit = (message: string, cwd = repo) => {
    git(["add", "."], cwd);
    git(["commit", "-qm", message], cwd);
  };

  cpSync(join(template(), "shop"), repo, { recursive: true });
  if (options.origin === false) git(["remote", "remove", "origin"]);
  else {
    cpSync(join(template(), "origin.git"), join(top, "origin.git"), { recursive: true });
    git(["remote", "set-url", "origin", join(top, "origin.git")]);
  }

  const branches = new Map<string, string>();
  /** The checkout made for a plan's PR, its first when none is given, by the path git gives it. */
  const tree = (name: string, id = `01-${name}`) => {
    const branch = branches.get(`${name}/${id}`);
    if (!branch) throw new Error(`no PR ${id} in a plan ${name}`);
    return join(realpathSync(repo), ".worktrees", branch.replaceAll("/", "-"));
  };
  const plan = (spec: PlanSpec) => {
    const folder = join(vault, "plans", spec.name);
    for (const { id, branch } of spec.prs) branches.set(`${spec.name}/${id}`, branch);
    const put = (path: string, text: string) => write(path, text, folder);
    put(`${spec.name}.md`, "---\ntype: plan\nstatus: active\nrepos: []\nupdated: 2026-11-03\n---\n\nA plan.\n");
    const from = spec.old ? git(["rev-parse", "main"]) : "";
    const entries = Object.keys(spec.specs ?? {}).map((area) =>
      from ? `${area} ${basename(repo)}@${from} docs/specs/${area}.md` : `${basename(repo)} docs/specs/${area}.md`,
    );
    const line = `${spec.spec ?? "approved 2026-11-03"}${entries.length ? `: ${entries.join(", ")}` : ""}`;
    put(
      "status.md",
      `ticket: none\nspec: ${line}\n\n## MRs\n\n${spec.prs.map((pr) => `- ${pr.id}: ${pr.state}\n`).join("")}`,
    );
    const { id: first, branch } = spec.prs[0] ?? {};
    if (spec.old) for (const [area, text] of Object.entries(spec.specs ?? {})) put(`specs/${area}.md`, text);
    else if (spec.specs && branch) {
      const isHere = git(["branch", "--show-current"]) === branch;
      if (!isHere) git(["worktree", "add", "-q", "-b", branch, tree(spec.name, first), "main"]);
      const top = isHere ? repo : tree(spec.name, first);
      for (const [area, text] of Object.entries(spec.specs)) write(`docs/specs/${area}.md`, text, top);
      git(["add", "docs/specs"], top);
      git(["commit", "-qm", "docs: Specify it"], top);
    }
    for (const pr of spec.prs) {
      const criteria = pr.tasks.flatMap((task) => task.criteria);
      const list = (of: [string, boolean][]) => of.map(([text, done]) => `- [${done ? "x" : " "}] ${text}\n`).join("");
      put(
        `tickets/${pr.id}.md`,
        `# ${pr.title}\n\n## Description\n\nOne.\n\n## Acceptance criteria\n\n${list(criteria)}`,
      );
      const head = [
        `# ${pr.id.slice(0, 2)}: ${pr.title}`,
        "",
        `repo: shop ${pr.repo ?? repo}`,
        `branch: ${pr.branch}`,
        `base: ${pr.base ?? "main"}`,
        ...(pr.needs ? [`needs: ${pr.needs}`] : []),
        ...(pr.cli ? [`cli: ${pr.cli}`] : []),
        "with: none",
        ...(pr.checks ?? []).map((check) => `check: ${check}`),
      ];
      const tasks = pr.tasks.map(
        (t, i) => `## ${i + 1}. ${t.title}\n\n${t.how ?? "As it says."}\n\n${list(t.criteria)}`,
      );
      put(`tasks/${pr.id}.md`, `${head.join("\n")}\n\n${tasks.join("\n")}`);
    }
    return folder;
  };

  /**
   * wbc in this process, which saves starting a shell and Node each time; `sh` runs the real one. `as`: the path it's
   * called by.
   */
  const wbc = (args: string[], cwd = repo, as = bin) => {
    for (const name of Object.keys(process.env)) if (!(name in env)) delete process.env[name];
    Object.assign(process.env, env);
    return callWbc({ wbc: as, cwd: realpathSync(cwd) }, args);
  };
  /** Goes on in another AI tool, or in a plain shell. */
  const goInto = (tool?: Running) => {
    for (const set of Object.values(SET)) for (const name of Object.keys(set)) delete (env as NodeJS.ProcessEnv)[name];
    if (tool) Object.assign(env, SET[tool]);
  };
  const read = (path: string) => readFileSync(path, "utf8");
  return { goInto, tree, top, home, vault, repo, bin, env, sh, git, write, commit, plan, wbc, read };
}

/** What went wrong, of what a command said there: all but the line on reports that some add when they're done. */
export const errors = (stderr: string): string => stderr.replaceAll(`${REPORT}\n`, "");

/** A folder by a path that reads the same but isn't in a temp folder, whose sessions are left out. */
export const seen = (folder: string): string => {
  const real = realpathSync(folder);
  return real.startsWith("/private/") ? `/private/.${real.slice(8)}` : `/.${real}`;
};
/** A session of Claude Code's in a folder, so its repo counts as one the user is active in. */
export function ranIn(w: Pick<World, "home">, ...folders: string[]): void {
  const sessions = join(w.home, ".claude/projects/shop");
  mkdirSync(sessions, { recursive: true });
  const lines = folders.map((folder) => `${JSON.stringify({ type: "user", cwd: seen(folder) })}\n`);
  writeFileSync(join(sessions, "s1.jsonl"), lines.join(""));
}

/** An AI tool's entry in the vault, as `/wbc:setup` run in that tool leaves one. */
export function setUpIn(w: Pick<World, "vault" | "write">, ...tools: Running[]): void {
  for (const tool of tools)
    w.write(`topics/The ${tool} tool.md`, `---\ntype: topic\ncli: ${tool}\n---\n\nAn AI tool.\n`, w.vault);
}

/** Every path under a folder with its size, change time and text, so two of these tell whether anything was touched. */
export function snapshot(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .sort()
    .map((path) => {
      const full = join(folder, path);
      const stat = lstatSync(full);
      return `${path} ${stat.mtimeMs} ${stat.size} ${stat.isFile() ? readFileSync(full, "base64") : ""}`;
    });
}

/** The command a step ends with: its last line. */
export const lastLine = (text: string) => text.trimEnd().split("\n").at(-1) ?? "";
