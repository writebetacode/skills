import { isTemp } from "../ai/log.ts";
import { mainCheckout, relatedRepos } from "../repo/repo.ts";
import { triedTo } from "../shell.ts";
import { places, withSessions } from "./session-log.ts";

/**
 * The repos the user is active in, by their main checkouts: those of the folders their sessions ran in these past days,
 * temp folders aside, and the ones each lists under `## Related repos`.
 */
export function activeRepos(days = 7): string[] {
  const around = places();
  const ran = withSessions()
    .flatMap((cli) => cli.workedIn(days, around))
    .filter((path) => !isTemp(path));
  const mains = (paths: string[]) => paths.flatMap((path) => mainCheckout(path) ?? []);
  const checkouts = [...new Set(mains([...new Set(ran)]))];
  const related = checkouts.flatMap((checkout) => {
    let paths: string[] = [];
    triedTo(() => (paths = relatedRepos(checkout).map(({ path }) => path)));
    return mains(paths);
  });
  return [...new Set([...checkouts, ...related])].sort();
}
