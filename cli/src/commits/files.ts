import { relative, resolve } from "node:path";
import { type Change, changes } from "../git.ts";
import { filePlace, Refused } from "../shell.ts";

/**
 * The changes to commit: the files named, from `cwd`, and any at `also`, a path from the top. Another file staged is
 * refused, since a commit would take it in.
 */
export function changesNamed(files: string[], cwd: string, top: string, also: string[] = []): Change[] {
  const all = changes(top);
  const paths = files.map((file) => fromTop(resolve(cwd, file), top));
  const wrong = paths.flatMap((path, i) => (all.some((change) => change.path === path) ? [] : [files[i]]));
  if (wrong.length) {
    const have = all.map(({ path }) => path).join(", ") || "none";
    throw new Refused(`${wrong.join(", ")}: no change there to commit. Name files, not folders. Changed: ${have}`);
  }
  const wanted = all.filter(({ path }) => paths.includes(path) || also.includes(path));
  const others = all.filter((change) => change.staged && !wanted.includes(change));
  if (others.length) {
    const list = others.map(({ path }) => path).join(", ");
    throw new Refused(
      `${list}: staged already, and not named. This task's → name it too; else \`git restore --staged\` it.`,
    );
  }
  return wanted;
}

/** A file's path from the checkout's top, as git names it, a link on the way there followed. */
export function fromTop(path: string, top: string): string {
  const direct = relative(top, path);
  return direct.startsWith("..") ? relative(top, filePlace(path)) : direct;
}
