import { branchHere } from "../git.ts";
import { branchTicket } from "../repo/repo.ts";
import { Refused } from "../shell.ts";
import { localDay } from "../when.ts";

// The format of every commit the skills make.

const TYPES = ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"];
const LIMIT = 80;
const WHYS = 5;
/** A release's own subject, which holds a version in place of a ticket and a summary. */
const RELEASE = /^chore\(release\): v\d\S*$/;

export type Message = { message: string; why: string[]; model: string; effort?: string };

/** The whole commit message, or everything that's wrong with it at once. */
export function format({ message, why, model, effort }: Message, top: string): { subject: string; text: string } {
  const wrong: string[] = [];
  const [, type = "", scope, breaking = "", summary = ""] = /^([\w-]+)(?:\(([^)]*)\))?(!)?: (.+)$/.exec(message) ?? [];
  const isRelease = RELEASE.test(message);
  const ticket = isRelease ? "release" : (branchTicket(branchHere(top)) ?? "");
  const subject = `${type}${ticket && `(${ticket})`}${breaking}: ${summary}`;
  if (!type) wrong.push(`write the subject as '<type>: <Summary>', not '${message}'`);
  else {
    if (!TYPES.includes(type)) wrong.push(`${type} isn't a type: ${TYPES.join(", ")}`);
    if (scope !== undefined && scope !== ticket) {
      wrong.push(
        `drop (${scope}): ${ticket ? `the branch's ticket, ${ticket}, is put in` : "the branch has no ticket"}`,
      );
    }
    if (!isRelease && /^\p{Ll}/u.test(summary)) wrong.push("open the summary with a capital");
    if (subject.length > LIMIT) wrong.push(`the subject is ${subject.length} characters, over ${LIMIT}: ${subject}`);
    if (breaking && !why.length) wrong.push("a `!` needs a --why saying what breaks");
  }
  const whys = why.map((line) => line.replace(/^- /, "").trim());
  if (whys.length > WHYS) wrong.push(`${whys.length} whys, over ${WHYS}: keep the ones that matter`);
  for (const line of whys) {
    if (line.includes("\n")) wrong.push(`a --why is one line: ${line}`);
    else if (line.length > LIMIT) wrong.push(`a why is ${line.length} characters, over ${LIMIT}: ${line}`);
  }
  // Commit credit stays the user's, so the model's trailer has no address.
  if (/[<>@]/.test(model)) wrong.push(`--model is your model's name alone, not '${model}'`);
  if (effort && !/^\w+$/.test(effort)) wrong.push(`--effort is your session's level, or left out, not '${effort}'`);
  if (wrong.length)
    throw new Refused(`Nothing committed. Fix the message:\n${wrong.map((line) => `- ${line}`).join("\n")}`);
  const trailer = `Co-Authored-By: ${model} (${effort ? `${effort} effort, ` : ""}${localDay()})`;
  return { subject, text: [subject, whys.map((line) => `- ${line}`).join("\n"), trailer].filter(Boolean).join("\n\n") };
}
