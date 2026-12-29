import { Refused } from "../shell.ts";
import { tool } from "./tool.ts";

// The door `daily` reads the hosts through. It has no way to send anything: each call names its method, GET, or asks a
// GraphQL question with no mutation in it.

type Reader = {
  /** What's at a route of a host's web service, every page of it unless told `once`. */
  get<T>(route: string, pages?: "all" | "once"): T;
};

/** GitHub's, with its GraphQL service, which answers in one call what would take a search or more each. */
export function githubReader(site: string, cwd: string) {
  const gh = tool("gh", site, cwd);
  return {
    get: <T>(route: string): T => {
      const pages = gh.json<unknown[]>([
        ...["api", "--method", "GET", "--hostname", site, "--paginate", "--slurp", route],
      ]);
      // biome-ignore lint/nursery/noUnsafeTypeAssertion: a list asked for by the page is as long as its pages, whatever each holds.
      return pages.flat() as T;
    },
    /** An answer with parts missing still counts: a repo the user can't see says nothing about the others. */
    query: <T>(question: string): T => {
      const asked = question.replaceAll(/\s+/g, " ").trim();
      // A repo's name, always in quotes, can hold any word.
      if (/\bmutation\b/i.test(asked.replaceAll(/"(?:[^"\\]|\\.)*"/g, "")))
        throw new Error("a reader asks, and changes nothing");
      const ran = gh.tries(["api", "graphql", "--hostname", site, "-f", `query=${asked}`]);
      const said = ran.out.trimStart().startsWith("{")
        ? gh.read<{ data?: T | null; errors?: { message: string }[] }>(ran.out)
        : {};
      if (said.data) return said.data;
      if (said.errors?.length) throw new Refused(`gh ${said.errors.map(({ message }) => message).join("\n")}`);
      throw gh.failed(ran);
    },
  };
}

export function gitlabReader(site: string, cwd: string): Reader {
  const glab = tool("glab", site, cwd);
  return {
    get: (route, pages = "all") =>
      glab.json([...["api", "--method", "GET", route, "--hostname", site], ...(pages === "all" ? ["--paginate"] : [])]),
  };
}
