import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

// What evals/lib/suite.sh makes of the results `claude plugin eval` gives, by a stand-in for it.

const suite = join(import.meta.dirname, "../../../evals/lib/suite.sh");
const home = mkdtempSync(join(tmpdir(), "wbc-suite-"));
after(() => rmSync(home, { recursive: true, force: true }));

/** The seconds a suite with a call that never ends gets: enough for the call beside it to finish on a busy machine. */
const LIMIT = 4;

type Run = { passed: boolean; error?: string; tracePath?: string; graders?: { name: string; explanation?: string }[] };
const pass: Run = { passed: true };
const slip: Run = { passed: false, graders: [{ name: "asks" }] };

type Setup = {
  /** What cut its eval calls short, if anything did. */
  cut?: "cost_ceiling" | "interrupted";
  /** Cases whose call runs until it's stopped, then gives what it has. */
  hangs?: string[];
  /** Cases whose call runs on when asked to stop, as one stuck in a check does, and gives nothing. */
  stuck?: string[];
  /** Whether listing the cases takes longer than the time limit, as on a busy machine. */
  slowList?: boolean;
  /** What it may spend in all, each call costing 50 cents. */
  usd?: string;
};

/** The suite's exit code and output, its eval giving these runs of each case, the most calls it had going at once, and
 * what each was called with, its effort first. */
function given(cases: Record<string, Run[]>, { cut, hangs = [], stuck = [], slowList, usd }: Setup, ...args: string[]) {
  const bin = mkdtempSync(join(home, "bin-"));
  const result = {
    costUsd: 0.5,
    ...(cut ? { partial: true, partialReason: cut } : {}),
    cases: Object.entries(cases).map(([name, runs]) => ({
      name,
      arms: { with: runs.map((run) => ({ error: null, graders: [], ...run, costUsd: 0.01 })) },
    })),
  };
  writeFileSync(join(bin, "result.json"), JSON.stringify(result));
  const claude = join(bin, "claude");
  writeFileSync(
    claude,
    `#!/bin/sh
only= json=
echo "$CLAUDE_CODE_EFFORT_LEVEL $*" >> '${bin}/args'
while [ $# -gt 0 ]; do case $1 in --json) json=$2 ;; --case) only=$2 ;; esac; shift; done
give() {
  jq --arg only "$only" '.cases |= map(select($only == "" or .name == $only))' '${bin}/result.json' > "$json"
  echo - >> '${bin}/calls'
}
echo + >> '${bin}/calls'
case " ${hangs.join(" ")} " in *" $only "*) trap 'give; exit 143' TERM; sleep 60 & wait ;; esac
case " ${stuck.join(" ")} " in *" $only "*) trap '' TERM; sleep 60; exit ;; esac
sleep 0.2
give
`,
  );
  chmodSync(claude, 0o755);
  if (slowList)
    writeFileSync(
      join(bin, "grep"),
      `#!/bin/sh\n! mkdir '${bin}/slow' 2>/dev/null || sleep ${LIMIT + 1}\nPATH=\${PATH#*:} exec grep "$@"\n`,
      { mode: 0o755 },
    );
  const tmp = join(bin, "tmp");
  mkdirSync(tmp);
  const isLate = slowList || hangs.length + stuck.length > 0;
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TMPDIR: tmp,
    ...(isLate ? { SUITE_SECONDS: `${LIMIT}` } : {}),
    ...(usd ? { SUITE_USD: usd } : {}),
  };
  const { status, stdout, stderr } = spawnSync("sh", [suite, ...args], { env, encoding: "utf8" });
  const read = (name: string) =>
    existsSync(join(bin, name)) ? readFileSync(join(bin, name), "utf8").trimEnd().split("\n") : [];
  let going = 0;
  let most = 0;
  for (const line of read("calls")) {
    going += line === "+" ? 1 : line === "-" ? -1 : 0;
    most = Math.max(most, going);
  }
  return { status, stdout, stderr, most, args: read("args") };
}

