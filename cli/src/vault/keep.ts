import { dirname } from "node:path";
import { Refused } from "../shell.ts";
import { UsageError } from "../usage.ts";
import { withOpening, withProperty } from "./edit.ts";
import { notesIn, readNote } from "./files.ts";
import { nameOf } from "./find.ts";
import { hubOfRepo, refuseTwins, repoHub } from "./hub.ts";
import { sharedWords, wordsOf } from "./lines.ts";
import { change, cleanName, dayNote, newNote, touch } from "./note.ts";
import { vaultOrRefuse } from "./root.ts";
import { type Asked, aboutOf, linkTo, lostLinks, NEXT, withLists } from "./save.ts";

// A to-do or an idea, saved whole: a note of its own in the user's words, no hub's lines changed.

type Kept = Pick<Asked, "repos" | "tickets" | "about" | "status"> & {
  kind: "todo" | "idea";
  name: string;
  text: string;
  anyway: boolean;
};

export function keep(cwd: string, { kind, name, repos, tickets, about, status, text, anyway }: Kept): string {
  const vault = vaultOrRefuse();
  const words = text.trim();
  if (/^## /m.test(words)) throw new UsageError("its text goes above the note's own `## ` headings, so it holds none");
  if (!cleanName(name)) throw new UsageError(`a ${kind} needs a name`);
  const like = anyway ? [] : openLike(vault, kind, name);
  if (like.length)
    throw new Refused(
      `Nothing saved: ${like.join(", ")} may say the same. It does → point the user to it; it's something else → the same command with --anyway`,
    );
  // An idea is the user's to delete whole, so no hub is made for one.
  const hubs = repos.map((repo) => ({ repo, ...hubOfRepo(cwd, repo) }));
  if (kind !== "idea") refuseTwins(cwd, hubs);
  const linked = about.map((given) => aboutOf(vault, given));
  // Refused after it's made, the same command again would take it for a double.
  dayNote(vault);
  const note = newNote(cwd, kind, name);
  const paths = hubs.flatMap(({ repo, path }) => (kind === "idea" ? (path ?? []) : repoHub(cwd, repo)));
  const lists = { repos: paths.map(linkTo), tickets, about: linked.map(linkTo) };
  change(note, (lines) => {
    const made = withLists(status === undefined ? lines : withProperty(lines, "status", [status]), lists);
    return words ? withOpening(made, words) : made;
  });
  touch(cwd, note);
  const at = kind === "idea" ? `, with any docs to keep with it going in ${dirname(note)}/` : "";
  return [
    `Saved ${note}, ${readNote(note).properties.status?.[0] ?? "open"}${at}.`,
    ...lostLinks(vault, [note]),
    "",
    NEXT,
  ].join("\n");
}

/** The open to-dos, or the ideas not dropped, whose name or first line shares most of this one's words. */
function openLike(vault: string, kind: Kept["kind"], name: string): string[] {
  const MOST = 0.6;
  const count = wordsOf(name).size;
  return notesIn(vault).filter((path) => {
    const { properties, body } = readNote(path);
    if (properties.type?.[0] !== kind || /^(?:done|dropped)$/.test(properties.status?.[0] ?? "")) return false;
    const opening = body.find((line) => line.trim() && !line.startsWith("#")) ?? "";
    const other = [nameOf(path), ...(properties.aliases ?? []), opening].join(" ");
    const shared = sharedWords(name, other);
    return shared > 0 && shared / count >= MOST;
  });
}
