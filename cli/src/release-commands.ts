import { hostFor, repoOf } from "./hosts/pick.ts";
import { wordsIn } from "./shell.ts";
import { type Command, command, text, UsageError } from "./usage.ts";

export const RELEASE: Record<string, Command> = {
  "release publish": command({
    sends: true,
    usage: "release publish <version> --notes-file <file>",
    options: { "notes-file": text },
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [given = ""], flags: { "notes-file": file } }) => {
      const version = given.replace(/^v/, "");
      if (!/^\d+\.\d+\.\d+$/.test(version)) throw new UsageError("a version is <major>.<minor>.<patch>");
      if (!file) throw new UsageError("`wbc release publish` needs a --notes-file");
      const notes = wordsIn(cwd, file);
      const tag = `v${version}`;
      const host = hostFor(repoOf(cwd), cwd);
      const url = host.release(tag);
      return url ? `${tag} is published already: ${url}` : `published ${tag}: ${host.publish(tag, notes)}`;
    },
  }),
};
