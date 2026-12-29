import { originsOf } from "../branches/branch.ts";
import type { CodeHost, Pull, Squash } from "../hosts/types.ts";
import { ask, git, Refused } from "../shell.ts";

/** What a pull request adds to its base, both fetched. */
export const rangeOf = ({ base, head }: Pull): string => `${originsOf(base)}..${head}`;

/** What a format gives of a range's commits, a line each, newest commit first. */
function said(cwd: string, range: string, format: string): string[] {
  // Each starts on a line of its own, so a commit that says nothing still counts as one.
  const out = ask(["log", "--no-merges", `--format=%n${format}`, range], cwd);
  if (!out) throw new Refused("nothing to merge: its base has all its commits");
  return out.split("\n");
}

/** Each `- ` point of a range's commits, once and whole, newest commit first: the whys to pick a squash's from. */
export function bulletsOf(cwd: string, range: string): string[] {
  const bullets: string[] = [];
  let isIn = false;
  for (const line of said(cwd, range, "%b")) {
    if (line.startsWith("- ")) bullets.push(line.trimEnd());
    // It goes on until a blank line, a point under it or a trailer, which is never set in.
    else if (isIn && /^(?:\s+(?![-*+] )|(?![-*+] |[A-Z][\w-]*: |BREAKING CHANGE: ))\S/.test(line))
      bullets.push(`${bullets.pop()} ${line.trim()}`);
    else isIn = false;
    isIn ||= line.startsWith("- ");
  }
  return [...new Set(bullets)];
}

/** The message a pull request is squashed into: its title, the whys picked, then everyone its commits credit, once. */
export function squashOf(cwd: string, code: CodeHost, pull: Pull, why: string[]): Squash {
  const onto = originsOf(pull.base);
  const credits = creditsOf(cwd, code.me(), pull);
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
 * A Co-Authored-By line for each co-author the commits name, then each other author, newest first, and never the pull
 * request's own, whom the host credits. A model is known by its name alone, since a line may add its effort or its
 * context size, and all models may share one no-reply address; a person by their email, you by either of yours.
 */
function creditsOf(cwd: string, me: string, pull: Pull): string[] {
  const own = git(["config", "user.email"], cwd).out.trim().toLowerCase();
  // The address a host gives a commit made on its pages: 12+dana@users.noreply.github.com.
  const isOf = (login: string, email: string) =>
    email.replace(/^\d+[+-]/, "").startsWith(`${login.toLowerCase()}@users.noreply.`);
  const people = ["%(trailers:key=Co-Authored-By,valueonly,unfold)", "%an <%ae>"].flatMap((format) =>
    said(cwd, rangeOf(pull), format).filter(Boolean),
  );
  const found = new Map<string, string>();
  for (const who of people) {
    const email = /<([^>]*)>/.exec(who)?.[1]?.toLowerCase() ?? "";
    const isYou = email !== "" && (email === own || isOf(me, email));
    if (pull.mine ? isYou : isOf(pull.author, email)) continue;
    const isModel = !email || email.startsWith("noreply@");
    const key = isYou ? "you" : isModel ? `model ${who.replace(/ [(<].*$/, "")}` : email;
    if (!found.has(key)) found.set(key, `Co-Authored-By: ${who}`);
  }
  return [...found.values()];
}
