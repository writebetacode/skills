import { readFileSync, realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { repoName } from "../repo/repo.ts";
import { Refused } from "../shell.ts";
import { type Command, command, flag, many, text, UsageError } from "../usage.ts";
import { checkNote, checkVault } from "./check.ts";
import { findNotes } from "./find.ts";
import { isRecords, recordsFolder, repoHub } from "./hub.ts";
import { joinHubs } from "./join.ts";
import { keep } from "./keep.ts";
import { longSaid, plansIn } from "./long.ts";
import * as note from "./note.ts";
import { appIn } from "./obsidian.ts";
import { usesObsidian, vaultOrRefuse } from "./root.ts";
import { save } from "./save.ts";

const ANY = Number.POSITIVE_INFINITY;

export const VAULT: Record<string, Command> = {
  "vault root": command({
    usage: ["vault root", "vault root --cli", "vault root --app <folder>"],
    options: { app: text, cli: flag },
    run: ({ cwd }, { flags: { app, cli } }) => {
      if (cli) {
        vaultOrRefuse();
        if (usesObsidian()) return "";
        throw new Refused("Obsidian's command-line tool isn't installed, or your vault's line doesn't say it's on");
      }
      if (app === undefined) return vaultOrRefuse();
      const folder = resolve(cwd, app);
      const isThere = statSync(folder, { throwIfNoEntry: false })?.isDirectory();
      const { tool, bases } = isThere ? appIn(realpathSync(folder)) : { tool: false, bases: "unknown" };
      return `tool: ${tool ? "yes" : "no"}\nbases: ${bases}`;
    },
  }),
  "vault find": command({
    usage: "vault find [--type <kind>] [--status <status>] [--day <YYYY-MM-DD>] [<name>…]",
    options: { type: text, status: text, day: text },
    most: ANY,
    run: (_, { words, flags }) =>
      findNotes(vaultOrRefuse(), { names: words, ...flags })
        .map(({ path, type, status, verified }) => [path, type, status, verified].join("\t"))
        .join("\n"),
  }),
  "vault check": command({
    usage: "vault check [<note>]",
    most: 1,
    run: ({ cwd }, { words: [given] }) => {
      const vault = vaultOrRefuse();
      if (given === undefined) return checkVault(vault).join("\n");
      const path = note.noteAt(cwd, given);
      const said = checkNote(vault, path);
      return [...said, ...(note.isHub(path) ? longSaid(path, plansIn(vault)) : [])].join("\n");
    },
  }),
  "vault save": command({
    ends: true,
    usage: [
      "vault save [<record's note or folder>] [--repo <path>]… [--ticket <url>]… [--about <hub>]… [--status <status> | --finished] [--replaces <record>] [- < <facts>]",
      "vault save --todo '<title>' | --idea <name> [--repo <path>]… [--ticket <url>]… [--about <hub or idea>]… [--status <status>] [--anyway] [- < <text>]",
    ],
    options: {
      repo: many,
      ticket: many,
      about: many,
      status: text,
      finished: flag,
      replaces: text,
      todo: text,
      idea: text,
      anyway: flag,
    },
    most: 2,
    run: ({ cwd }, { words, flags }) => {
      const { repo: repos, ticket: tickets, about, status, finished, replaces, todo, idea, anyway } = flags;
      const [record, more] = words.filter((word) => word !== "-");
      if (more !== undefined) throw new UsageError(`one record at a time: ${more} is one too many`);
      const read = words.includes("-") ? readFileSync(0, "utf8") : undefined;
      if (todo === undefined && idea === undefined) {
        if (anyway) throw new UsageError("--anyway goes with --todo or --idea");
        return save(cwd, { record, repos, tickets, about, status, finished, replaces, text: read });
      }
      if (todo !== undefined && idea !== undefined) throw new UsageError("--todo or --idea, one at a time");
      if (record !== undefined || finished || replaces !== undefined)
        throw new UsageError("a new to-do or idea takes no record, --finished or --replaces");
      const kind = todo === undefined ? "idea" : "todo";
      return keep(cwd, { kind, name: todo ?? idea ?? "", repos, tickets, about, status, text: read ?? "", anyway });
    },
  }),
  "vault join": command({
    usage: "vault join <hub that stays> <hub that joins it>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [stays = "", goes = ""] }) => joinHubs(cwd, stays, goes),
  }),
  "vault new": command({
    usage: ["vault new <kind> <name> [<folder>]", "vault new review <number> [<checkout>]"],
    least: 2,
    most: 3,
    run: ({ cwd }, { words: [kind = "", name = "", where] }) => {
      if (kind !== "review") return note.newNote(cwd, kind, name, where);
      const repo = repoName(cwd, where).name;
      return note.newNote(cwd, kind, `${repo}-${name}`, join(vaultOrRefuse(), "reviews", repo, "active"));
    },
  }),
  "vault move": command({
    usage: "vault move <note> <folder>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [given = "", folder = ""] }) => note.moveNote(cwd, given, folder),
  }),
  "vault archive": command({
    usage: "vault archive <record's folder>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [folder = ""] }) => note.archive(cwd, folder),
  }),
  "vault rename": command({
    usage: "vault rename <note> <name>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [given = "", name = ""] }) => note.renameNote(cwd, given, name),
  }),
  "vault set": command({
    usage: "vault set <note> <property> <value>…",
    least: 3,
    most: ANY,
    run: ({ cwd }, { words: [given = "", name = "", ...values] }) => note.setProperty(cwd, given, name, values),
  }),
  "vault push": command({
    usage: "vault push <note> <property> <value>",
    least: 3,
    most: 3,
    run: ({ cwd }, { words: [given = "", name = "", value = ""] }) => note.pushProperty(cwd, given, name, value),
  }),
  "vault add": command({
    usage: "vault add <note> <heading> <line>",
    least: 3,
    most: 3,
    run: ({ cwd }, { words: [given = "", heading = "", line = ""] }) => note.addLine(cwd, given, heading, line),
  }),
  "vault put": command({
    usage: "vault put <note> <heading> < <### blocks>",
    least: 2,
    most: 2,
    run: ({ cwd }, { words: [given = "", heading = ""] }) =>
      note.putBlocks(cwd, given, heading, readFileSync(0, "utf8")),
  }),
  "vault touch": command({
    usage: "vault touch <note>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [given = ""] }) => note.touch(cwd, given),
  }),
  "vault files": command({
    usage: "vault files <record's note>",
    least: 1,
    most: 1,
    run: ({ cwd }, { words: [given = ""] }) => note.listFiles(cwd, given),
  }),
  "vault path": command({
    usage: "vault path <name>",
    least: 1,
    most: 1,
    run: (_, { words: [name = ""] }) => note.noteNamed(name),
  }),
  "vault days": command({ usage: "vault days", run: () => note.fileDays().join("\n") }),
  "vault repo": command({
    usage: "vault repo [--name <hub>] [<repo>] [<folder of hubs>]",
    options: { name: text },
    most: 2,
    run: ({ cwd }, { words: [repo, hubs], flags: { name } }) => repoHub(cwd, repo, name, hubs),
  }),
  "vault records": command({
    usage: "vault records [--write] plan|research|reviews [<repo>]",
    options: { write: flag },
    least: 1,
    most: 2,
    run: ({ cwd }, { words: [area = "", repo], flags: { write } }) => {
      if (!isRecords(area)) throw new UsageError(`no records called ${area}`);
      return recordsFolder(cwd, area, write, repo);
    },
  }),
};
