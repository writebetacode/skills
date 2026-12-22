import { wbc } from "./wbc.ts";

// bin/wbc starts this with the path it was called by, then its own arguments.
const [called = "wbc", ...args] = process.argv.slice(2);
const { status, stdout, stderr } = wbc({ wbc: called, cwd: process.cwd() }, args);
process.stdout.write(stdout);
process.stderr.write(stderr);
process.exitCode = status;
