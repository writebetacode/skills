// Claude Code's status line: the folder and worktree, the model and its effort, how full the context is, the 5-hour
// limit and when it resets, and today's estimated spend. Reads what Claude Code hands over, JSON on stdin
// (https://code.claude.com/docs/en/statusline), and prints one line. `wbc setup status-line --write` copies this file
// into the user's Claude Code folder, where it's theirs to change, so it uses nothing but Node. What it can't read or
// keep it leaves out: a status line is decoration, and a blank one beats an error across the prompt.
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

type Input = {
  model?: { display_name?: string };
  cwd?: string;
  workspace?: { current_dir?: string; git_worktree?: string };
  effort?: { level?: string };
  context_window?: { used_percentage?: number | null; current_usage?: Record<string, number> | null };
  rate_limits?: { five_hour?: { used_percentage?: number; resets_at?: number } };
  session_id?: string;
  cost?: { total_cost_usd?: number };
};

const RESET = "\x1b[0m";
const DIM = "\x1b[2m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const CYAN = "\x1b[36m";
/** A color, or none, and the words in it. */
type Piece = [color: string | undefined, words: string];

const draw = (parts: Piece[][]) =>
  parts
    .map((part) => part.map(([color, words]) => (color ? color + words + RESET : words)).join(""))
    .join(`${DIM} · ${RESET}`);

/** How wide the parts are on screen, by character. One that takes two columns, as in Chinese, counts as one. */
const wide = (parts: Piece[][]) => [...parts.map((part) => part.map(([, words]) => words).join("")).join(" · ")].length;

/** Green under 50, yellow under 80, red from there, by the number shown, so the two never disagree. */
const share = (label: string, used: number): Piece => {
  const shown = Math.round(used);
  return [shown >= 80 ? RED : shown >= 50 ? YELLOW : GREEN, `${label} ${shown}%`];
};

/** The time until then, in the largest unit that fits, always rounded up: less than there is would be the costly slip. */
function until(at: number): string {
  const left = Math.ceil(at - Date.now() / 1000);
  if (!(left > 0)) return "";
  if (left < 60) return "<1m";
  // The unit is picked by the minutes shown, or 23:59:59 would read as "24h".
  const minutes = Math.ceil(left / 60);
  const [size, unit] = minutes >= 1440 ? [1440, "d"] : minutes >= 60 ? [60, "h"] : [1, "m"];
  return `${Math.ceil((minutes * 10) / size) / 10}${unit}`;
}

const EFFORTS: Record<string, string> = { low: "lo", medium: "md", high: "hi", xhigh: "xh" };

/**
 * Today's spend over every session on this machine, as Claude Code estimates it, not a bill. Each session adds what its
 * own cost grew by since it was last drawn to a file of its own for the day, so no two write one file, and a session
 * that runs past midnight splits over both days. A cost that went down starts again from nothing.
 */
function spentToday(session: string, cost: number): number {
  if (/\/|^\./.test(session)) return Number.NaN;
  const cache = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "claude-statusline");
  const now = new Date();
  const dayOf = (date: Date) =>
    [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => `${n}`.padStart(2, "0")).join("-");
  const [days, last] = [join(cache, "day"), join(cache, "last")];
  const today = join(days, dayOf(now));
  for (const folder of [last, today]) mkdirSync(folder, { recursive: true });
  const kept = (folder: string, name = session) => {
    try {
      return Number.parseFloat(readFileSync(join(folder, name), "utf8")) || 0;
    } catch {
      return undefined;
    }
  };
  const keep = (folder: string, value: string) => {
    const beside = join(folder, `.${session}.${process.pid}`);
    writeFileSync(beside, `${value}\n`);
    renameSync(beside, join(folder, session));
  };
  const had = kept(today);
  if (had === undefined) {
    // Its first time today, so the one time it clears what's over a month old.
    const month = new Date(now.getTime() - 31 * 86_400_000);
    for (const day of readdirSync(days)) if (day < dayOf(month)) rmSync(join(days, day), { recursive: true });
    for (const name of readdirSync(last)) if (statSync(join(last, name)).mtime < month) rmSync(join(last, name));
  }
  const grew = cost - (kept(last) ?? 0);
  keep(today, ((had ?? 0) + (grew < 0 ? cost : grew)).toFixed(6));
  keep(last, `${cost}`);
  const names = readdirSync(today).filter((name) => !name.startsWith("."));
  return names.reduce((sum, name) => sum + (kept(today, name) ?? 0), 0);
}

function statusLine(input: Input): string {
  const { model, workspace, effort, context_window: context, session_id: session, cost } = input;
  const cwd = workspace?.current_dir || input.cwd;
  let folder = cwd && (cwd === homedir() ? "~" : basename(cwd) || cwd);
  let branch = workspace?.git_worktree;
  const level = effort?.level;

  const rest: Piece[][] = [
    [
      [undefined, (model?.display_name || "?").replaceAll(" ", "")],
      ...(level ? ([[DIM, `·${EFFORTS[level] ?? level.slice(0, 2)}`]] satisfies Piece[]) : []),
    ],
  ];
  if (typeof context?.used_percentage === "number") {
    const used = context.current_usage ?? {};
    const tokens = ["input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"]
      .map((name) => used[name] ?? 0)
      .reduce((sum, count) => sum + count);
    const part = [share("ctx", context.used_percentage)];
    if (tokens > 0) part.push([DIM, ` ${Math.round(tokens / 1000)}k`]);
    rest.push(part);
  }
  // Not there before a session's first reply, or on a plan with no such limit.
  const limit = input.rate_limits?.five_hour;
  if (typeof limit?.used_percentage === "number") {
    const left = until(Number(limit.resets_at));
    rest.push([share("5h", limit.used_percentage), ...(left ? ([[DIM, ` ↻${left}`]] satisfies Piece[]) : [])]);
  }
  if (session && typeof cost?.total_cost_usd === "number") {
    let spent = Number.NaN;
    try {
      spent = spentToday(session, cost.total_cost_usd);
    } catch {}
    if (!Number.isNaN(spent)) rest.push([[undefined, `$${spent.toFixed(2)}`]]);
  }

  const parts = () => [
    ...(folder ? [[[CYAN, folder]] satisfies Piece[]] : []),
    ...(branch ? [[[DIM, `⎇ ${branch}`]] satisfies Piece[]] : []),
    ...rest,
  ];
  // Some shells pass on a COLUMNS of 0, which would leave no line that fits.
  const columns = /^\d+$/.test(process.env.COLUMNS ?? "") ? Number(process.env.COLUMNS) : 0;
  const width = columns >= 20 ? columns : 80;
  /** A name cut to what makes the line fit, or nothing when that leaves too little to tell it by. */
  const cut = (name: string, least: number) => {
    const letters = [...name];
    const keep = letters.length - (wide(parts()) - width) - 1;
    return keep >= least ? `${letters.slice(0, keep).join("")}…` : undefined;
  };
  // The worktree's name goes first: the rest is of near-fixed width, and part of it still says which one it is.
  if (branch && wide(parts()) > width) branch = cut(branch, 3);
  if (folder && wide(parts()) > width) folder = cut(folder, 8) ?? folder;
  return draw(parts());
}

try {
  const input: unknown = JSON.parse(readFileSync(0, "utf8"));
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: each field of it is optional, so one that isn't there is no surprise.
  if (input && typeof input === "object") console.log(statusLine(input as Input));
} catch {}
