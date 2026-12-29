import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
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

/**
 * Settings of the user's own that would change what git prints or takes for clean, or have a rebase move other branches.
 * The tests' git has each the other way.
 */
const PLAIN = [
  ...["color.ui=false", "color.diff=false", "color.grep=false", "column.ui=never", "core.quotePath=false"],
  ...["diff.context=3", "diff.mnemonicPrefix=false", "diff.noprefix=false", "grep.column=false"],
  // With no encoding set to show messages in, git takes the one set to write them in.
  ...["i18n.logOutputEncoding=UTF-8", "log.decorate=false", "log.showSignature=false"],
  ...["rebase.updateRefs=false", "status.showUntrackedFiles=normal"],
];
/** git, in English, and never taking the lock a mere look would take to refresh its index. */
export const git = (args: string[], cwd: string, env?: Record<string, string>): Ran =>
  run("git", ["--no-optional-locks", ...PLAIN.flatMap((each) => ["-c", each]), ...args], cwd, undefined, {
    LANGUAGE: "en",
    ...env,
  });

/** git's answer, its last line break off; throws what git said when it fails. */
export function ask(args: string[], cwd: string): string {
  const { code, out, err } = git(args, cwd);
  if (code) throw new Refused(`git ${args[0]}: ${err.trim()}`);
  return out.replace(/\n$/, "");
}

/** The same as a list: a line each, or between NULs when it's asked for them. */
export const askEach = (args: string[], cwd: string): string[] =>
  ask(args, cwd)
    .split(args.includes("-z") ? "\0" : "\n")
    .filter(Boolean);

const TOP = ["rev-parse", "--show-toplevel"];
/** The top of the checkout a folder is in, or nothing outside one. */
export const checkoutTop = (cwd: string): string | undefined => {
  const { code, out } = git(TOP, cwd);
  return code ? undefined : out.trimEnd();
};
/** The same, refused outside one, in git's words. */
export const topOf = (cwd: string): string => ask(TOP, cwd);

/** The options that have git write a diff one way, whatever the user's own settings say. */
export const PLAIN_DIFF = ["--no-color", "--no-ext-diff", "--no-textconv", "--src-prefix=a/", "--dst-prefix=b/"];

const ESCAPES: Record<string, string> = { a: "\x07", b: "\b", t: "\t", n: "\n", v: "\v", f: "\f", r: "\r" };
/**
 * The name a line of such a diff's header gives a file, its a/ or b/ left off; none on a side that has no such file. git
 * ends one holding a space with a tab, and puts one holding a quote, a backslash or a tab in quotes, escaped, even with -z.
 */
export function nameOn(line: string): string {
  const [, side, said = ""] = /^(?:(---|\+\+\+)|rename from|rename to) (.*?)\t?$/s.exec(line) ?? [];
  const [, quoted] = /^"(.*)"$/s.exec(said) ?? [];
  const name =
    quoted?.replaceAll(/\\(\d{3}|.)/g, (_, each: string) =>
      each.length > 1 ? String.fromCharCode(Number.parseInt(each, 8)) : (ESCAPES[each] ?? each),
    ) ?? said;
  if (name === "/dev/null") return "";
  return side ? name.slice(2) : name;
}

/** A word a shell reads back as it is. */
export const quote = (word: string): string =>
  /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`;

type Some<T> = { [K in keyof T]?: Exclude<T[K], undefined> };
/** The fields that hold something, for what tells one left out from one that's empty. */
export const having = <T extends object>(fields: T): Some<T> =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => (value ?? "") !== "")) as Some<T>;

/** What was asked for that isn't so already. */
export const changed = <T extends object>(asked: T, now: { [K in keyof T]?: unknown }): Some<T> =>
  Object.fromEntries(
    Object.entries(asked).filter(([key, value]) => value !== undefined && value !== now[key as keyof T]),
  ) as Some<T>;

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
    return readFileSync(resolve(cwd, file), "utf8");
  } catch {
    throw new Refused(`no such file: ${file}`);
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

/** Writes a file through one beside it, so another session never reads half of it; a link stays one, to what's written. */
export function writeWhole(path: string, text: string): void {
  const file = existsSync(path) ? realpathSync(path) : path;
  const beside = mkdtempSync(join(dirname(file), ".wbc-"));
  const whole = join(beside, basename(file));
  writeFileSync(whole, text);
  renameSync(whole, file);
  rmdirSync(beside);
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
      mkdirSync(lock);
      break;
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST"))
        throw new Refused(`can't write in ${dirname(file)}: ${error}`);
      if (tries >= 100) throw new Refused(`${file} is locked by another call: if none is running, remove ${lock}`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
  for (const stop of STOPS) process.on(stop, finishFirst);
  try {
    return work();
  } finally {
    rmdirSync(lock);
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
    change();
  } catch (error) {
    // Node's words end with the path again.
    const [why] = `${error instanceof Error ? error.message : error}`.split(", ");
    throw new Refused(`couldn't write ${path}: ${why}`);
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
export const filePlace = (path: string): string =>
  existsSync(dirname(path)) ? join(realpathSync(dirname(path)), basename(path)) : path;

/** `gone`: the index has it as deleted already. */
export type Change = { path: string; staged: boolean; gone: boolean };

/** The files with uncommitted changes, new ones included, by their path from the checkout's top. */
export function changes(top: string): Change[] {
  const fields = ask(["status", "--porcelain=v1", "-z", "--untracked-files=all"], top).split("\0");
  const found: Change[] = [];
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i] ?? "";
    if (!field) continue;
    const state = field.slice(0, 2);
    const staged = state[0] !== " " && state[0] !== "?";
    found.push({ path: field.slice(3), staged, gone: state === "D " });
    // A rename or copy has its old path in the next field; only a rename changes that file.
    if (/[RC]/.test(state)) {
      const old = fields[++i];
      if (old && state.includes("R")) found.push({ path: old, staged, gone: staged });
    }
  }
  return found;
}

/** Their paths alone. */
export const uncommitted = (top: string): string[] => changes(top).map(({ path }) => path);
