import { branchHere } from "../git.ts";
import { logins, pageOf, repoOf } from "../hosts/pick.ts";
import { Refused } from "../shell.ts";
import { type Command, command, flag, text } from "../usage.ts";
import { hostName } from "./address.ts";
import {
  at,
  branchTicket,
  checkoutFor,
  defaultBranch,
  hostOf,
  mainOf,
  originOf,
  relatedRepos,
  repoName,
  specFolders,
} from "./repo.ts";

export const REPO: Record<string, Command> = {
  "repo main": command({
    usage: "repo main [<path>]",
    most: 1,
    run: ({ cwd }, { words: [path] }) => mainOf(cwd, path),
  }),
  "repo default-branch": command({
    usage: "repo default-branch [<path>]",
    most: 1,
    run: ({ cwd }, { words: [path] }) => defaultBranch(at(cwd, path)),
  }),
  "repo host": command({
    usage: ["repo host [<path>]", "repo host --name [<path or remote URL>]"],
    options: { name: flag },
    most: 1,
    run: ({ cwd }, { words: [where], flags }) => {
      const isUrl = where !== undefined && /^[^/]*[@:]/.test(where);
      if (!flags.name) return hostOf(at(cwd, where)) ?? "none";
      const url = isUrl ? where : originOf(at(cwd, where));
      if (!url) throw new Refused("no origin remote");
      return hostName(url);
    },
  }),
  "repo url": command({
    usage: "repo url [<path>]",
    most: 1,
    run: ({ cwd }, { words: [path] }) => {
      if (!originOf(at(cwd, path))) throw new Refused("no origin remote");
      return pageOf(repoOf(at(cwd, path)));
    },
  }),
  "repo logins": command({
    usage: "repo logins [<path>…] [--jira]",
    options: { jira: flag },
    most: Number.POSITIVE_INFINITY,
    run: ({ cwd }, { words, flags }) =>
      logins(words.length ? words.map((path) => at(cwd, path)) : [cwd], cwd, flags.jira),
  }),
  "repo name": command({
    usage: "repo name [--hubs <folder>] [<path>]",
    options: { hubs: text },
    most: 1,
    run: ({ cwd }, { words: [path], flags: { hubs } }) => {
      if (hubs === undefined) return repoName(cwd, path).name;
      const { name, hub } = repoName(cwd, path, at(cwd, hubs));
      if (!hub) throw new Refused(`no hub in ${hubs} has this repo's origin`);
      return name;
    },
  }),
  "repo related": command({
    usage: ["repo related [<path>]", "repo related --origin <url> [<path>]"],
    options: { origin: text },
    most: 1,
    run: ({ cwd }, { words: [path], flags: { origin } }) => {
      if (origin === undefined)
        return relatedRepos(cwd, path)
          .map(({ name, path: where, how }) => `${name}\t${where}\t${how}`)
          .join("\n");
      const checkout = checkoutFor(origin, cwd, path);
      if (!checkout) throw new Refused(`no checkout here or in ## Related repos has ${origin}: ask where it is`);
      return `${checkout.name}\t${checkout.path}`;
    },
  }),
  "repo specs": command({
    usage: "repo specs [--existing] [<path>]",
    options: { existing: flag },
    most: 1,
    run: ({ cwd }, { words: [path], flags }) => {
      const folders = specFolders(cwd, path);
      return (folders.length || flags.existing ? folders : ["docs/specs"]).join("\n");
    },
  }),
  "repo ticket": command({
    usage: "repo ticket [<branch>]",
    most: 1,
    run: ({ cwd }, { words: [branch = branchHere(cwd)] }) => {
      if (!branch) throw new Refused("no branch given, and none checked out");
      return branchTicket(branch) ?? "none";
    },
  }),
};
