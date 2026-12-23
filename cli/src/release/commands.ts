import { type Command, command } from "../usage.ts";
import { nextSaid, publishRelease, tagRelease, writeChangelog } from "./release.ts";
import { setVersion } from "./version-files.ts";

export const RELEASE: Record<string, Command> = {
  "release next": command({
    usage: "release next [<version> | major | minor | patch]",
    most: 1,
    run: ({ cwd }, { words: [asked] }) => nextSaid(cwd, asked),
  }),
  "release changelog": command({
    usage: "release changelog <version> '<theme>'",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [version = "", theme = ""] }) => writeChangelog(cwd, version, theme),
  }),
  "release version": command({
    usage: "release version <version>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [version = ""] }) => setVersion(cwd, version),
  }),
  "release tag": command({
    usage: "release tag <version> <merged commit>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [version = "", commit = ""] }) => tagRelease(cwd, version, commit),
  }),
  "release publish": command({
    sends: true,
    ends: true,
    usage: "release publish <version>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [version = ""] }) => publishRelease(cwd, version),
  }),
};
