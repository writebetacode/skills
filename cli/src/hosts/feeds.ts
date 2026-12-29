import { inOrder } from "../shell.ts";
import type { Did, Note, Thread } from "./types.ts";

// What the hosts' feeds share.

/** An answer asked for once, however many parts of a feed need it; a refusal too. */
export function once<T>(ask: () => T): () => T {
  let known: { value: T } | { error: unknown } | undefined;
  return () => {
    if (!known)
      try {
        known = { value: ask() };
      } catch (error) {
        known = { error };
      }
    if ("error" in known) throw known.error;
    return known.value;
  };
}

/** What was done to each thing, by its URL, each word once. */
export function tally() {
  const found = new Map<string, Did>();
  return {
    add: (url: string, did: string, title = "", tickets: string[] = []) => {
      const there = found.get(url) ?? { url, title, did: [], tickets };
      if (did && !there.did.includes(did)) there.did.push(did);
      found.set(url, there);
    },
    all: () => [...found.values()],
  };
}

/**
 * What someone else said last on a pull request of the user's, still waiting on them: the end of each thread not
 * resolved, and the last of each person's general comments since the user's own last one.
 */
export function lastWords(threads: Pick<Thread, "general" | "resolved" | "notes">[]): Note[] {
  const open = threads.filter(({ resolved }) => !resolved);
  const ends = (general: boolean) =>
    open.filter((each) => each.general === general).flatMap(({ notes }) => notes.at(-1) ?? []);
  const said = ends(true).sort((a, b) => inOrder(a.at, b.at));
  const since = said.slice(said.findLastIndex(({ mine }) => mine) + 1);
  const last = since.filter(({ author }, i) => !since.slice(i + 1).some((later) => later.author === author));
  return [...ends(false).filter(({ mine }) => !mine), ...last];
}
