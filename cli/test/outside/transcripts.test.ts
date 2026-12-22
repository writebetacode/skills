import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { localDay } from "../../src/vault/check.ts";
import { vaultWorld } from "../vault/vault.ts";
import { seen } from "../world.ts";

const script = join(import.meta.dirname, "../../../.claude/skills/tune-skills/transcripts.mts");
const text = (words: string) => ({ type: "text", text: words });
const call = (name: string, input: object) => ({ type: "tool_use", name, input });
const at = "2026-11-03T09:05:00Z";

function told() {
  const w = vaultWorld();
  const put = (path: string, lines: unknown[]) => {
    const file = join(w.home, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, lines.map((line) => `${JSON.stringify(line)}\n`).join(""));
    return file;
  };
  const claude = (name: string, lines: unknown[]) => put(`.claude/projects/shop/${name}.jsonl`, lines);
  const agy = (name: string, lines: unknown[]) =>
    put(`.gemini/antigravity-cli/brain/${name}/.system_generated/logs/transcript.jsonl`, lines);
  const run = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(script, args, { cwd: w.repo, env: w.env, encoding: "utf8" });
    return status ? `${status}: ${stderr.trimEnd()}` : stdout.trimEnd() + (stderr && `\nstderr: ${stderr.trimEnd()}`);
  };
  const cwd = seen(w.repo);
  const typed = (content: unknown, more: object = {}) => ({
    ...{ type: "user", cwd, gitBranch: "main", timestamp: at, message: { content } },
    ...more,
  });
  return { ...w, claude, agy, run, cwd, typed, main: realpathSync(w.repo) };
}
const time = (moment: string) => {
  const on = new Date(moment);
  return `${localDay(0, on)} ${[on.getHours(), on.getMinutes()].map((part) => `${part}`.padStart(2, "0")).join(":")}`;
};

test("a session is its prompts, its replies and what each turn ran, long ones cut", () => {
  const w = told();
  const file = w.claude("s1", [
    w.typed("save carts\n  for later"),
    w.typed("<command-name>/wbc:build</command-name><command-args>cart</command-args>"),
    { type: "attachment", timestamp: at, attachment: { type: "queued_command", prompt: "also a test" } },
    {
      type: "assistant",
      cwd: w.cwd,
      gitBranch: "feat/cart",
      message: {
        content: [
          text("On it."),
          call("Skill", { skill: "wbc:build" }),
          call("Agent", { subagent_type: "Explore", description: "Find it" }),
          call("Bash", { command: `git status ${"x".repeat(200)}` }),
          call("Read", { file_path: "shop.py" }),
        ],
      },
    },
    { type: "assistant", message: { content: [text("y".repeat(1300))] } },
    w.typed([{ type: "tool_result", content: "ok" }]),
    w.typed("<system-reminder>x</system-reminder>"),
    w.typed("a summary", { isCompactSummary: true }),
    w.typed("a helper's", { isSidechain: true }),
    w.typed("z".repeat(700)),
  ]);
  assert.equal(
    w.run("3"),
    `# Sessions of the past 3 days (as asked)
## ${time(at)} ${w.cwd} (main) ${file}
USER: save carts for later
USER: /wbc:build cart
USER: also a test
CLAUDE: On it.
  TOOLS: Skill(wbc:build) | Agent(Explore: Find it) | Bash(git status ${"x".repeat(149)}…) | Read
CLAUDE: ${"y".repeat(1200)}…
USER: ${"z".repeat(600)}…`,
  );
});

test("Antigravity's are told alike, by the repo they worked in", () => {
  const w = told();
  const arg = (value: string) => JSON.stringify(value);
  const file = w.agy("one", [
    {
      type: "USER_INPUT",
      created_at: "2026-11-02T10:00:00Z",
      content: "<USER_REQUEST>\nround the total\n</USER_REQUEST>",
    },
    { type: "USER_INPUT", source: "SYSTEM", content: "a hook's" },
    {
      type: "PLANNER_RESPONSE",
      model: "gemini-4",
      content: "Rounded.",
      tool_calls: [
        { name: "run_command", args: { CommandLine: arg("git status"), Cwd: arg(w.cwd) } },
        { name: "read_file", args: { Path: arg(`${w.cwd}/shop.py`) } },
        { name: "invoke_subagent", args: { Role: arg("checker") } },
        { name: "browse", args: {} },
      ],
    },
  ]);
  w.claude("later", [w.typed("later")]);
  const said = w.run("3");
  assert.ok(
    said.startsWith(
      `# Sessions of the past 3 days (as asked)
## ${time("2026-11-02T10:00:00Z")} ${w.main} (gemini-4) ${file}
USER: round the total
MODEL: Rounded.
  TOOLS: run_command(git status) | read_file(${w.cwd}/shop.py) | invoke_subagent(default: checker) | browse

## `,
    ),
    said,
  );
  assert.match(said, /USER: later$/);
});

test("it reads the AI tools that are set up, naming one left out, and each with sessions before any is", () => {
  const w = told();
  w.claude("one", [w.typed("in Claude Code")]);
  w.agy("two", [{ type: "USER_INPUT", created_at: at, content: "in Antigravity" }]);
  const asked = () =>
    w
      .run("3")
      .match(/(?<=^USER: ).*$/gm)
      ?.sort();
  assert.deepEqual(asked(), ["in Antigravity", "in Claude Code"]);
  w.note("topics/Antigravity CLI.md", "topic", "cli: agy\n");
  assert.deepEqual(asked(), ["in Antigravity"]);
  const leftOut =
    "Claude Code has sessions here that aren't counted, since it isn't set up: run /wbc:setup in it to add it";
  assert.equal(w.run("3").split("\nstderr: ")[1], leftOut);
  rmSync(join(w.home, ".gemini/antigravity-cli/brain"), { recursive: true });
  assert.equal(w.run("3"), `1: no sessions folder: ${w.home}/.gemini/antigravity-cli/brain\n${leftOut}`);
});

test("one no one typed in, in a temp folder, or older than asked is left out", () => {
  const w = told();
  w.claude("silent", [{ type: "assistant", cwd: w.cwd, message: { content: [text("hello")] } }]);
  w.claude("temp", [w.typed("in a copy", { cwd: "/private/tmp/copy" })]);
  const old = w.claude("old", [w.typed("long ago")]);
  utimesSync(old, new Date(), new Date(Date.now() - 5 * 86_400_000));
  assert.equal(w.run("3"), "# Sessions of the past 3 days (as asked)");
  assert.match(w.run("6"), /USER: long ago/);
});

test("with no days given it goes back 14, or to the last tune when that's longer", () => {
  const w = told();
  w.claude("s1", [w.typed("hi")]);
  const first = () => w.run().split("\n")[0];
  assert.equal(first(), "# Sessions of the past 14 days (the default)");
  const tuned = (back: number) => {
    const day = localDay(-back);
    mkdirSync(join(w.root, `plans/completed/${day}-tune-opus`), { recursive: true });
    return day;
  };
  const far = tuned(30);
  mkdirSync(join(w.root, "plans/completed/2020-01-01-fine-tune-x"));
  assert.equal(first(), `# Sessions of the past 31 days (since the last tune, ${far})`);
  const near = tuned(3);
  assert.equal(first(), `# Sessions of the past 14 days (the last tune, ${near}, is closer)`);
});

test("no sessions folder at all is said, and wrong use too", () => {
  const w = told();
  assert.match(w.run("3"), /^1: no sessions folder: /);
  assert.match(w.run("soon"), /^2: usage: transcripts\.mts \[<days>\]/);
});
