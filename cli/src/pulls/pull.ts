import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { fetchBranch, reach } from "../branches/branch.ts";
import { askEach, branchHere, git, hasBranch, hasCommit, headOf, originsOf, topOf } from "../git.ts";
import { hostFor, isSame, linked, placeOf, repoOf } from "../hosts/pick.ts";
import { UNANSWERED } from "../hosts/tool.ts";
import type { Checks, CodeHost, Edit, Names, Pull, Sought, Stacked, Tags } from "../hosts/types.ts";
import { branchTicket, defaultBranch, knownDefault } from "../repo/repo.ts";
import { attempt, type Caller, changed, keysOf, quote, Refused, run, tempFolder, textIn, triedTo } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { bulletsOf, rangeOf, squashOf } from "./squash.ts";

export type Found = { code: CodeHost; pull: Pull };

/** The branch checked out here, refused with none. */
function ownBranch(cwd: string): string {
  topOf(cwd);
  const branch = branchHere(cwd);
  if (!branch) throw new Refused("no branch is checked out here: name the pull request");
  return branch;
}

/** The host a pull request is on, and what it's called by there: a link says both, anything else is of this repo. */
function whose(cwd: string, given?: string): { code: CodeHost; ref: number | string } {
  const link = given === undefined ? undefined : linked(given);
  if (link) {
    if (link.kind !== "pull") throw new Refused(`${given} is an issue, not a pull request`);
    return { code: hostFor(link.repo, cwd), ref: link.number };
  }
  if (given && /^https?:/.test(given)) throw new Refused(`${given} isn't a link to a pull request`);
  const [, number] = /^[#!]?(\d+)$/.exec(given ?? "") ?? [];
  return { code: hostFor(repoOf(cwd), cwd), ref: number ? Number(number) : (given ?? ownBranch(cwd)) };
}

/** A pull request by number, link or branch, else the current branch's. */
export function pullOf(cwd: string, given?: string): Found {
  const { code, ref } = whose(cwd, given);
  const pull = code.pull(ref);
  if (!pull) throw new Refused(typeof ref === "number" ? `no pull request ${ref} there` : `no pull request for ${ref}`);
  return { code, pull };
}

/** The same, for what needs its commits: the checkout has to be of its repo. */
export function pullHere(cwd: string, given?: string): Found {
  const link = given === undefined ? undefined : linked(given);
  if (link && !isSame(link.repo, repoOf(cwd)))
    throw new Refused(
      `${given} is another repo's: run this in its checkout (\`wbc repo related --origin ${quote(given ?? "")}\` prints it)`,
    );
  return pullOf(cwd, given);
}

export function viewPull(cwd: string, given?: string): string {
  const { code, ref } = whose(cwd, given);
  const pull = code.pull(ref);
  if (!pull && typeof ref === "number") throw new Refused(`no pull request ${ref} there`);
  if (!pull) return "none";
  const state = pull.state === "merged" ? `merged${pull.mergedAs ? ` as ${pull.mergedAs}` : ""}` : pull.state;
  const lines = [
    `${pull.name} ${pull.title}`,
    `url: ${pull.url}`,
    `state: ${state}${pull.draft && pull.state === "open" ? ", a draft" : ""}`,
    `author: ${whoIs(pull)}`,
    `branch: ${pull.branch}`,
    `base: ${pull.base}`,
    `head: ${pull.head}`,
    `checks: ${pull.checks}`,
    `review: ${pull.review}`,
    ...named("reviewers", pull.reviewers),
    ...named("labels", pull.labels),
    ...named("assigned", pull.assignees),
    `conflicts: ${pull.conflicts}`,
    `tickets: ${ticketsOf(pull).join(" ") || "none"}`,
  ];
  return `${lines.join("\n")}${pull.body.trim() ? `\n\n${pull.body.replaceAll("\r\n", "\n").trimEnd()}` : ""}`;
}

/** How many a list shows. */
export const MOST = 20;
export const listing = (lines: string[], more: boolean) => {
  const cut = `there may be more: these are the first ${MOST}, so narrow it`;
  return lines.length ? [...lines, ...(more ? [cut] : [])].join("\n") : "none";
};

/** Pull requests of this repo, or of one that's named. */
export function findPulls(cwd: string, sought: Sought, where?: string): string {
  const place = where === undefined ? repoOf(cwd) : placeOf(cwd, where);
  if (place.host === "jira") throw new UsageError("pull requests are on GitHub and GitLab: --in takes a repo there");
  const { items, more } = hostFor(place, cwd).find(sought, MOST);
  const lines = items.map(({ name, title, state, draft, author, mine, url }) => {
    const words = [state, ...(draft ? ["a draft"] : []), mine ? "you" : author];
    return `${name} ${title} (${words.join(", ")}) ${url}`;
  });
  return listing(lines, more);
}

const named = (what: string, names: Names) =>
  names === "unknown" ? [`${what}: unknown`] : names.length ? [`${what}: ${names.join(", ")}`] : [];

export const whoIs = ({ author, mine }: { author: string; mine: boolean }) => (mine ? `you (${author})` : author);
/** What someone said, set in under a line saying who. */
export const inset = (text: string) =>
  text
    .trim()
    .replaceAll("\r\n", "\n")
    .replaceAll(/^(?=.)/gm, "  ");

/**
 * The tickets a pull request may belong to, each once: the issues its host has it closing, those its title then its
 * body names, then its branch's. All of them, since a word shaped like a key that isn't one (UTF-8, SHA-256) would
 * otherwise hide the real one. `#12` becomes that issue's link in its own repo, `acme/api#12` one in that repo; a key
 * like ABC-123 stays one.
 */
export function ticketsOf({
  url,
  title,
  body,
  branch,
  closes,
}: Pick<Pull, "url" | "title" | "body" | "branch" | "closes">): string[] {
  const named = (text: string) =>
    text.match(
      /https?:\/\/[^\s)\]>]+\/(?:issues|work_items)\/\d+|(?<![\w./:-])[\w.-]+(?:\/[\w.-]+)+#\d+(?!-?\w)|(?<![&\w])#\d+(?!-?\w)|\b[A-Z]{2,10}-\d+\b/g,
    ) ?? [];
  const issues = url.replace(/(?:pull|merge_requests)\/\d+$/, "issues/");
  const inRepo = (repo: string) => issues.replace(/^(https?:\/\/[^/]+\/).+?(\/-)?\/issues\/$/, `$1${repo}$2/issues/`);
  const found = [...closes, ...named(title), ...named(body), branchTicket(branch) ?? []].flat();
  return [
    ...new Set(
      found.map((ticket) => {
        const [, repo, number] = /^([^:]*)#(\d+)$/.exec(ticket) ?? [];
        return number ? (repo ? inRepo(repo) : issues) + number : ticket;
      }),
    ),
  ];
}

