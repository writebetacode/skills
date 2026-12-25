import { type Answer, wbc } from "./wbc.ts";

// bin/wbc starts this with the path it was called by, then its own arguments.
// The cache bin/wbc gave Node is for wbc's own code, not for the checks and tools it runs; one the user set stays.
if (process.env.NODE_COMPILE_CACHE?.endsWith("/wbc/node")) delete process.env.NODE_COMPILE_CACHE;

const [called = "wbc", ...args] = process.argv.slice(2);
const { status, stdout, stderr } = answer();
process.stdout.write(stdout);
process.stderr.write(stderr);
process.exitCode = status;

function answer(): Answer {
  let cwd: string;
  try {
    cwd = process.cwd();
  } catch {
    // A worktree cleaned up from inside it, say.
    const stderr = "the folder this runs in is gone: cd to one that's there, then the same command\n";
    return { status: 1, stdout: "", stderr };
  }
  return wbc({ wbc: called, cwd }, args);
}
