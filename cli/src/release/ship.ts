import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pruneBranches } from "../branches/branch.ts";
import { commitNamed } from "../commits/asked.ts";
import { format } from "../commits/message.ts";
import { ask, branchHere, git, headOf, topOf } from "../git.ts";
import { merged, openPull, pullChecks } from "../pulls/pull.ts";
import { attempt, type Caller, quote, Refused, tempFolder } from "../shell.ts";
import { BRANCH, FILE, publishRelease, sectionOf, tagRelease, versionIn } from "./release.ts";

/** `changes`: the pull request's list of them, unless `bodyFile` holds the whole of its description. */
export type Shipping = { changes: string[]; bodyFile?: string; model: string; effort?: string; files: string[] };

/** What a host says when a repo takes no merge commits, so its release goes in squashed. */
const ONLY_SQUASHES = /merge commits are not allowed/i;

/**
 * Ships a drafted release: commits it, opens its pull request, waits for the checks, merges, tags the commit it merged
 * as, publishes it and clears up its branch. A step that fails ends it there, with the commands still to run.
 */
export function shipRelease({ cwd, wbc }: Caller, given: string, shipping: Shipping): string {
  const version = versionIn(given);
  const { changes, bodyFile, files, ...credit } = shipping;
  const top = topOf(cwd);
  const branch = `${BRANCH}${version}`;
  const now = branchHere(cwd);
  if (now !== branch)
    throw new Refused(
      `not on ${branch}, but ${now || "on no branch"}: \`wbc release draft\` makes it, with what goes in the release`,
    );
  const { subject: title, text } = format({ message: `chore(release): v${version}`, why: [], ...credit }, top);
  const file = bodyFile ?? describe(readFileSync(join(top, FILE), "utf8"), version, changes, files);

  commitNamed(files, cwd, text, top);
  const said = [`committed ${ask(["rev-parse", "--short", "HEAD"], top)}: ${title}`];

  let url = "";
  let as: string | undefined;
  let how = " --merge-commit";
  const its = () => (url ? ` ${url}` : "");
  // Each with the commands that stand for it, by what's known when they're asked for.
  const steps: { run: () => string; by: () => string[] }[] = [
    {
      run: () => {
        const { code, err } = git(["push", "-q", "--no-follow-tags", "-u", "origin", headOf(branch)], top);
        if (code) throw new Refused(`couldn't push ${branch} to origin: ${err.trim()}`);
        return `pushed ${branch}`;
      },
      by: () => [`git push --no-follow-tags -u origin ${quote(branch)}`],
    },
    {
      run: () => {
        const opened = openPull(top, { title, file, draft: false });
        [url = ""] = /https?:\/\/\S+/.exec(opened) ?? [];
        return `opened ${opened}`;
      },
      by: () => [`${quote(wbc)} pr open --title ${quote(title)} --body-file ${quote(file)}`],
    },
    {
      run: () => {
        pullChecks(top, url, true);
        const { got, refused } = attempt(() => merged(top, url, [], true));
        if (refused && !ONLY_SQUASHES.test(refused.message)) throw refused;
        if (refused) how = "";
        const done = got ?? merged(top, url, [], false);
        as = done.as;
        return done.said;
      },
      by: () => [`${quote(wbc)} pr checks${its()} --wait`, `${quote(wbc)} pr merge${its()}${how}`],
    },
    {
      run: () => {
        if (!as) throw new Refused(`${url} is merged, and the host didn't say as which commit`);
        return tagRelease(top, version, as);
      },
      by: () => [`${quote(wbc)} release tag ${version} ${as ?? "<the commit it merged as>"}`],
    },
    { run: () => publishRelease(top, version), by: () => [`${quote(wbc)} release publish ${version}`] },
    // Last, since a branch left behind is no reason to stop a release halfway.
    { run: () => pruneBranches(top, [branch]), by: () => [`${quote(wbc)} branch prune ${quote(branch)}`] },
  ];
  for (const [i, { run }] of steps.entries()) {
    const { got, refused } = attempt(run);
    if (refused) {
      const left = [`cd ${quote(top)}`, ...steps.slice(i).flatMap(({ by }) => by())];
      throw new Refused(
        `${refused.message}\n\nDone before that:\n${said.join("\n")}\n\nTell the user, and stop. Once what stopped it is put right, what's left, in order:\n\n${left.join("\n")}`,
      );
    }
    said.push(got);
  }
  return said.join("\n");
}

/** A file holding the release's pull request's description: its theme and link, and the changes as given. */
function describe(changelog: string, version: string, changes: string[], files: string[]): string {
  const [summary = ""] = sectionOf(changelog, version).split(/\n+### /, 1);
  if (!summary) throw new Refused(`${FILE} has no section for ${version}: \`wbc release draft\` writes it`);
  const lines = changes.map((change) => {
    const [, names = "", what = ""] = /^([^:]+): (.+)$/s.exec(change) ?? [];
    const named = names.split(/, */).map((name) => (files.includes(name) ? `\`${name}\`` : name));
    return what ? `- ${named.join(", ")}: ${what}` : `- ${change}`;
  });
  const file = join(tempFolder("wbc-release-"), "body.md");
  const body = ["## Tickets", "- N/A", "## Summary", summary, "## Changes", lines.join("\n")];
  writeFileSync(file, `${body.join("\n\n")}\n`);
  return file;
}