/** The cases with a tag, by the files the eval reads them from. */
const tagged = (tag: string) => {
  const evals = join(suite, "../..");
  const { stdout } = spawnSync("sh", ["-c", `grep -l "^tags: \\[${tag}\\]" */prompt.md`], {
    cwd: evals,
    encoding: "utf8",
  });
  return stdout
    .trim()
    .split("\n")
    .map((path) => path.replace("/prompt.md", ""));
};

test("a run the cost cap cut short is no verdict, and says which cases to run again", () => {
  const [first = "", second = "", third = "", ...rest] = tagged("build");
  const unjudged: Run = {
    passed: false,
    graders: [{ name: "asks", explanation: "skipped: cost ceiling" }],
  };
  const all = { [first]: [pass, pass, slip], [second]: [pass, pass, unjudged], [third]: [pass] };
  const { status, stdout, stderr } = given(all, { cut: "cost_ceiling" }, "--runs", "3", "--tag", "build");
  assert.equal(status, 3);
  assert.match(stdout, new RegExp(`^${second} 2/3 .*\\n {2}slipped: - asks \\(not judged\\)$`, "m"));
  assert.match(stdout, new RegExp(`^${first} 2/3 .*\\n {2}slipped: - asks$`, "m"));
  const again = [second, third, ...rest].map((name) => `--case ${name}`).join(" ");
  assert.equal(stderr, `no verdict: the cost cap left out runs of these, to run again: ${again}\n`);
});

test("a case the cap cut short is named, though a glob asked for it", () => {
  const { status, stderr } = given(
    { "plan-agreed": [pass, pass, pass] },
    { cut: "cost_ceiling" },
    "--runs",
    "3",
    "--case",
    "plan-a[gs]*",
  );
  assert.equal(status, 3);
  assert.match(stderr, /to run again: --case plan-asks-first --case plan-asks-same-page\n$/);
});

test("a run that wasn't cut short passes or falls short as its cases did", () => {
  assert.equal(given({ "plan-agreed": [pass, pass, pass] }, {}, "--case", "plan-agreed").status, 0);
  const { status, stderr } = given({ "plan-agreed": [pass, slip, pass] }, {}, "--case", "plan-agreed");
  assert.deepEqual([status, stderr], [1, ""]);
});

test("a run that erred is no verdict, named with its error and its trace kept, though its checks passed", () => {
  const trace = join(home, "e-1/out/trace.jsonl");
  mkdirSync(join(home, "e-1/out"), { recursive: true });
  writeFileSync(trace, "{}\n");
  const late: Run = { passed: true, error: "timed out after 600s", tracePath: trace };
  const { status, stdout } = given({ "plan-agreed": [pass, late, pass] }, {}, "--case", "plan-agreed");
  assert.equal(status, 3);
  assert.match(stdout, new RegExp(`^plan-agreed 3/3 .*\\n {2}erred: ${trace} timed out after 600s$`, "m"));
  assert.ok(existsSync(trace));
});

test("a run still going at the time limit is stopped and named, and what finished still counts", () => {
  const stopped: Run = { passed: false, error: "interrupted", graders: [{ name: "asks" }] };
  const all = { "plan-agreed": [pass, pass, pass], "plan-asks-first": [pass, stopped, stopped] };
  const { status, stdout, stderr } = given(
    all,
    { cut: "interrupted", hangs: ["plan-asks-first"] },
    ...["--runs", "3", "--case", "plan-agreed", "--case", "plan-asks-first"],
  );
  assert.equal(status, 3);
  assert.equal(stdout, "plan-agreed 3/3 $0.03\nplan-asks-first 1/1 $0.01\ntotal $1\n");
  assert.equal(stderr, `no verdict: the time limit (${LIMIT} s) cut these off, to run again: --case plan-asks-first\n`);
});

