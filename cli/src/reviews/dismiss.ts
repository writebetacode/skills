import { pullOf } from "../pulls/pull.ts";
import { Refused } from "../shell.ts";

const NAMES = { approve: "approval", "request changes": "request for changes" };

/** Takes back your own approval or request for changes, and says what still stands, read back from the host. */
export function dismissVerdict(cwd: string, given: string | undefined, why: string): string {
  const { code, pull } = pullOf(cwd, given);
  const own = code.verdict(pull);
  const stands = () => `review: ${code.pull(pull.number)?.review ?? "unknown"}`;
  if (!own) return `no approval or request for changes of yours stands on ${pull.url}\n${stands()}`;
  const isShown = code.dismiss(pull, own, why);
  const left = code.verdict(pull);
  if (left) throw new Refused(`your ${NAMES[left.verdict]} still stands, though the host took it back: ${pull.url}`);
  return [
    `took back your ${NAMES[own.verdict]} on ${pull.url}`,
    isShown
      ? `why, shown there: ${why}`
      : "why isn't posted, since the host has no place for it: say it in a comment if it should be",
    stands(),
  ].join("\n");
}
