import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { same } from "../shell.ts";

/**
 * Runs Obsidian's command-line tool from a vault's folder and returns what it said, or nothing when it failed. A
 * question it asks in its window would hold it, so it gets some seconds, then a plain stop, then one it can't ignore. It
 * says it succeeded even when it failed, so an "Error:" line counts as failing, and a caller checks what it did.
 */
export function obsidian(vault: string, args: string[], seconds = 10): string | undefined {
  // The watcher lets go of the output, or its own sleep would keep this waiting.
  const watched = `obsidian "$@" & tool=$!
( sleep ${seconds}; kill $tool; sleep 0.5; kill -9 $tool ) >/dev/null 2>&1 & watcher=$!
wait $tool; code=$?; kill $watcher 2>/dev/null; exit $code`;
  const { status, stdout, stderr } = spawnSync("/bin/sh", ["-c", watched, "sh", ...args], {
    cwd: vault,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: (seconds + 2) * 1000,
    killSignal: "SIGKILL",
  });
  const said = `${stdout}${stderr}`.replaceAll("\r", "");
  return status === 0 && !/^Error:/m.test(said) ? said.trimEnd() : undefined;
}

/**
 * Whether Obsidian already knows a folder of the vault. One made a moment ago it may not, and a note it puts there drops
 * out of its view until it reloads, where plain files are picked up cleanly.
 */
export const knowsFolder = (vault: string, folder: string): boolean =>
  folder === vault ||
  (obsidian(vault, ["folders"]) ?? "")
    .split("\n")
    .some((line) => `${vault}/${line.trim().replace(/^\/+|\/+$/g, "")}` === folder);

const settings = (vault: string, file: string): string => {
  const path = join(vault, ".obsidian", file);
  return statSync(path, { throwIfNoEntry: false }) ? readFileSync(path, "utf8") : "";
};

/** Whether Obsidian fixes links on its own when a note moves: else it stops to ask in its window. */
export const fixesLinks = (vault: string): boolean => /"alwaysUpdateLinks":\s*true/.test(settings(vault, "app.json"));

/** Whether its Templates plugin reads the vault's templates folder: it fills a template from nowhere else. */
export const fillsTemplates = (vault: string): boolean =>
  /"folder":\s*"templates\/*"/.test(settings(vault, "templates.json"));

/** Whether the tool answers for a folder as a vault, and whether the Bases plugin is on there, as far as can be told. */
export function appIn(folder: string): { tool: boolean; bases: "on" | "off" | "unknown" } {
  // The first line that's a path: a warning may come first.
  const path = obsidian(folder, ["vault", "info=path"])
    ?.match(/^\/.*$/m)?.[0]
    ?.trimEnd();
  const tool = path !== undefined && same(path, folder);
  const plugins = tool ? obsidian(folder, ["plugins:enabled", "filter=core"]) : undefined;
  if (plugins) return { tool, bases: /^bases(\t|$)/im.test(plugins) ? "on" : "off" };
  const core = settings(folder, "core-plugins.json");
  const [, on] = /"bases"\s*:\s*(true|false)/.exec(core) ?? [];
  if (on) return { tool, bases: on === "true" ? "on" : "off" };
  // An older vault lists only those that are on.
  if (/^\s*\[/.test(core)) return { tool, bases: core.includes('"bases"') ? "on" : "off" };
  return { tool, bases: "unknown" };
}
