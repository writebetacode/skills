import { basename, join } from "node:path";
import { inOrder } from "../shell.ts";
import { readNote, vaultFiles } from "./files.ts";
import { GUIDE } from "./root.ts";

export type Wanted = {
  names: string[];
  type?: string | undefined;
  status?: string | undefined;
  day?: string | undefined;
};
export type Found = { path: string; type: string; status: string; verified: string };

/** The kinds of note that gather what's known of one thing. */
export const HUBS = ["repo", "feature", "topic", "person"];
const MOST_BY_TEXT = 20;

/**
 * The vault's notes for the names asked about, case aside: those whose own name or aliases hold one, then those whose
 * repos, tickets or about do, then some whose text does, a folder record counting its files' names and text as its own.
 * Hubs come first, then the rest, each in that order and newest first within it. With no name, every note that fits. A
 * hub's history only when its type is asked for.
 */
export function findNotes(vault: string, { names, type, status, day }: Wanted): Found[] {
  const wanted = names.map((name) => name.toLowerCase());
  const has = (...texts: string[]) => {
    const all = texts.join("\n").toLowerCase();
    return wanted.some((name) => all.includes(name));
  };
  const files = vaultFiles(vault).filter(({ path }) => path !== join(vault, GUIDE));
  // The folder records whose working files or docs hold a name.
  const holds = new Set<string | undefined>();
  for (const { kind, path, own } of files) {
    if (!wanted.length || holds.has(own) || (kind !== "work" && kind !== "doc")) continue;
    if (has(nameOf(path), ...readNote(path).body)) holds.add(own);
  }
  const ranked = files.flatMap(({ kind, path }) => {
    if (kind !== "note") return [];
    const { properties, body } = readNote(path);
    const value = (name: string) => properties[name]?.join("|") ?? "";
    // What a hub used to say would pass for what's true.
    if (value("type") !== type && (type !== undefined || value("type") === "history")) return [];
    if (status !== undefined && value("status") !== status) return [];
    if (day !== undefined && !value("day").includes(day)) return [];
    const rank = () => {
      if (!wanted.length) return 0;
      if (has(nameOf(path), value("aliases"))) return 1;
      if (has(value("repos"), value("tickets"), value("about"))) return 2;
      return holds.has(path) || has(...body) ? 3 : undefined;
    };
    const by = rank();
    if (by === undefined) return [];
    const note = {
      path,
      type: value("type"),
      status: value("status"),
      verified: value("verified") || value("updated"),
    };
    return { note, by, hub: HUBS.includes(value("type")), when: value("updated") || value("created") };
  });
  ranked.sort(
    (a, b) =>
      Number(b.hub) - Number(a.hub) || a.by - b.by || inOrder(b.when, a.when) || inOrder(a.note.path, b.note.path),
  );
  let byText = 0;
  return ranked.flatMap(({ by, note }) => (by === 3 && ++byText > MOST_BY_TEXT ? [] : note));
}

/** A note's name: its file's, without .md. */
export const nameOf = (path: string): string => basename(path, ".md");