export const titles = (cwd: string): string => hostFor(repoOf(cwd), cwd).titles().join("\n");

const START = "<!-- pr-body:start -->";
const END = "<!-- pr-body:end -->";
const isMark = (line: string, mark: string) => line.replace(/\r$/, "") === mark;

/** What a skill wrote of a description, without the markers, which would nest. */
function sectionIn(cwd: string, file: string): string {
  const lines = textIn(cwd, file)
    .split("\n")
    .filter((line) => !isMark(line, START) && !isMark(line, END));
  return lines.join("\n").trim();
}

const marked = (section: string) => `${START}\n${section}\n${END}\n`;

/**
 * A description with what's between the markers replaced and every other character kept, since teammates and bots may
 * have written around it. With no markers, the section goes on top, in them.
 */
export function splice(current: string, section: string): string {
  const lines = current.split("\n");
  const starts = lines.flatMap((line, i) => (isMark(line, START) ? [i] : []));
  const ends = lines.flatMap((line, i) => (isMark(line, END) ? [i] : []));
  if (!starts.length && !ends.length) return marked(section) + (current ? `\n${current}` : "");
  const [start = -1] = starts;
  const [end = -1] = ends;
  if (starts.length !== 1 || ends.length !== 1 || end < start)
    throw new Refused(
      `the description's pr-body markers are broken (${starts.length} start, ${ends.length} end${end < start && end >= 0 ? ", the end first" : ""}): fix them by hand`,
    );
  // A description saved with Windows line endings keeps them.
  const brk = lines[start]?.endsWith("\r") ? "\r" : "";
  const own = section.split("\n").map((line) => line.replace(/\r$/, "") + brk);
  return [...lines.slice(0, start + 1), ...own, ...lines.slice(end)].join("\n");
}

