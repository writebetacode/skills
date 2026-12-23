// Shared by the tests of a plan's specs: planning and approving them, then building with them.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { cart, type PrSpec, type World } from "../world.ts";

export const CART = "# Cart\n\nFree from 50.\n\nTen percent off over 100.\n";
export const start = (name = "cart-extras") => ["start", name, "--check", "true"];
export const credit = ["--model", "Claude Haiku 5.5"];
export const specsOnly = (more: Partial<PrSpec> = {}) =>
  cart({ tasks: [{ title: "Specs", criteria: [["specs ship (docs only: no new test)", false]] }], ...more });

/** A plan whose checkout is open and whose cart spec is written there, not approved. */
export function drafted(w: World, prs = [cart()]) {
  const folder = w.plan({ name: "cart-extras", spec: "draft", prs });
  const opened = w.wbc(["plan", "open", "cart-extras"]);
  assert.equal(opened.status, 0, opened.stderr);
  const tree = w.tree("cart-extras", prs[0]?.id);
  w.write("docs/specs/cart.md", CART, tree);
  const status = () => w.read(join(folder, "status.md"));
  const approve = (...files: string[]) =>
    w.wbc(
      ["plan", "approve", "cart-extras", ...credit, "--", ...(files.length ? files : ["docs/specs/cart.md"])],
      tree,
    );
  return { folder, tree, status, approve, opened: opened.stdout };
}
/** Someone else's change to a file, merged on origin. */
export function elsewhere(w: World, path: string, text: string) {
  const other = join(w.top, "other");
  if (!existsSync(other)) w.git(["clone", "-q", join(w.top, "origin.git"), other]);
  w.write(path, text, other);
  w.commit(`docs: Change ${path}`, other);
  w.git(["push", "-q", "origin", "main"], other);
}
