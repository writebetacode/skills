import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";

/** The plugin's folder. */
export const PLUGIN = join(import.meta.dirname, "../..");

/** The path wbc was called by, and from where. */
export type Caller = { wbc: string; cwd: string };

/** Something wbc won't do, with why: exit 1. */
export class Refused extends Error {}

/** What only the user can answer, so nothing goes on until they have. */
export class Asks extends Error {}

export type Ran = { code: number; out: string; err: string };

/**
 * Runs a command, found on PATH by /bin/sh and not by Node: in a sandbox, Node gives up at the first folder on PATH
 * that's off limits (EPERM), where a shell looks on.
 */
export const run = (command: string, args: string[], cwd: string, input?: string, env?: Record<string, string>): Ran =>
  spawn(command, ["-c", 'exec "$0" "$@"', command, ...args], cwd, input, env);

/** Whether a command is one this machine has. */
export const onPath = (command: string): boolean => run("sh", ["-c", 'command -v "$0"', command], "/").code === 0;

/** Runs one of the repo's checks: its exit, all it said, and the last 40 lines of that. */
export function runCheck(check: string, cwd: string): { code: number; out: string; whole: string } {
  const { code, out, err } = spawn(check, ["-c", check], cwd);
  const whole = stripVTControlCharacters(out + err);
  return { code, out: whole.trimEnd().split("\n").slice(-40).join("\n"), whole };
}

function spawn(what: string, args: string[], cwd: string, input?: string, env?: Record<string, string>): Ran {
  const options = { cwd, input, env: { ...process.env, ...env }, encoding: "utf8", maxBuffer: 2 ** 28 } as const;
  const { status, signal, stdout, stderr, error } = spawnSync("/bin/sh", args, options);
  // Not the command's own failure, so never shown as one.
  if (error) throw new Refused(`couldn't run ${what} in ${cwd}: ${error.message}`);
  return { code: status ?? 1, out: stdout, err: signal ? `${stderr}\nstopped by ${signal}` : stderr };
}

/** A word a shell reads back as it is. */
export const quote = (word: string): string =>
  /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`;

type Some<T> = { [K in keyof T]?: Exclude<T[K], undefined> };
/** The fields that hold something, for what tells one left out from one that's empty. */
export const having = <T extends object>(fields: T): Some<T> =>
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: its own fields, fewer of them.
  Object.fromEntries(Object.entries(fields).filter(([, value]) => (value ?? "") !== "")) as Some<T>;

/** An object's own keys by name, which `Object.keys` gives as any text. */
// biome-ignore lint/nursery/noUnsafeTypeAssertion: right for an object this code wrote out, the only kind it's for.
export const keysOf = <T extends object>(of: T): (keyof T)[] => Object.keys(of) as (keyof T)[];

/** What was asked for that isn't so already. */
export function changed<T extends object>(asked: T, now: { [K in keyof T]?: unknown }): Some<T> {
  const others = keysOf(asked).filter((key) => asked[key] !== undefined && asked[key] !== now[key]);
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: its own fields, fewer of them.
  return Object.fromEntries(others.map((key) => [key, asked[key]])) as Some<T>;
}

/** How many of something, in words: `1 line`, `2 lines`. */
export const counted = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** Which of two texts comes first, for a sort; equal ones stay as they are. */
export const inOrder = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export const isFolder = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;

/** A short hash of a folder's real path, which tells apart two of one name: folders of wbc's own are named by it. */
export const hashOf = (folder: string): string =>
  createHash("sha256").update(realpathSync(folder)).digest("hex").slice(0, 8);

/** Whether two paths are one folder, links seen through. */
export function same(a: string, b: string): boolean {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return a === b;
  }
}

/** The text of a file someone names, or why there's none. */
export function textIn(cwd: string, file: string): string {
  try {
    return readText(resolve(cwd, file));
  } catch (error) {
    if (codeOf(error) === "ENOENT") throw new Refused(`no such file: ${file}`);
    throw new Refused(`couldn't read ${file}: ${whyOf(error)}`);
  }
}

/** The same, for words to post, which have to be there. */
export function wordsIn(cwd: string, file: string): string {
  const words = textIn(cwd, file).trim();
  if (!words) throw new Refused(`${file} is empty`);
  return words;
}

/** What came of something that can be refused: what it gave, or why not. */
export function attempt<T>(what: () => T): { got: T; refused?: undefined } | { got?: undefined; refused: Refused } {
  try {
    return { got: what() };
  } catch (error) {
    if (error instanceof Refused) return { refused: error };
    throw error;
  }
}
/** Does it, or gives why it was refused. */
export const triedTo = (what: () => void): Refused | undefined => attempt(what).refused;

