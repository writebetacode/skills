import { hostFor, linked, repoOf } from "./hosts/pick.ts";
import { Refused } from "./shell.ts";

/** An issue's title and link, by its number here or its link anywhere. */
export function viewTicket(cwd: string, given: string): string {
  const link = linked(given);
  const number = link?.number ?? Number(given.replace(/^#/, ""));
  const ticket = hostFor(link?.repo ?? repoOf(cwd), cwd).ticket(number);
  if (!ticket) throw new Refused(`no issue #${number} there`);
  return `${ticket.key} ${ticket.title}\nurl: ${ticket.url}`;
}
