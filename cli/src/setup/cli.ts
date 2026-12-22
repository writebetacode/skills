import { lstatSync, realpathSync } from "node:fs";
import { entriesIn } from "../ai/list.ts";
import { CLIS, setUpIn } from "../ai/pick.ts";
import type { Caller } from "../shell.ts";
import { sectionIn, vaultFolder } from "../vault/root.ts";

/** The sections of a tool's instructions that setup writes, each with what it asks to write one. */
const SECTIONS = {
  Vault: "where their notes are kept, or whether they use Obsidian",
  Daily: "what daily reads",
  Tools: "which other tools they use",
};
const HEADINGS = Object.keys(SECTIONS) as (keyof typeof SECTIONS)[];

/** A file, and where it leads when it's a link: two tools may share one that way. */
function leading(file: string): string {
  const isLink = lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink();
  try {
    return isLink ? `${file} -> ${realpathSync(file)}` : file;
  } catch {
    return `${file} -> nothing that's there`;
  }
}

/** The lines under a heading that another tool's instructions have and a tool's own lack, but never a second vault. */
function lacking(own: string, other: string, heading: string): string[] {
  const have = sectionIn(own, heading) ?? [];
  const isVault = (line: string) => line.startsWith("- Knowledge:");
  return (sectionIn(other, heading) ?? []).filter(
    (line) => line.trim() && !have.includes(line) && !(isVault(line) && have.some(isVault)),
  );
}

/**
 * The AI tool setup runs in: its files, its entry in the vault, what another tool's instructions have already, and the
 * lines of those its own lack, with the questions they answer: told in a skill's words, a model kept asking some or
 * dropped others. A vault that can't be reached counts as no entry, since setup says so at its own step.
 */
export function toolSaid(caller: Caller): string {
  const own = setUpIn(caller);
  const instructions = own.instructions();
  const rest = CLIS.filter((cli) => cli !== own);
  const others = rest.flatMap((cli) => {
    const file = cli.instructions();
    const has = HEADINGS.filter((heading) => sectionIn(file, heading)).map((heading) => `## ${heading}`);
    return has.length ? `other: ${cli.command} ${leading(file)} has ${has.join(", ")}` : [];
  });
  const more = HEADINGS.flatMap((heading) => {
    const lines = new Set(rest.flatMap((cli) => lacking(instructions, cli.instructions(), heading)));
    return lines.size ? [{ heading, lines: [...lines] }] : [];
  });
  const toAdd = [
    "",
    "They settled these there, so never ask them:",
    ...more.map(({ heading }) => `- ${SECTIONS[heading]}`),
    "",
    `To add to ${instructions}, word for word:`,
    ...more.flatMap(({ heading, lines }) => ["", `## ${heading}`, ...lines]),
  ];
  return [
    `cli: ${own.command}`,
    `instructions: ${leading(instructions)}`,
    `settings: ${own.settings()}`,
    `entry: ${entriesIn(vaultFolder()).get(own.command)?.path ?? "none"}`,
    ...others,
    ...(more.length ? toAdd : []),
  ].join("\n");
}
