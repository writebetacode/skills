import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

// What evals/lib/suite.sh makes of the results `claude plugin eval` gives, by a stand-in for it.

const suite = join(import.meta.dirname, "../../../evals/lib/suite.sh");
const home = mkdtempSync(join(tmpdir(), "wbc-suite-"));
after(() => rmSync(home, { recursive: true, force: true }));

type Run = { passed: boolean; error?: string; tracePath?: string; graders?: { name: string; explanation?: string }[] };
const pass: Run = { passed: true };
const slip: Run = { passed: false, graders: [{ name: "asks" }] };

/** The suite's exit code and output, its eval giving these runs of each case and whether its cost cap cut it short. */
function given(cases: Record<string, Run[]>, isCut: boolean, ...args: string[]) {
  const bin = mkdtempSync(join(home, "bin-"));
  const result = {
    costUsd: 0.5,
    ...(isCut ? { partial: true, partialReason: "cost_ceiling" } : {}),
    cases: Object.entries(cases).map(([name, runs]) => ({
      name,
      arms: { with: runs.map((run) => ({ error: null, graders: [], ...run, costUsd: 0.01 })) },
    })),
  };
  writeFileSync(join(bin, "result.json"), JSON.stringify(result));
  const claude = join(bin, "claude");
  writeFileSync(
    claude,
    `#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" != --json ] || cp '${bin}/result.json' "$2"; shift; done\n`,
  );
  chmodSync(claude, 0o755);
  const tmp = join(bin, "tmp");
  mkdirSync(tmp);
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp };
  const { status, stdout, stderr } = spawnSync("sh", [suite, ...args], { env, encoding: "utf8" });
  return { status, stdout, stderr };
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
  const { status, stdout, stderr } = given(all, true, "--tag", "build");
  assert.equal(status, 3);
  assert.match(stdout, new RegExp(`^${second} 2/3 .*\\n {2}slipped: - asks \\(not judged\\)$`, "m"));
  assert.match(stdout, new RegExp(`^${first} 2/3 .*\\n {2}slipped: - asks$`, "m"));
  const again = [second, third, ...rest].map((name) => `--case ${name}`).join(" ");
  assert.equal(stderr, `no verdict: the cost cap left out runs of these, to run again: ${again}\n`);
});

test("a case the cap cut short is named by the glob it was asked by", () => {
  const { status, stderr } = given({ "plan-agreed": [pass, pass, pass] }, true, "--case", "plan-a[gs]*");
  assert.equal(status, 3);
  assert.match(stderr, /to run again: --case plan-asks-first --case plan-asks-same-page\n$/);
});

test("a run that wasn't cut short passes or falls short as its cases did", () => {
  assert.equal(given({ "plan-agreed": [pass, pass, pass] }, false, "--case", "plan-agreed").status, 0);
  const { status, stderr } = given({ "plan-agreed": [pass, slip, pass] }, false, "--case", "plan-agreed");
  assert.deepEqual([status, stderr], [1, ""]);
});

test("a run that erred is no verdict, named with its error and its trace kept, though its checks passed", () => {
  const trace = join(home, "e-1/out/trace.jsonl");
  mkdirSync(join(home, "e-1/out"), { recursive: true });
  writeFileSync(trace, "{}\n");
  const late: Run = { passed: true, error: "timed out after 600s", tracePath: trace };
  const { status, stdout } = given({ "plan-agreed": [pass, late, pass] }, false, "--case", "plan-agreed");
  assert.equal(status, 3);
  assert.match(stdout, new RegExp(`^plan-agreed 3/3 .*\\n {2}erred: ${trace} timed out after 600s$`, "m"));
  assert.ok(existsSync(trace));
});
