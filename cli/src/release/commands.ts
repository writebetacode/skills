import { having } from "../shell.ts";
import { type Command, command, many, text, UsageError } from "../usage.ts";
import { draftRelease } from "./draft.ts";
import { nextSaid, publishRelease, tagRelease, writeChangelog } from "./release.ts";
import { shipRelease } from "./ship.ts";
import { versionSaid } from "./version-files.ts";

export const RELEASE: Record<string, Command> = {
  "release next": command({
    usage: "release next [<version> | major | minor | patch]",
    most: 1,
    run: ({ cwd }, { words: [asked] }) => nextSaid(cwd, asked),
  }),
  "release draft": command({
    usage: "release draft <version> '<theme>'",
    least: 2,
    run: (caller, { words: [version = "", theme = ""] }) => draftRelease(caller, version, theme),
  }),
  "release ship": command({
    sends: true,
    ends: true,
    usage:
      "release ship <version> (--change '<file>: <what changed>'… | --body-file <file>) --model '<name>' [--effort <level>] -- <file>…",
    options: { change: many, "body-file": text, model: text, effort: text },
    needs: ["model"],
    least: 1,
    files: true,
    run: (caller, { words: [version = ""], flags, files }) => {
      const { change: changes, "body-file": bodyFile, model, effort } = flags;
      if (Boolean(bodyFile) === changes.length > 0)
        throw new UsageError("`wbc release ship` needs a --change for each file changed, or a --body-file instead");
      if (!files.length) throw new UsageError("`wbc release ship` needs the files to commit, after --");
      return shipRelease(caller, version, { changes, model, files, ...having({ bodyFile, effort }) });
    },
  }),
  "release changelog": command({
    usage: "release changelog <version> '<theme>'",
    least: 2,
    run: ({ cwd }, { words: [version = "", theme = ""] }) => writeChangelog(cwd, version, theme),
  }),
  "release version": command({
    usage: "release version <version>",
    least: 1,
    run: ({ cwd }, { words: [version = ""] }) => versionSaid(cwd, version),
  }),
  "release tag": command({
    usage: "release tag <version> <merged commit>",
    least: 2,
    run: ({ cwd }, { words: [version = "", commit = ""] }) => tagRelease(cwd, version, commit),
  }),
  "release publish": command({
    sends: true,
    ends: true,
    usage: "release publish <version>",
    least: 1,
    run: ({ cwd }, { words: [version = ""] }) => publishRelease(cwd, version),
  }),
};
