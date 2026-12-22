import type { Pull, Squash } from "../hosts/types.ts";
import { ask, git, Refused } from "../shell.ts";

/** What a pull request adds to its base, both fetched. */
export const rangeOf = ({ base, head }: Pull): string => `refs/remotes/origin/${base}..${head}`;

/** Each `- ` line of a range's commits, once, newest commit first: the whys to pick a squash's from. */
export function bulletsOf(cwd: string, range: string): string[] {
  const lines = commitsIn(cwd, range).flatMap((commit) => ask(["log", "-1", "--format=%b", commit], cwd).split("\n"));
  return [...new Set(lines.filter((line) => line.startsWith("- ")).map((line) => line.trimEnd()))];
}

function commitsIn(cwd: string, range: string): string[] {
  const commits = ask(["rev-list", "--no-merges", range], cwd).split("\n").filter(Boolean);
  if (!commits.length) throw new Refused("nothing to merge: its base has all its commits");
  return commits;
}

/** The message a pull request is squashed into: its title, the whys picked, then everyone its commits credit, once. */
export function squashOf(cwd: string, pull: Pull, why: string[]): Squash {
  const onto = `refs/remotes/origin/${pull.base}`;
  const credits = creditsOf(cwd, commitsIn(cwd, rangeOf(pull)));
  const bullets = why.filter((line) => line.trim()).map((line) => `- ${line.trim().replace(/^- /, "")}`);
  // The (#12) ending is GitHub's own habit: added where the base's history has it, on half its last 20 or more.
  const past = ask(["log", "--first-parent", "-20", "--format=%s", onto], cwd).split("\n");
  const ending = ` (${pull.name})`;
  const isUsual = past.filter((subject) => /\(#\d+\)$/.test(subject)).length * 2 >= past.length;
  const subject =
    isUsual && pull.name.startsWith("#") && !pull.title.endsWith(ending) ? pull.title + ending : pull.title;
  return { subject, body: [bullets.join("\n"), credits.join("\n")].filter(Boolean).join("\n\n") };
}

/**
 * A Co-Authored-By line for each co-author the commits name, then each other author, newest first, and never you, whose
 * pull request it is. A model is known by its name alone, since a line may add its effort or its context size, and all
 * models may share one no-reply address; a person by their email.
 */
function creditsOf(cwd: string, commits: string[]): string[] {
  const me = git(["config", "user.email"], cwd).out.trim().toLowerCase();
  const show = (format: string) =>
    commits.flatMap((commit) => ask(["log", "-1", `--format=${format}`, commit], cwd).split("\n")).filter(Boolean);
  const people = [...show("%(trailers:key=Co-Authored-By,valueonly,unfold)"), ...show("%an <%ae>")];
  const found = new Map<string, string>();
  for (const who of people) {
    const email = /<([^>]*)>/.exec(who)?.[1]?.toLowerCase() ?? "";
    if (email && email === me) continue;
    const key = !email || email.startsWith("noreply@") ? `model ${who.replace(/ [(<].*$/, "")}` : email;
    if (!found.has(key)) found.set(key, `Co-Authored-By: ${who}`);
  }
  return [...found.values()];
}
