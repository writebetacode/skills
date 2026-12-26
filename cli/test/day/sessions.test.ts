import assert from "node:assert/strict";
import { mkdirSync, realpathSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { localDay } from "../../src/vault/check.ts";
import { seen, world } from "../world.ts";

type Json = Record<string, unknown>;
/** A moment of a local day, as a session writes it. */
const at = (day: string, time = "09:05:00") => new Date(`${day}T${time}`).toISOString();

function working() {
  const w = world();
  mkdirSync(join(w.home, ".claude/projects"), { recursive: true });
  const put = (path: string, lines: (Json | string)[]) => {
    const file = join(w.home, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, lines.map((line) => `${typeof line === "string" ? line : JSON.stringify(line)}\n`).join(""));
    return file;
  };
  const claude = (name: string, lines: (Json | string)[]) => put(`.claude/projects/shop/${name}.jsonl`, lines);
  const agy = (name: string, lines: (Json | string)[]) =>
    put(`.gemini/antigravity-cli/brain/${name}/.system_generated/logs/transcript.jsonl`, lines);
  const said = (...args: string[]) => {
    const { status, stdout, stderr } = w.wbc(["day", ...args]);
    return status ? `${status}: ${stderr.trimEnd()}` : stdout.trimEnd();
  };
  const cwd = seen(w.repo);
  const typed = (day: string, content: unknown, more: Json = {}) => ({
    ...{ type: "user", cwd, gitBranch: "main", timestamp: at(day), message: { role: "user", content } },
    ...more,
  });
  const replied = (day: string, content: unknown[], more: Json = {}) => ({
    ...{ type: "assistant", cwd, gitBranch: "feat/cart", timestamp: at(day, "09:20:00"), message: { content } },
    ...more,
  });
  const commit = (day: string, message: string, file = "shop.py") => {
    writeFileSync(join(w.repo, file), message);
    w.git(["add", "."]);
    const date = `${day}T12:00:00`;
    const { status, stderr } = w.sh(`GIT_AUTHOR_DATE=${date} GIT_COMMITTER_DATE=${date} git commit -qm '${message}'`);
    assert.equal(status, 0, stderr);
  };
  return { ...w, claude, agy, said, cwd, typed, replied, commit, main: realpathSync(w.repo) };
}
const text = (words: string) => ({ type: "text", text: words });
const used = (skill: string) => ({ type: "tool_use", name: "Skill", input: { skill } });
const DAY = "2026-11-03";

test("a day's sessions show what was asked and what came of it, then the commits you wrote that day", () => {
  const w = working();
  w.commit(DAY, "feat: Save a cart");
  w.claude("s1", [
    w.typed("2026-11-02", "yesterday's own"),
    w.typed(DAY, "save carts\n  for later"),
    w.typed(DAY, [text("and"), text("round them")]),
    w.typed(DAY, "<command-name>/wbc:build</command-name><command-args>cart</command-args>"),
    { type: "attachment", timestamp: at(DAY), attachment: { type: "queued_command", prompt: "also a test" } },
    w.replied(DAY, [used("wbc:build"), used("wbc:commit"), used("wbc:build"), text("On it.")]),
    { type: "pr-link", timestamp: at(DAY), prUrl: "https://github.com/acme/shop/pull/7" },
    w.replied(DAY, [text("Carts are saved.")]),
    { type: "ai-title", aiTitle: "Save carts" },
    "half a li",
  ]);
  assert.equal(
    w.said("sessions", DAY),
    `## 09:05 ${w.cwd} (feat/cart) · Save carts
PRs: https://github.com/acme/shop/pull/7
Skills: wbc:build, wbc:commit
> save carts for later
> and round them
> /wbc:build cart
> also a test
Last reply: Carts are saved.

# Commits on ${DAY}
## ${w.main}
${w.git(["log", "-1", "--format=%h"])} feat: Save a cart`,
  );
});

test("what no one typed isn't a prompt, and a session with none that day doesn't show", () => {
  const w = working();
  const machine = [
    w.typed(DAY, "a note", { isMeta: true }),
    w.typed(DAY, "a summary", { isCompactSummary: true }),
    w.typed(DAY, "a helper's", { isSidechain: true }),
    w.typed(DAY, [{ type: "tool_result", content: "x" }, text("result")]),
    w.typed(DAY, "<system-reminder>x</system-reminder>"),
    w.typed(DAY, "<task-notification>x</task-notification>"),
    {
      ...{ type: "attachment", timestamp: at(DAY) },
      attachment: { type: "queued_command", prompt: "from a task", origin: { kind: "task" } },
    },
  ];
  w.claude("none", machine);
  w.claude("temp", [w.typed(DAY, "in a temp folder", { cwd: "/tmp/x" })]);
  w.claude("other", [w.typed("2026-11-02", "another day's")]);
  assert.equal(w.said("sessions", DAY), `No sessions on ${DAY}.\n\n# Commits on ${DAY}`);
  w.claude("one", [...machine, w.typed(DAY, `${"long ".repeat(80)}`)]);
  const shown = w.said("sessions", DAY);
  assert.deepEqual(shown.match(/^> .*$/gm), [`> ${"long ".repeat(60)}…`]);
});

test("all that was typed after a command shows, and a long session says how much of it doesn't", () => {
  const w = working();
  const run = "<command-name>/wbc:research</command-name>\n<command-args>why does Array<string> fail?</command-args>";
  const more = Array.from({ length: 41 }, (_, i) => w.typed(DAY, `ask ${i + 1}`));
  w.claude("long", [w.typed(DAY, run), ...more, w.replied(DAY, [text("Found it.")])]);
  const shown = w.said("sessions", DAY);
  assert.match(shown, /^> \/wbc:research why does Array<string> fail\?$/m);
  assert.match(shown, /^> ask 39\n\(2 more prompts\)\nLast reply: Found it\.$/m);
  w.claude("long", [w.typed(DAY, run), ...more.slice(0, 39)]);
  assert.doesNotMatch(w.said("sessions", DAY), /more prompt/);
});

test("a session that went on in a temp folder shows under the last folder that wasn't one", () => {
  const w = working();
  w.claude("moved", [
    w.typed(DAY, "fix the totals"),
    w.typed(DAY, "try it there", { cwd: "/private/tmp/try", gitBranch: "HEAD" }),
  ]);
  assert.match(
    w.said("sessions", DAY),
    new RegExp(`^## 09:05 ${w.cwd} \\(main\\)\n> fix the totals\n> try it there\n`),
  );
});

test("daily's own runs aren't work, unless the session did something else too", () => {
  const w = working();
  const run = "<command-name>/wbc:daily</command-name><command-args>eod</command-args>";
  w.claude("own", [w.typed(DAY, run), w.replied(DAY, [used("wbc:vault"), used("wbc:voice")])]);
  w.claude("both", [w.typed(DAY, run), w.replied(DAY, [used("wbc:build")])]);
  const shown = w.said("sessions", DAY);
  assert.equal(shown.match(/^## \d\d:\d\d/gm)?.length, 1);
  assert.match(shown, /Skills: wbc:build$/m);
});

test("sessions come in order through the day, Claude Code's and Antigravity's alike", () => {
  const w = working();
  w.claude("late", [w.typed(DAY, "second", { timestamp: at(DAY, "14:00:00") })]);
  const asked = (content: string, time = "10:00:00", more: Json = {}) => ({
    ...{ type: "USER_INPUT", source: "USER_EXPLICIT", created_at: at(DAY, time), content },
    ...more,
  });
  const planned = (args: Json, more: Json = {}) => ({
    ...{ type: "PLANNER_RESPONSE", created_at: at(DAY, "10:01:00"), model: "gemini-3-pro", content: "Done there." },
    ...{ tool_calls: [{ name: "read_file", args }], ...more },
  });
  w.agy("a", [
    asked("<USER_REQUEST>\nround totals\n</USER_REQUEST>\nmore context"),
    asked("not typed", "10:00:00", { source: "SYSTEM" }),
    planned({ Path: JSON.stringify(`${w.cwd}/shop.py`) }),
    planned({ Path: join(w.home, ".claude/plugins/x/skills/commit/SKILL.md") }),
  ]);
  w.agy("vault only", [asked("look it up", "11:00:00"), planned({ Path: join(realpathSync(w.vault), "note.md") })]);
  w.agy("daily's", [
    asked("standup", "12:00:00"),
    planned({ Path: join(w.home, ".gemini/config/plugins/x/skills/daily/SKILL.md") }),
  ]);
  w.agy("temp", [asked("a trial", "13:00:00"), planned({ Path: "/tmp/x/a.py" })]);
  const shown = w.said("sessions", DAY);
  assert.deepEqual(shown.match(/^(?:## \d.*|Skills.*|> .*)$/gm), [
    `## 10:00 ${w.main} (gemini-3-pro)`,
    "Skills: commit",
    "> round totals",
    `## 11:00 ${realpathSync(w.vault)} (gemini-3-pro)`,
    "> look it up",
    `## 14:00 ${w.cwd} (main)`,
    "> second",
  ]);
});

test("a commit counts on the day it was written, once however often it was rebased, and only yours", () => {
  const w = working();
  w.commit("2026-11-02", "feat: The day before");
  w.commit(DAY, "feat: Written then");
  // Rebased since: the same words, committed later.
  w.git(["switch", "-qc", "old", "HEAD~1"]);
  w.sh(
    `echo x > x && git add . && GIT_AUTHOR_DATE=${DAY}T13:00:00 git commit -qm 'feat: Written then' &&
     echo y > y && git add . && GIT_AUTHOR_DATE=${DAY}T14:00:00 git -c user.email=dana@example.com commit -qm "feat: Dana's"`,
  );
  const commits = w.said("sessions", DAY).split(`# Commits on ${DAY}\n`)[1] ?? "";
  assert.match(commits, new RegExp(`^## ${w.main}\\n[0-9a-f]+ feat: Written then$`));
  assert.equal(w.said("sessions", "2026-13-40").split(":")[0], "2");
});

test("neither a stash nor a commit by an address yours is only part of counts as yours", () => {
  const w = working();
  w.git(["config", "user.email", "dan.b@acme.com"]);
  w.commit(DAY, "feat: Mine");
  const then = `GIT_AUTHOR_DATE=${DAY}T12:00:00 GIT_COMMITTER_DATE=${DAY}T12:00:00`;
  const by = (email: string) => `${then} git -c user.email=${email} commit -q --allow-empty -m "feat: By ${email}"`;
  const { status, stderr } = w.sh(
    `${by("jordan.b@acme.com")} && ${by("dan-b@acme.com")} && echo z >> shop.py && ${then} git stash -q`,
  );
  assert.equal(status, 0, stderr);
  const commits = w.said("sessions", DAY).split(`# Commits on ${DAY}\n`)[1] ?? "";
  assert.match(commits, new RegExp(`^## ${w.main}\\n[0-9a-f]+ feat: Mine$`));
});

test("with neither tool's sessions folder it says so", () => {
  const w = world();
  const { status, stderr } = w.wbc(["day", "sessions", DAY]);
  assert.equal(status, 1);
  assert.match(stderr, /no sessions folder: /);
});

test("the last day worked: its note when it has an EOD, else the day alone, a week back at most", () => {
  const w = working();
  const vault = realpathSync(w.vault);
  const note = (day: string, eod: string, folder = "daily") =>
    w.write(`${folder}/${day}.md`, `---\ntype: day\n---\n\n## Standup\n\nx\n\n## EOD\n\n${eod}\n## My notes\n`, vault);
  assert.equal(w.said("last", "2026-11-10"), "none: no day worked in the week before 2026-11-10");
  // Before a month's first day, a session but no EOD.
  w.claude("s", [w.typed("2026-10-31", "work")]);
  note("2026-10-31", "");
  assert.equal(w.said("last", "2026-11-02"), "2026-10-31 sessions");
  // A commit alone counts, and the latest day wins.
  w.commit("2026-11-01", "fix: On my own");
  assert.equal(w.said("last", "2026-11-02"), "2026-11-01 sessions");
  // Over a year's end, in a year filed away.
  note("2025-12-30", "### Done\n\n- Shipped\n", "daily/past-years/2025/12");
  assert.equal(w.said("last", "2026-01-02"), `2025-12-30 eod ${vault}/daily/past-years/2025/12/2025-12-30.md`);
  assert.equal(w.said("last", "2026-01-07"), "none: no day worked in the week before 2026-01-07");
});

test("a session file untouched since before the day isn't opened", () => {
  const w = working();
  const file = w.claude("old", [w.typed(DAY, "work")]);
  const before = new Date("2026-11-01T00:00:00");
  utimesSync(file, before, before);
  assert.match(w.said("sessions", DAY), /^No sessions on/);
  // Today, when no day is given.
  assert.match(w.said("sessions"), new RegExp(`^No sessions on ${localDay()}\\.\n\n# Commits on ${localDay()}`));
});

test("a session that went on past midnight in a temp folder is shown", () => {
  const w = working();
  const temp = { cwd: "/private/tmp/x" };
  w.claude("overnight", [w.typed("2026-11-02", "start"), w.typed("2026-11-03", "go on", temp)]);
  assert.match(w.said("sessions", "2026-11-03"), /> go on/);
});

test("your commits are yours in a repo that lists you under another address", () => {
  const w = working();
  w.claude("one", [w.typed(DAY, "save carts")]);
  writeFileSync(join(w.repo, ".mailmap"), "Eval User <eval@work.example> <eval@example.com>\n");
  w.commit(DAY, "feat: Save a cart");
  assert.match(w.said("sessions", DAY), /^\w+ feat: Save a cart$/m);
});

test("so are those under another address that it lists as yours, and nobody else's", () => {
  const w = working();
  w.claude("one", [w.typed(DAY, "save carts")]);
  writeFileSync(join(w.repo, ".mailmap"), "Eval User <eval@example.com> <12+eval@users.noreply.example>\n");
  for (const [email, message] of [
    ["12+eval@users.noreply.example", "feat: Save a cart"],
    ["12+evil@users.noreply.example", "feat: Save another"],
  ] as const) {
    w.git(["config", "user.email", email]);
    w.commit(DAY, message);
  }
  w.git(["config", "--unset", "user.email"]);
  const said = w.said("sessions", DAY);
  assert.match(said, /^\w+ feat: Save a cart$/m);
  assert.doesNotMatch(said, /another/);
});
