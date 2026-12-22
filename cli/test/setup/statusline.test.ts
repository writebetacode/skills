import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { stripVTControlCharacters } from "node:util";

const file = join(import.meta.dirname, "../../src/setup/statusline.mts");

/** A home folder, and the line drawn there for what Claude Code hands over, colors and all or as it's read. */
function drawn() {
  const home = mkdtempSync(join(tmpdir(), "wbc-status-"));
  after(() => rmSync(home, { recursive: true, force: true }));
  const cache = join(home, ".cache/claude-statusline");
  const colored = (input: unknown, env: Record<string, string> = {}) => {
    const { status, stdout, stderr } = spawnSync("node", [file], {
      input: typeof input === "string" ? input : JSON.stringify(input),
      env: { PATH: process.env.PATH, HOME: home, TZ: "UTC", ...env },
      encoding: "utf8",
    });
    assert.deepEqual([status, stderr], [0, ""]);
    return stdout;
  };
  const line = (input: unknown, env?: Record<string, string>) =>
    stripVTControlCharacters(colored(input, env)).trimEnd();
  return { home, cache, colored, line };
}
const seconds = () => Math.floor(Date.now() / 1000);
const model = { display_name: "Opus 5" };

test("it shows the folder, the worktree, the model and effort, the context, the limit and today's spend", () => {
  const { home, line } = drawn();
  const input = {
    model,
    workspace: { current_dir: `${home}/code/shop`, git_worktree: "gift-cards" },
    effort: { level: "high" },
    context_window: {
      used_percentage: 23.4,
      current_usage: { input_tokens: 1000, cache_read_input_tokens: 40000, cache_creation_input_tokens: 5200 },
    },
    rate_limits: { five_hour: { used_percentage: 61, resets_at: seconds() + 5 * 3600 } },
    session_id: "s1",
    cost: { total_cost_usd: 1.234 },
  };
  assert.equal(line(input, { COLUMNS: "200" }), "shop · ⎇ gift-cards · Opus5·hi · ctx 23% 46k · 5h 61% ↻5h · $1.23");
});

test("what isn't there is left out, and input it can't read draws nothing", () => {
  const { home, line, colored } = drawn();
  assert.equal(line({ cwd: home, model }), "~ · Opus5");
  assert.equal(line({}), "?");
  assert.equal(line({ model, context_window: { used_percentage: null, current_usage: null } }), "Opus5");
  assert.equal(line({ model, context_window: { used_percentage: 0, current_usage: {} } }), "Opus5 · ctx 0%");
  for (const broken of ["", "{", "null"]) assert.equal(colored(broken), "");
});

test("a share is green below 50, yellow below 80 and red above, by the number shown", () => {
  const { colored } = drawn();
  const heat = (used: number) => colored({ context_window: { used_percentage: used } }).match(/\[(\d+)mctx/)?.[1];
  assert.deepEqual([0, 49.4, 49.6, 79.4, 79.6, 100].map(heat), ["32", "32", "33", "33", "31", "31"]);
});

test("the time to a reset is rounded up, in the largest unit that fits", () => {
  const { line } = drawn();
  const left = (after: number | string) => {
    const at = typeof after === "number" ? seconds() + after : after;
    return line({ model, rate_limits: { five_hour: { used_percentage: 5, resets_at: at } } }).slice(13);
  };
  assert.equal(line({ model, rate_limits: { five_hour: { used_percentage: 5 } } }), "Opus5 · 5h 5%");
  // Each a few seconds from the edge it tells apart, for a slow run.
  assert.deepEqual(
    [-60, 40, 11 * 60 + 30, 59 * 60 + 30, 3 * 3600 + 30 * 60 - 10, 86400 - 10, 6.5 * 86400 - 10].map(left),
    ["", " ↻<1m", " ↻12m", " ↻1h", " ↻3.5h", " ↻1d", " ↻6.5d"],
  );
  assert.equal(left("soon"), "");
});

test("a line too wide gives up the worktree's name first, then the folder's, and never less than names it", () => {
  const { line } = drawn();
  const at = (COLUMNS: string, folder = "storefront", branch = "feat/gift-cards-at-checkout") =>
    line({ model, cwd: `/x/${folder}`, workspace: { git_worktree: branch } }, { COLUMNS });
  assert.equal(at("80"), "storefront · ⎇ feat/gift-cards-at-checkout · Opus5");
  assert.equal(at("40"), "storefront · ⎇ feat/gift-cards-… · Opus5");
  assert.equal(at("40").length, 40);
  assert.equal(at("25"), "storefront · Opus5");
  assert.equal(at("20", "storefront-and-more"), "storefront-… · Opus5");
  const wide = at("40", "店", "商品の割引をまとめて計算できるようにする機能のための作業");
  assert.match(wide, /^店 · ⎇ 商品の割引をまとめて計算.*… · Opus5$/);
  assert.equal([...wide].length, 40);
  // A width no terminal has reads as none given.
  for (const odd of ["0", "", "wide", "19"]) assert.equal(at(odd), at("80"), odd);
});

test("today's spend is every session's own growth, once each, and a cost that dropped starts again", () => {
  const { line, cache } = drawn();
  const spend = (session_id: string, total_cost_usd: number) => line({ model, session_id, cost: { total_cost_usd } });
  assert.equal(spend("a", 1), "Opus5 · $1.00");
  assert.equal(spend("a", 1.5), "Opus5 · $1.50");
  assert.equal(spend("b", 0.25), "Opus5 · $1.75");
  assert.equal(spend("a", 0.1), "Opus5 · $1.85");
  assert.equal(spend("../../a", 9), "Opus5");
  // What the shell one kept: a session that ran past midnight counts only what it grew by since.
  writeFileSync(join(cache, "last/old"), "4\n");
  assert.equal(spend("old", 4.5), "Opus5 · $2.35");
  const [today = ""] = readdirSync(join(cache, "day"));
  assert.deepEqual(readdirSync(join(cache, "day", today)).sort(), ["a", "b", "old"]);
  assert.equal(readFileSync(join(cache, "last/a"), "utf8"), "0.1\n");
});

test("what's kept of a day goes after a month", () => {
  const { line, cache } = drawn();
  for (const day of ["2020-01-01", "2020-01-02"]) {
    mkdirSync(join(cache, "day", day), { recursive: true });
    writeFileSync(join(cache, "day", day, "x"), "1\n");
  }
  mkdirSync(join(cache, "last"));
  for (const [name, days] of [
    ["gone", 40],
    ["kept", 20],
  ] as const) {
    writeFileSync(join(cache, "last", name), "1\n");
    utimesSync(join(cache, "last", name), new Date(), new Date(Date.now() - days * 86_400_000));
  }
  line({ model, session_id: "a", cost: { total_cost_usd: 1 } });
  assert.equal(readdirSync(join(cache, "day")).length, 1);
  assert.deepEqual(readdirSync(join(cache, "last")).sort(), ["a", "kept"]);
});

test("a folder it can't keep the spend in leaves only that out", () => {
  const { home, line } = drawn();
  writeFileSync(join(home, ".cache"), "a file");
  assert.equal(line({ model, session_id: "a", cost: { total_cost_usd: 1 } }), "Opus5");
});