type Opening = { title: string; file: string; base?: string | undefined; draft: boolean };

export function openPull(cwd: string, { title, file, base = defaultBranch(cwd), draft }: Opening): string {
  const code = hostFor(repoOf(cwd), cwd);
  const branch = ownBranch(cwd);
  if (branch === base) throw new Refused(`you're on ${base}: a pull request needs a branch of its own`);
  const section = sectionIn(cwd, file);
  const push = `push it first: git push -u origin ${quote(branch)}`;
  if (fetchBranch(cwd, branch).code) throw new Refused(`${branch} isn't on origin: ${push}`);
  const ahead = unpushed(cwd, branch, originsOf(branch));
  if (ahead.length) throw new Refused(`${ahead.length} commits here aren't on origin: ${push}\n${ahead.join("\n")}`);
  const there = code.pull(branch);
  if (there?.state === "open")
    throw new Refused(`${there.name} is open for ${branch} already: ${there.url}\n\`wbc pr edit\` changes it`);
  return code.open({ title, body: marked(section), base, branch, draft });
}

/** The commits a branch here has that another commit lacks, a line each. */
const unpushed = (cwd: string, branch: string, than: string) =>
  askEach(["log", "--oneline", `${than}..${headOf(branch)}`], cwd);

export type Editing = {
  title?: string | undefined;
  file?: string | undefined;
  base?: string | undefined;
  draft?: boolean | undefined;
  tags: Tags;
};

const TAGS: Record<keyof Tags, { what: string; isnt: (name: string) => string; still: (name: string) => string }> = {
  reviewers: {
    what: "its reviewers",
    isnt: (name) => `${name} isn't asked to review`,
    still: (name) => `${name} still is`,
  },
  labels: {
    what: "its labels",
    isnt: (name) => `label ${name} isn't on it`,
    still: (name) => `label ${name} still is`,
  },
  assignees: {
    what: "who it's assigned to",
    isnt: (name) => `${name} isn't assigned`,
    still: (name) => `${name} still is`,
  },
};
const KINDS = keysOf(TAGS);

/** What isn't as asked of who and what is on a pull request, read back: a host can take a list and keep part of it. */
function notAsAsked(pull: Pull | undefined, tags: Tags, unseen: string[]): string[] {
  return KINDS.flatMap((kind) => {
    const seen = (names: string[]) => names.filter((name) => !unseen.includes(name));
    const [on, off] = [seen(tags[kind].on), seen(tags[kind].off)];
    if (!on.length && !off.length) return [];
    const there = (kind === "reviewers" ? pull?.asked : pull?.[kind]) ?? "unknown";
    if (there === "unknown") return [`${TAGS[kind].what} couldn't be read back`];
    const has = (name: string) => there.some((each) => each.toLowerCase() === name.toLowerCase());
    return [...on.filter((name) => !has(name)).map(TAGS[kind].isnt), ...off.filter(has).map(TAGS[kind].still)];
  });
}

