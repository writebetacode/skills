import { Refused } from "../shell.ts";
import { localDay } from "./check.ts";
import { withLine, withOpening, withProperty } from "./edit.ts";
import { readNote } from "./files.ts";
import { nameOf } from "./find.ts";
import { changeHub, historyOf } from "./history.ts";
import { isBareEvent, isSameClaim, lostLines, nowLines } from "./lines.ts";
import { change, isHub, linesOf, noteAt } from "./note.ts";
import { linkTo, withLists } from "./save.ts";

/**
 * Joins two hubs for one thing: the lines agents wrote on one go to the hub that stays, one it says already, or an event, to that hub's
 * history, and only once each is found there do they leave the other, which stays as a pointer. The user's own lines and
 * everything else on it stay where they are.
 */
export function joinHubs(cwd: string, stays: string, goes: string): string {
  const [hub, other] = [noteAt(cwd, stays), noteAt(cwd, goes)];
  if (hub === other) throw new Refused(`${hub} can't join itself: the hub that stays, then the other`);
  for (const note of [hub, other]) if (!isHub(note)) throw new Refused(`${note} isn't a hub`);
  if (readNote(hub).properties.status?.[0] === "replaced")
    throw new Refused(`${hub} was replaced itself: the hub its first line links is the one that stays`);

  const theirs = agentsLines(linesOf(other));
  const { added, moved } = changeHub(cwd, hub, (lines) => {
    const now = nowLines(lines).map(({ text }) => text);
    const news = theirs.filter((line) => !now.includes(line));
    const said = news.filter((line) => isBareEvent(line) || now.some((there) => isSameClaim(there, line)));
    const added = news.filter((line) => !said.includes(line));
    return { lines: added.reduce((all, line) => withLine(all, "Now", line), lines), moved: said, added: added.length };
  });
  const { repos = [], tickets = [], about = [], aliases = [] } = readNote(other).properties;
  const own = linkTo(hub);
  change(hub, (lines) =>
    withLists(lines, {
      repos: repos.filter((repo) => repo !== own),
      tickets,
      about,
      aliases: [nameOf(other), ...aliases],
    }),
  );

  const history = historyOf(hub);
  const there = [...linesOf(hub), ...(history ? linesOf(history) : [])];
  let mine = 0;
  change(other, (before) => {
    const leaving = nowLines(before).filter(({ isAgents }) => isAgents);
    const lost = leaving.filter(({ text }) => !there.includes(text));
    const after = before.filter((_, at) => !leaving.some((line) => line.at === at));
    const kept = ["## Lines", "", `### ${localDay()}`, "", ...leaving.map(({ text }) => text)];
    const gone = [
      ...lost.map(({ text }) => text),
      ...lostLines({ before, after }, { before: [], after: kept }, localDay()),
    ];
    if (gone.length)
      throw new Refused(
        `${other} is as it was: these aren't on ${own} yet, so the same command again:\n${[...new Set(gone)].join("\n")}`,
      );
    mine = nowLines(after).length;
    return withProperty(withOpening(withProperty(after, "status", ["replaced"]), `Replaced by ${own}.`), "updated", [
      localDay(),
    ]);
  });
  const lines = (count: number) => `${count} ${count === 1 ? "line" : "lines"}`;
  return [
    `${linkTo(other)} now points to ${own}: ${lines(added)} moved there${moved.length ? `, ${lines(moved.length)} to ${history ? linkTo(history) : "its history"}` : ""}.`,
    ...(mine ? [`${lines(mine)} of the user's own stayed on ${linkTo(other)}.`] : []),
  ].join("\n");
}

const agentsLines = (lines: string[]) => nowLines(lines).flatMap(({ text, isAgents }) => (isAgents ? text : []));
