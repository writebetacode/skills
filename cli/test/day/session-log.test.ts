import assert from "node:assert/strict";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { type Running, ranIn, seen, setUpIn, world } from "../world.ts";

const DAY = "2026-11-03";
const at = new Date(`${DAY}T09:05:00`).toISOString();

/** A home with a session of each tool named that day, Claude Code's in the shop and Antigravity's in the farm. */
function worked(...tools: Running[]) {
  const w = world();
  w.write(".claude/CLAUDE.md", "## Vault\n- Knowledge: ~/my vault\n\n## Daily\n", w.home);
  const farm = join(w.top, "farm");
  mkdirSync(farm);
  w.git(["init", "-q"], farm);
  const put = (path: string, lines: object[]) => {
    mkdirSync(dirname(join(w.home, path)), { recursive: true });
    writeFileSync(join(w.home, path), lines.map((line) => `${JSON.stringify(line)}\n`).join(""));
  };
  if (tools.includes("claude"))
    put(".claude/projects/shop/s1.jsonl", [
      { type: "user", cwd: seen(w.repo), timestamp: at, message: { content: "in Claude Code" } },
    ]);
  if (tools.includes("agy"))
    put(".gemini/antigravity-cli/brain/one/.system_generated/logs/transcript.jsonl", [
      { type: "USER_INPUT", created_at: at, content: "in Antigravity" },
      { type: "PLANNER_RESPONSE", created_at: at, tool_calls: [{ name: "run_command", args: { Cwd: seen(farm) } }] },
    ]);
  const said = (...args: string[]) => {
    const { status, stdout, stderr } = w.wbc(["day", ...args]);
    return status ? `${status}: ${stderr.trimEnd()}` : stdout.trimEnd();
  };
  const asked = () => said("sessions", DAY).match(/(?<=^> ).*$/gm);
  return { ...w, said, asked, shop: realpathSync(w.repo), farm: realpathSync(farm) };
}
const NOTE =
  "Antigravity CLI has sessions here that aren't counted, since it isn't set up: run /wbc:setup in it to add it";

test("a day's sessions and the repos worked in come from every AI tool set up, and from no other", () => {
  const w = worked("claude", "agy");
  setUpIn(w, "claude");
  assert.deepEqual(w.asked(), ["in Claude Code"]);
  assert.equal(w.said("repos", "9999"), w.shop);
  setUpIn(w, "agy");
  assert.deepEqual(w.asked()?.sort(), ["in Antigravity", "in Claude Code"]);
  assert.equal(w.said("repos", "9999"), [w.farm, w.shop].sort().join("\n"));
});

test("before any is set up, each with sessions here counts, and none is named", () => {
  const w = worked("claude", "agy");
  assert.deepEqual(w.asked()?.sort(), ["in Antigravity", "in Claude Code"]);
  for (const args of [["sessions", DAY], ["inbox"]]) assert.doesNotMatch(w.said(...args), /setup/, args.join(" "));
});

test("one with sessions here that isn't set up is named last, with how to add it, once another is", () => {
  const w = worked("claude", "agy");
  setUpIn(w, "claude");
  for (const args of [["sessions", DAY], ["inbox"]])
    assert.equal(
      w
        .said(...args)
        .split("\n\n")
        .at(-1),
      NOTE,
    );
  setUpIn(w, "agy");
  for (const args of [["sessions", DAY], ["inbox"]]) assert.doesNotMatch(w.said(...args), /setup/, args.join(" "));
  const alone = worked("claude");
  setUpIn(alone, "claude");
  assert.doesNotMatch(alone.said("sessions", DAY), /setup/);
});

test("one set up counts even when its command is gone, or not on this shell's PATH", () => {
  const w = worked("agy");
  setUpIn(w, "agy");
  w.env.PATH = `${join(w.top, "tools")}:/usr/bin:/bin`;
  assert.deepEqual(w.asked(), ["in Antigravity"]);
});

test("with no sessions in any set up, it says where it looked, and who else has some", () => {
  const w = worked("agy");
  setUpIn(w, "claude");
  assert.equal(w.said("sessions", DAY), `1: no sessions folder: ${w.home}/.claude/projects\n${NOTE}`);
  ranIn(w, w.repo);
  assert.match(w.said("sessions", DAY), /^No sessions on /);
});
