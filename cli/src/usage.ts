import { parseArgs } from "node:util";

export const USAGE = `usage: wbc next [<plan>]
       wbc start <plan> (--check '<command>'… | --no-checks)
       wbc start <type>/[<ticket>-]<name> --criterion '<what's true once it's done>'… (--check '<command>'… | --no-checks)
       wbc done '<type>[!]: <Summary>' [--why '<why>']… --model '<name>' [--effort <level>] -- <file>…
       wbc done --no-changes
       wbc --version`;

export class UsageError extends Error {}

export type Request =
  | { command: "version" }
  | { command: "next"; plan: string | undefined }
  | { command: "start"; what: string; checks: string[]; criteria: string[] }
  | { command: "done"; changes: false }
  | { command: "done"; changes: true; message: string; why: string[]; model: string; effort?: string; files: string[] };

const many = { type: "string", multiple: true, default: [] as string[] } as const;

/** What a command line asks for. Throws a UsageError that says what's wrong with it. */
export function parse(args: string[]): Request {
  const [command, ...rest] = args;
  // Files come after `--`, so a message is never taken for one.
  const split = rest.indexOf("--");
  const own = split < 0 ? rest : rest.slice(0, split);
  const files = split < 0 ? [] : rest.slice(split + 1);
  if (command !== "done" && split >= 0) throw new UsageError("only `wbc done` takes files after --");
  const flag = { type: "boolean", default: false } as const;
  switch (command) {
    case "--version":
      options(own, {}, 0);
      return { command: "version" };
    case "next":
      return { command, plan: options(own, {}, 1).positionals[0] };
    case "start": {
      const { values, positionals } = options(own, { check: many, criterion: many, "no-checks": flag }, 1);
      const what = positionals[0];
      if (!what) throw new UsageError("`wbc start` needs a plan, or a branch for a request with no plan");
      if (values["no-checks"] && values.check.length) throw new UsageError("--no-checks goes with no --check");
      if (!values["no-checks"] && !values.check.length)
        throw new UsageError(
          "`wbc start` needs a --check for each of the repo's checks, or --no-checks if it has none",
        );
      return { command, what, checks: values.check, criteria: values.criterion };
    }
    case "done": {
      const text = { type: "string" } as const;
      const { values, positionals } = options(own, { why: many, model: text, effort: text, "no-changes": flag }, 1);
      const message = positionals[0];
      if (values["no-changes"]) {
        if (message || files.length) throw new UsageError("--no-changes goes with no message and no files");
        return { command, changes: false };
      }
      if (!message) throw new UsageError("`wbc done` needs the commit's subject");
      if (!values.model) throw new UsageError("`wbc done` needs --model, the name of the model doing the work");
      if (!files.length) throw new UsageError("`wbc done` needs the files to commit, after --");
      const { why, model, effort } = values;
      return { command, changes: true, message, why, model, files, ...(effort ? { effort } : {}) };
    }
    case undefined:
      throw new UsageError("say what to do");
    default:
      throw new UsageError(`there's no \`wbc ${command}\``);
  }
}

type Options = NonNullable<NonNullable<Parameters<typeof parseArgs>[0]>["options"]>;

function options<const T extends Options>(args: string[], options: T, most: number) {
  const parsed = attempt(() => parseArgs({ args, options, allowPositionals: true, strict: true }));
  if (parsed.positionals.length > most) {
    throw new UsageError(`one thing too many: ${parsed.positionals.slice(most).join(" ")}`);
  }
  return parsed;
}

function attempt<T>(parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}