/** What an error says, whatever was thrown. */
export const wordsOf = (error: unknown): string => (error instanceof Error ? error.message : `${error}`);
/** The code Node gives an error of the system's, `EEXIST` say. */
export const codeOf = (error: unknown): string | undefined =>
  error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : undefined;

/** What an error of the system's says, less the path Node ends it with. */
export const whyOf = (error: unknown): string => wordsOf(error).split(", ")[0] ?? "";

const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * Does one thing to a file, waiting up to 5 seconds while something else has hold of it: a synced folder (OneDrive,
 * iCloud) locks a file for a moment after each write, while it uploads it.
 */
export function patiently<T>(what: () => T): T {
  for (let tries = 0; ; tries++) {
    try {
      return what();
    } catch (error) {
      if (tries >= 50 || !/^(?:EPERM|EBUSY)$/.test(codeOf(error) ?? "")) throw error;
      pause(100);
    }
  }
}

/** A file's text, waited for as `patiently` does. */
export const readText = (file: string): string => patiently(() => readFileSync(file, "utf8"));

/** Writes a text in a folder beside a file, has it put in place from there, and leaves nothing behind. */
export function besideIt<T>(file: string, text: string, place: (whole: string) => T): T {
  const beside = patiently(() => mkdtempSync(join(dirname(file), ".wbc-")));
  try {
    const whole = join(beside, basename(file));
    patiently(() => writeFileSync(whole, text));
    return place(whole);
  } finally {
    patiently(() => rmSync(beside, { recursive: true }));
  }
}

/** Writes a file through one beside it, so no reader sees half of it: its mode kept, and a link still one to it. */
export function writeWhole(path: string, text: string): void {
  const file = existsSync(path) ? realpathSync(path) : path;
  const mode = statSync(file, { throwIfNoEntry: false })?.mode;
  besideIt(file, text, (whole) => {
    if (mode !== undefined) patiently(() => chmodSync(whole, mode));
    patiently(() => renameSync(whole, file));
  });
}

/** A folder of its own under the temp one, for what's kept in it past this command. */
export const tempFolder = (name: string): string => mkdtempSync(join(tmpdir(), name));
/** One that's gone again once the work in it is done, or has failed. */
export function inTemp<T>(work: (folder: string) => T): T {
  const folder = tempFolder("wbc.");
  try {
    return work(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const STOPS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
const finishFirst = () => {};

/**
 * Holds a lock beside a file while it's read and written, so two calls at once both land. A call told to stop finishes
 * the change first: ended there, it would leave its lock, and every later call would wait on it and give up.
 */
export function locked<T>(file: string, work: () => T): T {
  const lock = join(dirname(file), `.${basename(file)}.lock`);
  for (let tries = 0; ; tries++) {
    try {
      patiently(() => mkdirSync(lock));
      break;
    } catch (error) {
      if (codeOf(error) !== "EEXIST") throw new Refused(`can't write in ${dirname(file)}: ${error}`);
      if (tries >= 100) throw new Refused(`${file} is locked by another call: if none is running, remove ${lock}`);
      pause(100);
    }
  }
  for (const stop of STOPS) process.on(stop, finishFirst);
  try {
    return work();
  } finally {
    patiently(() => rmdirSync(lock));
    for (const stop of STOPS) process.off(stop, finishFirst);
  }
}

/** Writes a file where it is, so it keeps its mode and a link to it holds; refused, with why, where it can't be. */
export function writeInPlace(file: string, text: string): void {
  attemptAt(file, () => writeFileSync(file, text));
}

/** Changes something on disk; what stops it is said by the path it was for. */
export function attemptAt(path: string, change: () => void): void {
  try {
    patiently(change);
  } catch (error) {
    throw new Refused(`couldn't write ${path}: ${whyOf(error)}`);
  }
}

/** A folder as someone writes it: "~" is the home folder, wherever no shell has read it as that. */
export const folderAt = (cwd: string, given: string): string =>
  resolve(
    cwd,
    given.replace(/^~(?=\/|$)/, () => homedir()),
  );

/** Where a path is, or will be once it's made: its nearest folder that's there, links seen through, and the rest. */
export const placeOf = (path: string): string =>
  existsSync(path) ? realpathSync(path) : join(placeOf(dirname(path)), basename(path));

/** A file's place, links to its folder followed, like macOS's /tmp, and one it is itself kept. */
export const filePlace = (path: string): string => join(placeOf(dirname(path)), basename(path));