export function editPull(cwd: string, given: string | undefined, { title, file, base, draft, tags }: Editing): string {
  const { code, pull } = pullOf(cwd, given);
  const body = file === undefined ? undefined : splice(pull.body, sectionIn(cwd, file));
  const edit: Edit = changed({ title, body, base, draft }, pull);
  const words: Record<keyof Edit, string> = {
    title: "its title",
    body: "its description",
    base: `its base, now ${base}`,
    draft: draft ? "back to a draft" : "ready for review",
  };
  const edited = keysOf(edit).map((key) => words[key]);
  const tagged = KINDS.filter((kind) => tags[kind].on.length || tags[kind].off.length);
  if (!edited.length && !tagged.length) return `${pull.url}\nnothing to change: it says that already`;
  if (edited.length) code.edit(pull, edit);
  const said = (kinds: (keyof Tags)[]) =>
    `${pull.url}\nchanged: ${[...edited, ...kinds.map((kind) => TAGS[kind].what)].join(", ")}`;
  if (!tagged.length) return said([]);
  const login = (name: string) => (name === "me" ? code.me() : name.replace(/^@/, ""));
  const people = ({ on, off }: Tags["reviewers"]) => ({ on: on.map(login), off: off.map(login) });
  const asked: Tags = { labels: tags.labels, reviewers: people(tags.reviewers), assignees: people(tags.assignees) };
  const { got: done, refused } = attempt(() => code.tag(pull, asked));
  if (refused) throw new Refused(edited.length ? `${said([])}\nbut not the rest: ${refused.message}` : refused.message);
  const missed = notAsAsked(code.pull(pull.number), asked, done.unseen);
  if (missed.length) throw new Refused(`${pull.url}\nnot as asked, though the host took it: ${missed.join(", ")}`);
  return [said(tagged), ...done.also].join("\n");
}

