import { ask, type Change, git } from "../git.ts";
import { PLAIN_DIFF } from "../patch.ts";

/** Commits what's staged. The text is UTF-8, which git would mark as whatever encoding the user has set. */
export const attempt = (text: string, top: string) =>
  git(["-c", "i18n.commitEncoding=UTF-8", "commit", "-q", "-F", "-"], top, { input: text });

/**
 * Commits the files named and nothing else. Files a hook rewrites are taken in and tried once more; refused again, they're
 * unstaged, and what git or the hook said is returned.
 */
export function commit(files: Change[], text: string, top: string): string | undefined {
  // What the index already has as deleted can't be added again.
  const paths = files.filter(({ gone }) => !gone).map(({ path }) => path);
  const stage = () => {
    if (paths.length) ask(["--literal-pathspecs", "add", "-A", "--", ...paths], top);
  };
  const rewritten = () =>
    git(["--literal-pathspecs", "diff", ...PLAIN_DIFF, "--quiet", "--", ...paths], top).code === 1;
  stage();
  let tried = attempt(text, top);
  if (tried.code && paths.length && rewritten()) {
    stage();
    tried = attempt(text, top);
  }
  if (!tried.code) return undefined;
  git(["--literal-pathspecs", "reset", "-q", "--", ...files.map(({ path }) => path)], top);
  return `${tried.out}${tried.err}`.trim();
}
