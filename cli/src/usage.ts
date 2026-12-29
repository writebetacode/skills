// biome-ignore-all lint/nursery/noUnsafeTypeAssertion: what a command takes is typed from its own table, which only this file sees whole.
import { type ParseArgsConfig, parseArgs } from "node:util";
import { type Caller, wordsOf } from "./shell.ts";

export class UsageError extends Error {}

type Options = NonNullable<ParseArgsConfig["options"]>;
type Values<T extends Options> = ReturnType<typeof parseArgs<{ options: T }>>["values"];

/** What a command was given: its words, its options, and the files after `--`. */
export type Given<T extends Options = Options> = { words: string[]; flags: Values<T>; files: string[] };

export type Command = {
  /** Its usage lines, each without the leading `wbc`. */
  usage: string[];
  options: Options;
  /** Whether it can change something on a host or a tracker, where other people see it. */
  sends: boolean;
  /** Whether work often ends on it, so a report to the user comes next. */
  ends: boolean;
  read: (args: string[]) => Given;
  run: (caller: Caller, given: Given) => string;
};

type Shape<T extends Options, N extends keyof T> = {
  usage: string | string[];
  options?: T;
  /** The options it can't do without. */
  needs?: N[];
  /** The fewest words it takes; none when left out. */
  least?: number;
  /** The most, where that's more. */
  most?: number;
  /** Whether it takes files after `--`, so a word is never taken for one. */
  files?: boolean;
  sends?: boolean;
  ends?: boolean;
  run: (caller: Caller, given: Given<T> & { flags: Record<N, string> }) => string;
};

/** Text that only starts like an option, as a line of a list does ("- One"), and the mark it's read past Node by. */
const NOT_AN_OPTION = /^-(?!-?[A-Za-z][\w-]*(?:=|$))/;
const WORD = "\0";
function plain<T>(value: T): T {
  if (Array.isArray(value)) return value.map(plain) as T;
  return (typeof value === "string" ? value.replace(WORD, "") : value) as T;
}

/** A command, its options typed for the code that runs it and no one else. */
export function command<const T extends Options = Record<never, never>, const N extends keyof T = never>(
  shape: Shape<T, N>,
): Command {
  const { usage, options = {} as T, needs = [], least = 0, most = least } = shape;
  const { files = false, sends = false, ends = false, run } = shape;
  const lines = [usage].flat();
  const read = (args: string[]): Given<T> => {
    const split = args.indexOf("--");
    if (split >= 0 && !files) throw new UsageError("this one takes no files after --");
    const own = (split < 0 ? args : args.slice(0, split)).map((arg) => (NOT_AN_OPTION.test(arg) ? WORD + arg : arg));
    const { values, positionals } = parsed(own, options);
    const words = positionals.map(plain);
    if (words.length > most) throw new UsageError(`one thing too many: ${words.slice(most).join(" ")}`);
    if (words.length < least) throw new UsageError("something it needs is missing");
    const flags = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, plain(value)]));
    if (needs.some((name) => !flags[name as string])) {
      const [called] = /^[a-z]+(?: [a-z][a-z-]*)*/.exec(lines[0] ?? "") ?? [];
      throw new UsageError(`\`wbc ${called}\` needs a ${needs.map((name) => `--${String(name)}`).join(" and a ")}`);
    }
    return { words, flags: flags as Values<T>, files: split < 0 ? [] : args.slice(split + 1) };
  };
  return { usage: lines, options, sends, ends, read: read as Command["read"], run: run as Command["run"] };
}

/**
 * `voice`'s rule on labels, said again where a report is about to be written: `voice` loads once, early, and by then its
 * rules are too far back to hold. Kept short, since its own longer paragraph held less well here.
 */
export const REPORT =
  "Your reply to the user: per the `voice` skill's rules, prose, no bold label opening a bullet or paragraph.";

/** An option given any number of times, one given once, and one that's there or not. */
export const many = { type: "string", multiple: true, default: [] as string[] } as const;
export const text = { type: "string" } as const;
export const flag = { type: "boolean", default: false } as const;

function parsed<T extends Options>(args: string[], options: T) {
  try {
    return parseArgs({ args, options, allowPositionals: true, strict: true });
  } catch (error) {
    throw new UsageError(wordsOf(error));
  }
}