/** Closes a pull request or opens it again, and says so only once it's read back. */
export function movePull(cwd: string, given: string | undefined, to: "open" | "closed"): string {
  const { code, pull } = pullOf(cwd, given);
  const { name, url, state, mergedAs } = pull;
  const goal = to === "closed" ? "closed" : "reopened";
  if (state === "merged")
    throw new Refused(`${name} is merged${mergedAs ? ` as ${mergedAs}` : ""}, so it can't be ${goal}: ${url}`);
  if (state === to) return `${name} is ${to} already: ${url}`;
  const refused = triedTo(() => code.move(pull, to));
  const now = code.pull(pull.number)?.state;
  if (now !== to) throw new Refused(`${name} not ${goal}: ${refused?.message ?? `it's still ${now ?? state}`}\n${url}`);
  return `${name} is ${to}: ${url}`;
}

/** Runs the failed checks again, and nothing else: a check that passes on another try can hide a real failure. */
export function rerunPull(cwd: string, given?: string): string {
  const { code, pull } = pullOf(cwd, given);
  const { standing, failed } = code.checks(pull);
  if (standing !== "fail") return `none of ${pull.name}'s checks failed: ${standing}`;
  const left = code.rerun(pull, failed);
  const why = left.map(({ job, why }) => `- ${job.name}: ${why}: ${job.url}`);
  const again = failed.filter((job) => !left.some((each) => each.job === job)).map(({ name }) => name);
  if (!again.length) throw new Refused(`nothing runs again:\n${why.join("\n")}`);
  return [
    `runs again: ${again.join(", ")}`,
    ...(why.length ? ["not run again:", ...why] : []),
    `\`wbc pr checks ${pull.number} --wait\` waits for ${again.length === 1 ? "it" : "them"}`,
  ].join("\n");
}

const MINUTES = 60;
/**
 * Where its checks stand; `wait`, once none is still running or one failed. None yet is asked once more, since a push's
 * take a moment to show up.
 */
function checksOf({ code, pull }: Found, cwd: string, wait: boolean): Checks {
  let checks = code.checks(pull);
  const later = () => {
    run("sleep", ["10"], cwd);
    checks = code.checks(pull);
  };
  if (wait && checks.standing === "none") later();
  for (let i = 0; wait && checks.standing === "pending" && i < MINUTES * 6; i++) later();
  return checks;
}

const said = ({ standing, failed }: Checks) =>
  [
    `checks: ${standing}`,
    ...failed.map(({ name, url, id }) => `- ${name}${id ? ` (job ${id})` : ", whose log isn't on the host"}: ${url}`),
  ].join("\n");

export const pullChecks = (cwd: string, given: string | undefined, wait: boolean): string =>
  said(checksOf(pullOf(cwd, given), cwd, wait));

/** The end of what a job said, and where all of it is. */
export function pullLog(cwd: string, given: string, job: string): string {
  const { code } = whose(cwd, given);
  const whole = stripVTControlCharacters(code.log(job));
  if (!whole.trim()) throw new Refused(`job ${job} left no log`);
  const file = join(tempFolder("wbc-log-"), `${job.replaceAll(/\W/g, "-")}.txt`);
  writeFileSync(file, whole);
  const lines = whole.trimEnd().split("\n");
  return `${lines.slice(-100).join("\n")}\n\nall ${lines.length} lines: ${file}`;
}

/**
 * Fetches a pull request's base and its commits, a fork's too, and says where the two parted: once it's merged, from
 * its base as it was, since the base now holds its commits.
 */
export function fetchPull(cwd: string, { code, pull }: Found): { base: string } {
  const { code: failed, err } = fetchBranch(cwd, pull.base);
  if (failed) throw new Refused(`couldn't fetch ${pull.base} from origin: ${err.trim()}`);
  const isHere = () => hasCommit(pull.head, cwd);
  for (const ref of [headOf(pull.branch), code.ref(pull.number)])
    if (!isHere()) reach(["fetch", "-q", "origin", ref], cwd);
  if (!isHere()) throw new Refused(`couldn't fetch ${pull.name}'s commit ${pull.head} from origin`);
  const { state, onto } = pull;
  const isThere = state === "merged" && onto && hasCommit(onto, cwd);
  const { code: none, out } = git(["merge-base", pull.head, isThere ? onto : originsOf(pull.base)], cwd);
  if (none) throw new Refused(`${pull.name} and origin/${pull.base} share no history`);
  return { base: out.trim() };
}

const numbered = (bullets: string[]) => bullets.map((line, i) => `${i + 1}. ${line.replace(/^- /, "")}`).join("\n");

/** The whys its commits give, by number, for a merge to pick from. */
export function pullBullets(cwd: string, given?: string): string {
  const found = pullHere(cwd, given);
  fetchPull(cwd, found);
  return numbered(bulletsOf(cwd, rangeOf(found.pull))) || "none";
}

/** The whys a squash gives: a number is that one of the commits' own, anything else is said as it is. */
function whysOf(bullets: string[], why: string[]): string[] {
  if (!why.length && bullets.length)
    throw new UsageError(
      `say what it's for: a --why for each of the most important of these, by its number, 5 at most:\n${numbered(bullets)}`,
    );
  return why.map((each) => {
    if (!/^\d+$/.test(each)) return each;
    const bullet = bullets[Number(each) - 1];
    if (!bullet) throw new UsageError(`--why ${each}: the commits give ${bullets.length}:\n${numbered(bullets)}`);
    return bullet;
  });
}

type Moved = {
  /** What moved, said on a line of its own; nothing when nothing did. */
  said: string[];
  /** Moves it all back, saying which it may not have. */
  putBack: () => string;
  /** How many stay, their branch being one the host won't delete. */
  staying: number;
};

/**
 * Moves what's stacked on a pull request onto its base, all of it or none: a host closes one whose base is deleted, and
 * may delete the branch itself the moment it merges, so this comes before. A branch it won't delete keeps its own.
 */
function moveStacked({ code, pull: { name, branch, base, fork } }: Found, isDefault: boolean): Moved {
  // A fork's branch isn't one here, though one here may have its name.
  const stacked = fork ? [] : code.stacked(branch);
  if (stacked.length && (isDefault || code.keeps(branch)))
    return { said: [], putBack: () => "", staying: stacked.length };
  const tried: Stacked[] = [];
  const putBack = () =>
    tried
      .filter((each) => triedTo(() => code.edit(each, { base: branch })))
      .map(
        ({ name: its, number }) =>
          `\n${its} may still be on ${base}, not ${branch}: \`wbc pr edit ${number} --base ${quote(branch)}\` puts it back`,
      )
      .join("");
  for (const each of stacked) {
    // Counted first, since one the host fails to answer about may have moved.
    tried.push(each);
    const refused = triedTo(() => code.edit(each, { base }));
    if (refused)
      throw new Refused(
        `${name} not merged: ${each.name} is stacked on it and couldn't be moved onto ${base}, and would close once ${branch} is deleted: ${each.url}\n${refused.message}${putBack()}`,
      );
  }
  const were = stacked.length === 1 ? "it was" : "they were";
  const list = stacked.map((each) => `${each.name} ${each.url}`).join(", ");
  return { said: list ? [`moved onto ${base}, since ${were} stacked on it: ${list}`] : [], putBack, staying: 0 };
}

/** Merges a pull request there and then, or says why it didn't, and how to clear up its branch here. */
export function mergePull({ wbc, cwd }: Caller, given: string | undefined, why: string[], keepsCommits: boolean) {
  const { said, branch } = merged(cwd, given, why, keepsCommits);
  const next = `next, its branch here: ${quote(wbc)} branch prune ${quote(branch ?? "")}`;
  return branch === undefined ? said : `${said}\n${next}`;
}

/** `as`: the commit it went in as, where the host says. `branch`: its own, when there's one here to clear up. */
type Merged = { said: string; as: string | undefined; branch: string | undefined };

/** Merges a pull request, its commits kept or squashed with these whys. */
export function merged(cwd: string, given: string | undefined, why: string[], keepsCommits: boolean): Merged {
  const found = pullHere(cwd, given);
  const { code, pull } = found;
  const { name, url, branch, base, head } = pull;
  if (pull.state !== "open")
    throw new Refused(`${name} is ${pull.state} already${pull.mergedAs ? `, as ${pull.mergedAs}` : ""}: ${url}`);
  if (pull.draft) throw new Refused(`${name} is a draft: mark it ready first (\`wbc pr edit ${pull.number} --ready\`)`);
  fetchPull(cwd, found);
  // Merging deletes the branch there, but for the default one, and pruning the one here.
  const isHere = !pull.fork && hasBranch(branch, cwd);
  const ahead = isHere ? unpushed(cwd, branch, head) : [];
  if (ahead.length)
    throw new Refused(
      `${name} not merged: ${branch} here has commits origin lacks. Push them, or drop them:\n${ahead.join("\n")}`,
    );
  const checks = code.checks(pull);
  if (checks.standing !== "pass" && checks.standing !== "none") {
    const wait = checks.standing === "pending" ? `\n\`wbc pr checks ${pull.number} --wait\` waits for them` : "";
    throw new Refused(`${name} not merged, its checks haven't passed\n${said(checks)}${wait}`);
  }
  const squash = keepsCommits ? undefined : squashOf(cwd, code, pull, whysOf(bulletsOf(cwd, rangeOf(pull)), why));
  const isDefault = !pull.fork && branch === knownDefault(cwd);
  const { said: moved, putBack, staying } = moveStacked(found, isDefault);
  const ending = moved.map((line) => `\n${line}`).join("");
  // One refused may have gone in all the same, as when deleting its branch is what failed.
  const refused = triedTo(() => code.merge(pull, squash, !staying && !isDefault));
  const isUnanswered = !!refused && UNANSWERED.test(refused.message);
  const { got: after, refused: unread } = attempt(() => {
    let now = code.pull(pull.number);
    // The host may only have queued it, and may take a moment to say either.
    for (let i = 0; i < 3 && (!refused || isUnanswered) && now?.state === "open"; i++) {
      run("sleep", ["2"], cwd);
      now = code.pull(pull.number);
    }
    return now;
  });
  if (unread || (isUnanswered && after?.state === "open"))
    throw new Refused(
      `${(refused ?? unread)?.message}\nwhether ${name} is merged is unknown, since ${unread ? "it couldn't be read after" : "the host never answered, and may be merging it still"}: ${url}${ending}`,
    );
  if (after?.state !== "merged")
    throw new Refused(
      refused
        ? `${refused.message}${putBack()}`
        : `${name} isn't merged: the host took it, but only queued it, to merge once what it waits for is done. Its branch stays until then. ${url}${ending}`,
    );
  const as = after.mergedAs ? ` as ${after.mergedAs}` : "";
  const lines = [
    `merged ${name} into ${base}${as}${squash ? `: ${squash.subject}` : ""}`,
    ...(refused ? [`but ${refused.message.replaceAll("\n", " ")}`] : []),
    ...moved,
    ...(staying ? [`kept there, since it can't be deleted, with ${staying} stacked on it: ${branch}`] : []),
    ...(isDefault ? [`kept, since it's the default branch: ${branch}`] : []),
  ];
  return { said: lines.join("\n"), as: after.mergedAs, branch: pull.fork || isDefault ? undefined : branch };
}
