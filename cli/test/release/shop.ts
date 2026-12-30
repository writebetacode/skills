import { hosted } from "../hosts/hosts.ts";

/** A shop on GitHub released as v1.2.0, and `wbc release` to call: what it printed, or `<status>: <why>`. */
export function shop(tag: string | null = "v1.2.0") {
  const w = hosted("github");
  w.git(["switch", "-q", "main"]);
  if (tag) w.git(["tag", "-a", tag, "-m", tag]);
  const push = () => w.git(["push", "-q", "origin", "main", "--tags"]);
  push();
  let made = 0;
  /** A commit on main with a subject and a body, pushed. */
  const lands = (subject: string, body?: string) => {
    w.write(`file-${++made}.txt`, `${made}\n`);
    w.git(["add", "."]);
    w.git(["commit", "-qm", subject, ...(body ? ["-m", body] : [])]);
    push();
    return w.git(["rev-parse", "HEAD"]);
  };
  const release = (...args: string[]) => {
    const { status, stdout, stderr } = w.wbc(["release", ...args]);
    return status ? `${status}: ${stderr.trimEnd()}` : stdout.trimEnd();
  };
  const branch = (version: string) => w.git(["switch", "-qc", `chore/release-v${version}`]);
  return { ...w, lands, release, push, branch };
}
