import { type ParseArgsConfig, parseArgs } from "node:util";
import type { Caller } from "./shell.ts";

export class UsageError extends Error {}

type Options = NonNullable<ParseArgsConfig["options"]>;
type Values<T extends Options> = ReturnType<typeof parseArgs<{ options: T }>>["values"];

/** What a command was given: its words, its options, and the files after `--`. */
export type Given<T extends Options = Options> = { words: string[]; flags: Values<T>; files: string[] };

export type Command = {
  /** Its usage lines, each without the leading `wbc`. */
  usage: string[];
  options: Options;
  read: (args: string[]) => Given;
  run: (caller: Caller, given: Given) => string;
};

type Shape<T extends Options> = {
  usage: string | string[];
  options?: T;
  /** The most words it takes; none when left out. */
  most?: number;
  /** The fewest. */
  least?: number;
  /** Whether it takes files after `--`, so a word is never taken for one. */
  files?: boolean;
  run: (caller: Caller, given: Given<T>) => string;
};

/** A command, its options typed for the code that runs it and no one else. */
export function command<const T extends Options = Record<never, never>>(shape: Shape<T>): Command {
  const { usage, options = {} as T, most = 0, least = 0, files = false, run } = shape;
  const read = (args: string[]): Given<T> => {
    const split = args.indexOf("--");
    if (split >= 0 && !files) throw new UsageError("this one takes no files after --");
    const own = split < 0 ? args : args.slice(0, split);
    const { values, positionals } = attempt(() =>
      parseArgs({ args: own, options, allowPositionals: true, strict: true }),
    );
    if (positionals.length > most) throw new UsageError(`one thing too many: ${positionals.slice(most).join(" ")}`);
    if (positionals.length < least) throw new UsageError("something it needs is missing");
    return { words: positionals, flags: values as Values<T>, files: split < 0 ? [] : args.slice(split + 1) };
  };
  const lines = typeof usage === "string" ? [usage] : usage;
  return { usage: lines, options, read: read as Command["read"], run: run as Command["run"] };
}

/** An option given any number of times, one given once, and one that's there or not. */
export const many = { type: "string", multiple: true, default: [] as string[] } as const;
export const text = { type: "string" } as const;
export const flag = { type: "boolean", default: false } as const;

function attempt<T>(parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}
