import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Running, world } from "../world.ts";

const IMAGES = "- Good at making images: it has a tool for them ([[2026-12-22]])";
const SHELL = "- Good at long shell work: tried on the shop's release ([[2026-12-20]])";

const MINE = "## My notes";

/** A machine with these AI tools installed, and an entry in the vault for each command given. */
function machine(running: Running[], installed: string[], entries: Record<string, string>) {
  const w = world({ running });
  w.env.PATH = `${join(w.top, "tools")}:/usr/bin:/bin`;
  for (const command of installed) writeFileSync(join(w.top, "tools", command), "#!/bin/sh\n", { mode: 0o755 });
  for (const [command, now] of Object.entries(entries))
    w.write(
      `topics/The ${command} tool.md`,
      `---\ntype: topic\ncli: ${command}\n---\n\nAn AI tool.\n\n## Now\n\n${now}\n${now.includes(MINE) ? "" : `\n${MINE}\n`}`,
      w.vault,
    );
  return () => {
    const { status, stdout, stderr } = w.wbc(["ai", "list"]);
    assert.equal(status, 0, stderr);
    return stdout;
  };
}

test("each AI tool set up here is listed with all its note says of it, the one it's asked from first", () => {
  const second = "- Can get a second model's take on a review ([[2026-12-22]])";
  const entries = { agy: `${IMAGES}\n${second}`, claude: SHELL };
  const claude = `claude: Claude Code`;
  const agy = `agy: Antigravity CLI`;
  assert.equal(
    machine(["claude"], ["claude", "agy"], entries)(),
    `${claude} (this one)\n  ${SHELL}\n${agy}\n  ${IMAGES}\n  ${second}\n`,
  );
  assert.equal(
    machine(["agy"], ["claude", "agy"], entries)(),
    `${agy} (this one)\n  ${IMAGES}\n  ${second}\n${claude}\n  ${SHELL}\n`,
  );
});

test("one set up on another machine, or that the plugin doesn't know, is left out", () => {
  const entries = { claude: SHELL, agy: IMAGES, codex: "- Good at reviews ([[2026-12-22]])" };
  assert.equal(machine(["claude"], ["claude", "codex"], entries)(), `claude: Claude Code (this one)\n  ${SHELL}\n`);
});

test("the one it's asked from says when it isn't set up, and with none at all that's said", () => {
  assert.equal(
    machine(["agy"], ["claude", "agy"], { claude: SHELL })(),
    `agy: Antigravity CLI (this one, not set up)\nclaude: Claude Code\n  ${SHELL}\n`,
  );
  assert.equal(machine([], ["claude", "agy"], {})(), "no AI tool is set up: /wbc:setup, run in one, does it\n");
});

test("what the user wrote under a note's My notes is listed after the rest", () => {
  const mine = "Best second opinion on a review I've had.\n\n### Pictures\n\n- Draws our icons well";
  const entries = { claude: SHELL, agy: `${IMAGES}\n\n${MINE}\n\n${mine}` };
  assert.equal(
    machine(["claude"], ["claude", "agy"], entries)(),
    `claude: Claude Code (this one)\n  ${SHELL}\nagy: Antigravity CLI\n  ${IMAGES}\n  Best second opinion on a review I've had.\n  ### Pictures\n  - Draws our icons well\n`,
  );
});
