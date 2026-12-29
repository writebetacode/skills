import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";

/**
 * Runs something while each file `isHeld` picks can't be read, the first `times` tries, as a synced folder holds one it's
 * uploading: Node says EPERM. The waits between tries take no time.
 */
export function whileHeld<T>(isHeld: (path: string) => boolean, times: number, work: () => T): T {
  const { readFileSync } = fs;
  const { wait } = Atomics;
  let left = times;
  const held = (path: unknown, ...rest: unknown[]) => {
    if (typeof path === "string" && left > 0 && isHeld(path)) {
      left--;
      throw Object.assign(new Error(`EPERM: operation not permitted, open '${path}'`), { code: "EPERM" });
    }
    return Reflect.apply(readFileSync, fs, [path, ...rest]);
  };
  Object.assign(fs, { readFileSync: held });
  Object.assign(Atomics, { wait: () => "timed-out" });
  syncBuiltinESMExports();
  try {
    return work();
  } finally {
    Object.assign(fs, { readFileSync });
    Object.assign(Atomics, { wait });
    syncBuiltinESMExports();
  }
}

/** Runs something while another session does `theirs` once: right after `folder` is first read, too late to be seen in it. */
export function onceRead<T>(folder: string, theirs: () => void, work: () => T): T {
  const { readdirSync } = fs;
  let isDone = false;
  const read = (path: unknown, ...rest: unknown[]) => {
    const entries = Reflect.apply(readdirSync, fs, [path, ...rest]);
    if (path === folder && !isDone) {
      isDone = true;
      theirs();
    }
    return entries;
  };
  Object.assign(fs, { readdirSync: read });
  syncBuiltinESMExports();
  try {
    return work();
  } finally {
    Object.assign(fs, { readdirSync });
    syncBuiltinESMExports();
  }
}
