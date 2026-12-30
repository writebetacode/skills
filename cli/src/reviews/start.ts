import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { fetchBranch } from "../branches/branch.ts";
import { addCopy } from "../branches/copy.ts";
import { ask, originsOf, topOf } from "../git.ts";
import { hostFor, isSame, linked, pageOf, repoOf } from "../hosts/pick.ts";
import { pullOf } from "../pulls/pull.ts";
import { checkoutFor, defaultBranch, relatedRepos, specFolders } from "../repo/repo.ts";
import { attempt, isFolder, PLUGIN, Refused } from "../shell.ts";
import { readNote } from "../vault/files.ts";
import { findNotes } from "../vault/find.ts";
import { recordsFolder } from "../vault/hub.ts";
import { moveNote, newNote, setProperty } from "../vault/note.ts";
import { sectionIn, vaultOrRefuse } from "../vault/root.ts";
import { localDiff } from "./diff.ts";
import { fetched, fileReview, linkTo } from "./file.ts";

/**
 * Sets a pull request's review up, or says there's none to do. One that's merged or closed has its review filed away. Any
 * other gets its review's file, made or brought back when it isn't there, its code checked out in the review's own copy,
 * and the drafter's brief, unless the last review was of the same commit. Run anywhere, given a link: in that repo's
 * checkout, which it names.
 */
export function startReview(from: string, given?: string): string {
  const cwd = checkoutOf(from, given);
  const active = join(recordsFolder(cwd, "reviews", false), "active");
  const found = pullOf(cwd, given);
  const { name, number, state, branch } = found.pull;
  const id = `${basename(join(active, ".."))}-${number}`;
  const at = (folder: string) => join(active, "..", folder, `${id}.md`);
  const filed = [at("merged"), at("closed")].find((path) => existsSync(path));
  if (state !== "open") {
    if (existsSync(at("active"))) return `${name} is ${state}\n${fileReview(cwd, at("active"), state)}`;
    return `${name} is ${state}, ${filed ? `its review filed already: ${filed}` : "and has no review to file"}`;
  }

  const { head, base, copy, link } = fetched(cwd, found);
  const file = () => {
    if (existsSync(at("active"))) return at("active");
    if (!filed) return newNote(cwd, "review", id, active);
    return setProperty(cwd, moveNote(cwd, filed, active), "status", ["active"]);
  };
  const review = file();
  const plan = planOf(branch);
  const [last] = readNote(review).properties.reviewed_at ?? [];
  return [
    ...(cwd === from ? [] : [`checkout: ${cwd}, where every \`wbc\` command for this review runs`]),
    `file: ${review}`,
    ...(plan ? [`plan: ${plan}`] : []),
    `head: ${head}`,
    `code: ${copy}`,
    "",
    ...(last === head
      ? [`nothing new since the last review, of ${head}`]
      : briefOf(cwd, copy, [`Diff: \`git diff ${base}\` in it`], {
          link,
          last: last ? [`Commit last reviewed: ${last}`] : [],
        })),
  ].join("\n");
}

/** Sets a review of local work up: what it's to read, as `localDiff` finds it, in the drafter's brief. */
export function startLocal(cwd: string, base?: string): string {
  const { from, file, isEmpty } = localDiff(cwd, base);
  if (isEmpty) throw new Refused(`nothing to review: there are no changes since ${from}`);
  return briefOf(cwd, topOf(cwd), [`Base: ${from}, and all that changed since is in ${file}`]).join("\n");
}

/** Where a pull request's repo is checked out: here, or for a link to another's, wherever setup says that one is. */
function checkoutOf(cwd: string, given?: string): string {
  const link = given === undefined ? undefined : linked(given);
  if (!given || !link || isSame(link.repo, repoOf(cwd))) return cwd;
  const checkout = checkoutFor(given, cwd);
  if (!checkout)
    throw new Refused(`no checkout here or in ## Related repos has ${given}: ask where it is, then run this there`);
  return checkout.path;
}

/** The plan a branch is one of, by the list in its note: of several, the one that's active. */
function planOf(branch: string): string | undefined {
  // As `noteOrder` writes it. After a "from" it's only what another plan's branch comes off.
  const own = `\`${branch}\` from \``;
  const plans = findNotes(vaultOrRefuse(), { names: [], type: "plan" }).filter(({ path }) =>
    sectionIn(path, "Branches")?.some((line) => line.includes(own)),
  );
  const [plan, other] = plans.length > 1 ? plans.filter(({ status }) => status === "active") : plans;
  return other ? undefined : plan?.path;
}

/**
 * What the agent that drafts a review is handed, as paths, with a throwaway copy of the code it reads made for it where
 * git can make one.
 * `link`: the form of one to the code reviewed, where the review is to link any.
 */
function briefOf(cwd: string, code: string, diff: string[], { link, last }: { link?: string; last?: string[] } = {}) {
  const specs = specFolders(code);
  const related = relatedRepos(cwd).map(({ name, path, how }) => {
    const said = `  - ${name} (${path})${how ? `: ${how.replace(/\.$/, "")}` : ""}.`;
    if (!isFolder(path)) return `${said} No checkout there`;
    const { got, refused } = attempt(() => latest(path));
    if (!got) return `${said} Not fetched: ${refused?.message.split("\n")[0]}`;
    return link ? `${said} Permalink: ${got}` : said;
  });
  // A sandbox can keep git from making one, which is no reason for no review.
  const { got: scratch, refused } = attempt(() => addCopy(code, true));
  return [
    "The drafter's brief, to hand on word for word:",
    "",
    ...[
      `Follow: ${join(PLUGIN, "skills/review/rules.md")}`,
      `Checkout: ${code}`,
      ...diff,
      scratch
        ? `Throwaway copy, which holds the change, to run things in: ${scratch}`
        : `Throwaway copy: none (${refused?.message.split("\n")[0]}). Copy what you run things on to a temp folder`,
      ...(specs.length ? [`Specs, in it: ${specs.join(", ")}`] : []),
      `Rules for a spec the change adds or edits: ${join(PLUGIN, "skills/plan/spec-file.md")}`,
      ...(link ? [`Permalink: ${link}`] : []),
      ...(last ?? []),
      ...(related.length ? [`Related repos, fetched:\n${related.join("\n")}`] : []),
    ].map((line) => `- ${line}`),
  ];
}

/** Fetches a repo's default branch, and gives the form of a link to lines of a file as they are there now. */
function latest(checkout: string): string {
  const main = defaultBranch(checkout);
  const { code, err } = fetchBranch(checkout, main);
  if (code) throw new Refused(err.trim());
  const repo = repoOf(checkout);
  const head = ask(["rev-parse", originsOf(main)], checkout);
  return linkTo(hostFor(repo, checkout), { url: pageOf(repo), head });
}
