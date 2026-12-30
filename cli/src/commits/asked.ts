import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ask, changes, topOf, uncommitted } from "../git.ts";
import { type Caller, Refused } from "../shell.ts";
import { attempt, commit } from "./commit.ts";
import { changesNamed } from "./files.ts";
import { format, type Message } from "./message.ts";

/** The commit the user, or a skill, asked for: what they staged, exactly as it is, else the files named. */
export function commitAsked({ cwd }: Caller, files: string[], message: Message): string {
  const top = topOf(cwd);
  const all = changes(top);
  const staged = all.filter((change) => change.staged);
  const list = (some: { path: string }[]) => some.map(({ path }) => path).join(", ");
  if (staged.length && files.length)
    throw new Refused(
      `Nothing committed: ${list(staged)}, staged already, so that alone is what to commit: the same command, naming no files.`,
    );
  if (!all.length) throw new Refused("Nothing committed: nothing here has changed.");
  if (!staged.length && !files.length)
    throw new Refused(
      `Nothing committed: nothing is staged, so name the files to commit, after --. Changed: ${list(all)}`,
    );
  const { subject, text } = format(message, top);
  if (staged.length) commitStaged(text, top);
  else commitNamed(files, cwd, text, top);
  const left = uncommitted(top);
  const said = `Committed ${ask(["rev-parse", "--short", "HEAD"], top)}: ${subject}`;
  return left.length ? `${said}\nStill uncommitted: ${left.join(", ")}` : said;
}

const TELL = "Show the user what it said, and stop. Never `--no-verify`.";

/** Commits the files named from `cwd`, and nothing else, or says what stopped it. */
export function commitNamed(files: string[], cwd: string, text: string, top: string): void {
  const refused = commit(changesNamed(files, cwd, top), text, top);
  if (refused)
    throw new Refused(
      `Nothing committed: git or a commit hook refused, any files it rewrote taken in and tried again already, and nothing is left staged. ${TELL}\n\n${refused}`,
    );
}

/** Commits the index as it stands. Never staged again after a hook: a file staged in part would gain what wasn't. */
function commitStaged(text: string, top: string): void {
  const before = contents(top);
  const { code, out, err } = attempt(text, top);
  if (!code) return;
  const rewritten = [...contents(top)].flatMap(([path, now]) => (before.get(path)?.equals(now) ? [] : path));
  const said = rewritten.length ? ` It rewrote ${rewritten.join(", ")}, not staged again: that's theirs to do.` : "";
  throw new Refused(`Nothing committed: git or a commit hook refused.${said} ${TELL}\n\n${`${out}${err}`.trim()}`);
}

/** What's in each changed file, by its path. */
const contents = (top: string): Map<string, Buffer> =>
  new Map(
    uncommitted(top).flatMap((path): [string, Buffer][] => {
      const file = join(top, path);
      return lstatSync(file, { throwIfNoEntry: false })?.isFile() ? [[path, readFileSync(file)]] : [];
    }),
  );