test("the time limit counts from the first run, however long listing the cases took", () => {
  const names = tagged("ticket");
  const all = Object.fromEntries(names.map((name) => [name, [pass]]));
  const { status, stdout, stderr } = given(all, { slowList: true }, "--tag", "ticket");
  assert.deepEqual([status, stderr], [0, ""]);
  assert.equal(stdout.trim().split("\n").length, names.length + 1);
});

test("a call that won't stop at the time limit is killed, and its case named", () => {
  const { status, stdout, stderr } = given(
    { "plan-agreed": [pass, pass, pass] },
    { stuck: ["plan-asks-first"] },
    ...["--case", "plan-a[gs]*first", "--case", "plan-agreed"],
  );
  assert.equal(status, 3);
  assert.match(stdout, /^plan-agreed 3\/3 /);
  assert.equal(stderr, `no verdict: the time limit (${LIMIT} s) cut these off, to run again: --case plan-asks-first\n`);
});

test("cases run side by side, twelve runs at most", () => {
  const all = Object.fromEntries(tagged("plan").map((name) => [name, [pass, pass, pass]]));
  const { status, stdout, most } = given(all, {}, "--runs", "3", "--tag", "plan");
  assert.equal(status, 0);
  assert.equal(stdout.trim().split("\n").length, Object.keys(all).length + 1);
  assert.equal(most, 4);
});

test("a case runs once unless told, at medium effort, under a cost cap, with Sonnet judging", () => {
  const { args } = given({ "plan-agreed": [pass] }, {}, "--case", "plan-agreed");
  assert.equal(args.length, 1);
  assert.match(args[0] ?? "", /^medium plugin eval .*--runs 1 .*--judge-model sonnet --max-cost-usd 2 /);
  assert.equal(given({}, {}, "--runs", "0", "--case", "plan-agreed").status, 3);
});

test("with no skill or case named, every case runs", () => {
  const { args } = given({}, { usd: "1000" });
  const all = globSync("*/prompt.md", { cwd: join(suite, "../..") }).map((path) => path.replace("/prompt.md", ""));
  assert.deepEqual(args.map((line) => line.replace(/.*--case /, "")).sort(), all.sort());
});

test("once the budget is spent nothing more starts, and what never ran is named", () => {
  const names = tagged("plan");
  const all = Object.fromEntries(names.map((name) => [name, [pass, pass, pass]]));
  const { status, stdout, stderr, args } = given(all, { usd: "1" }, "--runs", "3", "--tag", "plan");
  const left = names.slice(args.length).map((name) => `--case ${name}`);
  assert.equal(status, 3);
  assert.ok(left.length);
  assert.equal(stdout.trim().split("\n").length, args.length + 1);
  assert.equal(stderr, `no verdict: the cost cap left out runs of these, to run again: ${left.join(" ")}\n`);
});

test("nothing it started outlives it, since a watcher left behind would later stop whatever has its case's old id", () => {
  given({ "plan-agreed": [pass] }, {}, "--case", "plan-agree[d]", "--case", "plan-a[g]reed");
  const { stdout } = spawnSync("ps", ["-axo", "command"], { encoding: "utf8" });
  assert.deepEqual(
    stdout.split("\n").filter((line) => line.startsWith(`sh ${suite} --case plan-agree[d]`)),
    [],
  );
});

test("a case asked for twice runs twice", () => {
  const { stdout } = given({ "plan-agreed": [pass, pass, slip] }, {}, "--case", "plan-agreed", "--case", "plan-agreed");
  assert.match(stdout, /^plan-agreed 4\/6 /);
});

test("a skill or case there's none of is said, running nothing", () => {
  for (const args of [
    ["--tag", "nothing"],
    ["--case", "plan-nothing*"],
  ]) {
    const { status, stderr, most } = given({}, {}, "--case", "plan-agreed", ...args);
    assert.deepEqual([status, stderr, most], [3, `no case has ${args.join(" ")}\n`, 0]);
  }
});
