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
