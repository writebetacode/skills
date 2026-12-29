import { existsSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { attempt, isFolder, Refused } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { localDay } from "../when.ts";
import { checkNotes } from "./check.ts";
import { withListed, withOpening, withProperty } from "./edit.ts";
import { kindOf, ownNote, readNote, undated } from "./files.ts";
import { HUBS, nameOf } from "./find.ts";
import { changeHub, historyOf, refuseTakenHistory } from "./history.ts";
import { hubNamed, hubOfRepo, refuseTwins, repoHub } from "./hub.ts";
import { nowLines, relatedTo } from "./lines.ts";
import { longSaid, plansIn } from "./long.ts";
import {
  archive,
  archivedAt,
  change,
  findName,
  isHub,
  linesOf,
  nameFor,
  newNote,
  noteAt,
  noteNamed,
  Taken,
  touch,
} from "./note.ts";
import { type Facts, type HubEdit, type Mark, planHub } from "./plan-hub.ts";
import { vaultOrRefuse } from "./root.ts";

// A save, whole: the record filed and linked, the hubs' lines written, what leaves them kept, every link checked.
// Everything is worked out and checked before anything is written, so a save that's refused has changed nothing.

export type Asked = {
  record?: string | undefined;
  repos: string[];
  tickets: string[];
  about: string[];
  status?: string | undefined;
  finished: boolean;
  replaces?: string | undefined;
  text?: string | undefined;
};

/** What a model that names a record for a plain fact is told. */
const ALONE = "Facts alone have no record: `wbc vault save --repo <path> -`, each under its `## <hub>` on stdin";

type Block = { name: string; kind?: string; opening?: string; marks: Mark[] };
/** A hub a save touches: there already, or to be made as its kind, a repo's from its checkout. */
type Hub = { name: string; path?: string; kind?: string; opening?: string; repo?: string; marks: Mark[] };

export function save(cwd: string, asked: Asked): string {
  const vault = vaultOrRefuse();
  const { record, repos, tickets, about, status, finished, replaces, text } = asked;
  const blocks = text === undefined ? [] : blocksIn(text);
  if (record === undefined && (status !== undefined || finished || replaces !== undefined || about.length))
    throw new UsageError(
      `--about, --status, --finished and --replaces are about a record: name its note or folder. ${ALONE}`,
    );
  if (finished && status !== undefined) throw new UsageError("--finished sets the status: no --status with it");
  if (record === undefined && !blocks.some(({ marks, opening }) => marks.length || opening))
    throw new UsageError("nothing to save: a record's note or folder, or facts on stdin with a `-`");

  const problems: string[] = [];
  const found = <T>(find: () => T): T | undefined => {
    const { got, refused } = attempt(find);
    if (refused) problems.push(refused.message);
    return got;
  };
  const note = record === undefined ? undefined : found(() => recordAt(cwd, vault, record));
  const older = replaces === undefined ? undefined : found(() => recordAt(cwd, vault, replaces));
  if (note && older === note) problems.push(`${note} can't replace itself`);
  if (note && finished) found(() => refuseUnfinishable(note));

  const hubs: Hub[] = [];
  const named = repos.flatMap((repo) => found(() => ({ ...hubOfRepo(cwd, repo), repo })) ?? []);
  found(() => refuseTwins(cwd, named));
  for (const hub of named) if (!hubs.some(({ name }) => name === hub.name)) hubs.push({ ...hub, marks: [] });
  for (const block of blocks) found(() => addTo(hubs, vault, block));
  const aboutNotes = about.flatMap((name) => found(() => aboutOf(vault, name)) ?? []);

  const today = localDay();
  const plans = plansIn(vault, finished ? note : undefined);
  const factsOf = (hub: string): Facts => ({
    hub,
    record: note && nameOf(note),
    today,
    ...plans,
  });
  for (const { name, path, marks } of hubs) {
    if (!marks.length) continue;
    const past = path && historyOf(path);
    const plan = planHub(path ? linesOf(path) : [], past ? linesOf(past) : [], marks, factsOf(name));
    problems.push(...plan.problems);
    if (path && plan.moved.length) found(() => refuseTakenHistory(path));
  }
  if (problems.length) throw new Refused(`Nothing saved:\n${problems.map((why) => `- ${why}`).join("\n")}`);

  // From here on each step can be done again without doing anything twice.
  newNote(cwd, "day", today);
  const made = hubs.map((hub) => ({
    ...hub,
    path: hub.path === undefined || hub.repo !== undefined ? makeHub(cwd, hub) : hub.path,
    isNew: hub.path === undefined,
  }));
  const links = made.filter(({ repo }) => repo !== undefined).map(({ path }) => path);
  const said: string[] = [];
  const checked: string[] = [];
  if (note) {
    const about = [...new Set([...links, ...aboutNotes, ...made.map(({ path }) => path)])];
    const isRepos = (path: string) => readNote(path).properties.type?.[0] === "repo";
    const lists = {
      repos: about.filter(isRepos).map(linkTo),
      tickets,
      about: about.filter((path) => !isRepos(path)).map(linkTo),
    };
    const at = finished ? "completed" : status;
    change(note, (lines) => withLists(at === undefined ? lines : withProperty(lines, "status", [at]), lists));
    if (older)
      change(older, (lines) =>
        withProperty(
          withOpening(withProperty(lines, "status", ["replaced"]), `Replaced by ${linkTo(note)}.`),
          "updated",
          [today],
        ),
      );
    const isMoved = finished && archivedAt(dirname(note)) !== dirname(note);
    const path = isMoved ? join(archive(cwd, dirname(note)), basename(note)) : note;
    touch(cwd, path);
    checked.push(path);
    const now = readNote(path).properties.status?.[0];
    said.push(`Saved ${path}${now ? `, ${now}` : ""}.`);
    if (text !== undefined && !blocks.some(({ marks, opening }) => marks.length || opening))
      said.push("No facts came on stdin, so no hub's lines changed.");
  }

  for (const { path, name, repo, marks, isNew } of made) {
    // With no record, what was named belongs to the hubs themselves.
    if (repo === undefined && (!note || isNew)) withOwn(path, links, tickets);
    if (!marks.length) continue;
    const facts = factsOf(nameOf(path));
    const edit = changeHub(cwd, path, (lines, past) => {
      const plan = planHub(lines, past, marks, facts);
      if (plan.problems.length)
        throw new Refused(
          `[[${name}]] changed while this was saved, so its lines weren't:\n- ${plan.problems.join("\n- ")}`,
        );
      return plan;
    });
    checked.push(path);
    said.push(...reportOf(path, edit, facts));
  }
  const lost = lostLinks(vault, checked);
  // Its last line is what a model does next, so what's still asked of it comes before the reply.
  const isDone = !lost.length && !said.some((line) => line.startsWith("## "));
  return [...said, ...lost, "", isDone ? NEXT : `Once that's done: ${NEXT}`].join("\n");
}

/** What a save's notes are short of, and what to do about each. */
export const lostLinks = (vault: string, notes: string[]): string[] =>
  checkNotes(vault, notes).flatMap(({ path, said }) =>
    said.map((line) =>
      line === "no-hub"
        ? `[[${nameOf(path)}]] hangs on no hub: the same save again with \`--repo <its checkout>\` or \`--about <hub>\``
        : `[[${line.replace(/^unresolved /, "")}]] in [[${nameOf(path)}]] leads nowhere: the note it meant, or on what this save wrote a hub for what it names (\`## <name> (<kind>): <opening sentence>\`); in an older line, ask the user which (\`same-page\`): needs a hub, or was deleted?`,
    ),
  );

export const NEXT =
  "Called from another skill's step → no reply of your own: that skill's next step, now, in this same turn. Else reply in a line: the path, the hubs changed, any link that still leads nowhere.";

export const linkTo = (path: string) => `[[${nameOf(path)}]]`;
export const withLists = (lines: string[], lists: Record<string, string[]>): string[] =>
  Object.entries(lists).reduce(
    (all, [name, values]) => values.reduce((made, value) => withListed(made, name, value), all),
    lines,
  );

/** Links a hub to the repos and tickets a save with no record named, where its kind keeps them. */
function withOwn(hub: string, repos: string[], tickets: string[]): void {
  const { properties } = readNote(hub);
  const lists = {
    ...(Object.hasOwn(properties, "repos") ? { repos: repos.map(linkTo) } : {}),
    ...(properties.type?.[0] === "feature" ? { tickets } : {}),
  };
  if (Object.values(lists).some((values) => values.length)) change(hub, (lines) => withLists(lines, lists));
}

/** The facts on stdin: a heading per hub, then a mark a line. A line with no mark goes on from the one above. */
function blocksIn(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const [, heading] = /^## (.+)$/.exec(line) ?? [];
    if (heading) {
      const [, name = heading, kind, opening] = /^(.+?) \(([a-z]+)\):\s*(.+)$/.exec(heading) ?? [];
      blocks.push({
        name: name.replace(/^\[\[|\]\]$/g, "").trim(),
        marks: [],
        ...(kind && opening ? { kind, opening } : {}),
      });
      continue;
    }
    const marks = blocks.at(-1)?.marks;
    if (!marks) throw new UsageError(`facts go under the hub they change, a \`## <hub>\` line first: "${line}"`);
    const [, sign, rest = ""] = /^([-~>]) (.+)$/.exec(line) ?? [];
    const last = marks.at(-1);
    if (sign) marks.push(markOf(sign, rest.trim()));
    else if (last && /^\s*[^\s#*+~>|-]/.test(line)) {
      if (last.kind === "leave") last.why += ` ${line.trim()}`;
      else last.claim += ` ${line.trim()}`;
    } else throw new UsageError(`a line opens with \`- \`, \`~ \` or \`> \`, a claim on one line: "${line}"`);
  }
  return blocks;
}

function markOf(sign: string, rest: string): Mark {
  if (sign === "-") return { kind: "add", claim: rest };
  // One in code is the code's own, unless it's the only one: the words before it can stop inside code.
  const arrows = [...rest.matchAll(/ => /g)].map(({ index }) => index);
  const isInCode = (at: number) => rest.slice(0, at).split("`").length % 2 === 0;
  const at = arrows.find((each) => !isInCode(each)) ?? arrows[0] ?? -1;
  const [words, to] = [rest.slice(0, at).trim(), rest.slice(at + 4).trim()];
  if (at < 1 || !to)
    throw new UsageError(
      sign === "~"
        ? `a correction is \`~ <how the line opens> => <what's true now>\`: "~ ${rest}"`
        : `a line that leaves is \`> <how it opens> => event | done | <how the newer line opens>\`: "> ${rest}"`,
    );
  return sign === "~" ? { kind: "correct", words, claim: to } : { kind: "leave", words, why: to };
}

const KINDS = HUBS.filter((kind) => kind !== "repo");

function addTo(hubs: Hub[], vault: string, { name: given, kind, opening, marks }: Block): void {
  const path = hubNamed(vault, given);
  const name = path ? nameOf(path) : nameFor(given);
  const already = hubs.find((hub) => (path ? hub.path === path : hub.name.toLowerCase() === name.toLowerCase()));
  if (already) {
    already.marks.push(...marks);
    if (opening && !already.path) already.opening ??= opening;
    return;
  }
  if (path) {
    hubs.push({ name: nameOf(path), path, marks });
    return;
  }
  const taken = findName(vault, name);
  if (taken) throw new Refused(`${taken} isn't a hub, so no facts go on it`);
  if (!kind || !opening || !KINDS.includes(kind))
    throw new Refused(
      `there's no hub ${name}: under another name (\`wbc vault find\`) → that one; a repo's → \`--repo <its checkout>\`, which makes it; else \`## ${name} (${KINDS.join("|")}): <what it is, in a sentence>\``,
    );
  hubs.push({ name, kind, opening, marks });
}

function makeHub(cwd: string, { name, kind, opening, repo }: Hub): string {
  const path = repo === undefined ? newNote(cwd, kind ?? "topic", name) : repoHub(cwd, repo);
  if (opening) change(path, (lines) => withOpening(lines, opening));
  return path;
}

/** What a record can be about: a hub, an idea or another record. */
export function aboutOf(vault: string, given: string): string {
  const note = hubNamed(vault, given) ?? findName(vault, given.replace(/\.md$/, ""));
  if (note && !/^(?:day|history)$/.test(readNote(note).properties.type?.[0] ?? "")) return note;
  throw new Refused(`--about ${given}: no hub, idea or record has that name (\`wbc vault find\` looks further)`);
}

/** A record's own note, by its path, its folder's, or its name; by the path it had, once it's archived. */
function recordAt(cwd: string, vault: string, given: string): string {
  const [there] = [resolve(cwd, given), join(vault, given)].filter((path) => existsSync(path));
  const isPath = /\/|\.md$/.test(given);
  // By its whole name first: a date may be part of it, or what archiving put before the name it was made with.
  const byName = (name: string) => findName(vault, name) ?? noteNamed(undated(name));
  let note = isPath ? undefined : findName(vault, given);
  if (note) return aRecord(vault, given, note);
  if (there && isFolder(there)) {
    if (!`${realpathSync(there)}/`.startsWith(`${vault}/`))
      throw new Refused(`${given} isn't a record in the vault. ${ALONE}`);
    note = ownNote(there);
    if (!existsSync(note))
      throw new Refused(
        `${there} has no note of its own: \`wbc vault new <kind> '${undated(basename(there))}' '${there}'\` makes it`,
      );
    note = noteAt(cwd, note);
  } else note = there && isPath ? noteAt(cwd, there) : byName(basename(given, ".md"));
  return aRecord(vault, given, note);
}

/** The note, once it's one a save takes. */
function aRecord(vault: string, given: string, note: string): string {
  const type = readNote(note).properties.type?.[0] ?? "";
  if (kindOf(vault, note)?.kind !== "note")
    throw new Refused(`${given} isn't a record's own note: name its folder, or its note`);
  if (isHub(note)) throw new Refused(`[[${nameOf(note)}]] is a hub, not a record. ${ALONE}`);
  if (/^(?:day|history)$/.test(type)) throw new Refused(`${note} is a ${type} note, not a record`);
  return note;
}

function refuseUnfinishable(note: string): void {
  if (readNote(note).properties.type?.[0] !== "plan")
    throw new Refused(`${note} isn't a plan, the one kind that's finished: \`--status <what it is now>\``);
  const folder = dirname(note);
  const to = archivedAt(folder);
  if (to !== folder && existsSync(to)) throw new Taken(to);
}

const some = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** What a save did to a hub, and what on it may want another look. */
function reportOf(path: string, edit: HubEdit, facts: Facts): string[] {
  const { news, added, corrected, known, events, left } = edit;
  const lines = linesOf(path);
  const did = [
    added && `${some(added, "line")} added`,
    corrected && `${corrected} corrected`,
    known && `${known} there already`,
    left && `${some(left, "line")} moved`,
    events && `${some(events, "event")} moved`,
  ].filter(Boolean);
  const history = corrected || left || events ? historyOf(path) : undefined;
  const where = history ? ` to ${linkTo(history)}${corrected ? ", old wording included" : ""}` : "";
  const said = [`${linkTo(path)}: ${did.join(", ") || "as it was"}${where}.`];
  const others = nowLines(lines).flatMap(({ text, isAgents }) => (isAgents && !news.includes(text) ? text : []));
  const related = relatedTo(news, others);
  if (related.length)
    said.push(
      "It shares something with these, so one may be out of date now → `~` or `>` for it in one more save, this session's own knowledge deciding:",
      ...related,
    );
  const long = longSaid(path, facts);
  return long.length ? [...said, "", ...long] : said;
}
