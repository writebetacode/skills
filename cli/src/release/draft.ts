import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { newBranch, wayBack } from "../branches/branch.ts";
import { git, topOf, uncommitted } from "../git.ts";
import { lintFiles } from "../repo/lint.ts";
import { type Caller, quote, Refused, writeWhole } from "../shell.ts";
import { BRANCH, FILE, nextRelease, refuseTheme, versionIn, writeChangelog } from "./release.ts";
import { mayHoldVersion, NO_FILES, setVersion } from "./version-files.ts";

/**
 * Drafts a release on a branch of its own: its section of the changelog and every version file, none of it committed.
 * Refused, it leaves the checkout as it was, so it can be run again. Its last line ships it.
 */
export function draftRelease({ cwd, wbc }: Caller, given: string, theme: string): string {
  const version = versionIn(given);
  refuseTheme(theme);
  const top = topOf(cwd);
  const theirs = uncommitted(top).filter((path) => path === FILE || mayHoldVersion(path));
  if (theirs.length)
    throw new Refused(`${theirs.join(", ")}: uncommitted changes the release would take in: commit or undo them first`);
  // Asked first, though the changelog asks again once the branch is there: most of what stops a release does it here.
  nextRelease(cwd, version);

  const branch = `${BRANCH}${version}`;
  const back = wayBack(top);
  const from = newBranch(cwd, branch);
  const log = join(top, FILE);
  const before = existsSync(log) ? readFileSync(log, "utf8") : undefined;
  try {
    const changelog = writeChangelog(cwd, version, theme);
    const { files, checks } = setVersion(cwd, version);
    const left = lintFiles(top, [changelog]).map((line) => `lint: ${line}`);
    const own = [changelog, ...files];
    const ship = `release ship ${version} --change '<file>: <what changed>' --model '<your model>' --effort '<level>' -- ${own.map(quote).join(" ")}`;
    return [
      `${branch}, from ${from}`,
      ...own,
      ...(files.length ? [] : [NO_FILES]),
      ...[...checks, ...left],
      "",
      `Each \`check:\` line that states this project's version → change it, then \`wbc lint\` on an \`.md\` one; each \`lint:\` line → fix it. Each other file you changed goes at the end of the command below. A \`--change\` for each file, or group of files, in your words: they're the pull request's list of changes. No effort known → drop \`--effort\`. Then, in the background until it exits:`,
      "",
      `cd ${quote(top)} && ${quote(wbc)} ${ship}`,
    ].join("\n");
  } catch (error) {
    if (before === undefined) rmSync(log, { force: true });
    else writeWhole(log, before);
    // The version files are set last, all or none.
    if (back()) git(["branch", "-q", "-D", branch], top);
    throw error;
  }
}
