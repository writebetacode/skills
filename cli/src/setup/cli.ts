import { lstatSync, realpathSync } from "node:fs";
import { entriesIn } from "../ai/list.ts";
import { CLIS, setUpIn } from "../ai/pick.ts";
import type { Caller } from "../shell.ts";
import { sectionIn, vaultFolder } from "../vault/root.ts";

/** The sections of a tool's instructions that setup writes. */
const SECTIONS = ["Vault", "Daily", "Tools"];

/** A file, and where it leads when it's a link: two tools may share one that way. */
function leading(file: string): string {
  const isLink = lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink();
  try {
    return isLink ? `${file} -> ${realpathSync(file)}` : file;
  } catch {
    return `${file} -> nothing that's there`;
  }
}

/**
 * The AI tool setup runs in: its files, its entry in the vault, and what another tool's instructions have already. A
 * vault that can't be reached counts as no entry, since setup says so at its own step.
 */
export function toolSaid(caller: Caller): string {
  const own = setUpIn(caller);
  const others = CLIS.filter((cli) => cli !== own).flatMap((cli) => {
    const file = cli.instructions();
    const has = SECTIONS.filter((heading) => sectionIn(file, heading)).map((heading) => `## ${heading}`);
    return has.length ? `other: ${cli.command} ${leading(file)} has ${has.join(", ")}` : [];
  });
  return [
    `cli: ${own.command}`,
    `instructions: ${leading(own.instructions())}`,
    `settings: ${own.settings()}`,
    `entry: ${entriesIn(vaultFolder()).get(own.command)?.path ?? "none"}`,
    ...others,
  ].join("\n");
}
