import { join } from "node:path";
import { type PrSpec, world } from "../world.ts";

export const cart = (more: Partial<PrSpec> = {}): PrSpec => ({
  id: "01-cart-extras",
  title: "feat: Reward bigger orders",
  state: "building",
  branch: "feat/cart-extras",
  checks: ["test ! -f broken"],
  tasks: [
    {
      title: "Shipping",
      criteria: [
        ["An order of 50 or more ships free", false],
        ["An express order costs 12 to ship", false],
      ],
    },
    { title: "One-line summary", criteria: [["The summary of an empty order reads `No items`", false]] },
  ],
  ...more,
});

/** A plan being built on its branch, with one file changed and one new. */
export function building(more: Partial<PrSpec> = {}) {
  const w = world();
  const pr = cart(more);
  const folder = w.plan({ name: "cart-extras", prs: [pr] });
  w.git(["switch", "-qc", pr.branch]);
  w.write("shop.py", "total = 2\n");
  w.write("tests/test shipping.py", "");
  const today = w.sh("date +%Y-%m-%d").stdout.trim();
  // A task needs its own tests named; past the last one there are none to name.
  const proof = (options: string[]) =>
    /^- \[ \]/m.test(tasks()) && !options.some((option) => /^--(no-)?test$/.test(option)) ? ["--test", "true"] : [];
  const done = (files: string[], message = "feat: Ship big orders free", ...options: string[]) =>
    w.wbc([
      "done",
      message,
      "--why",
      "Shipping put people off",
      "--model",
      "Claude Haiku 5.5",
      ...proof(options),
      ...options,
      "--",
      ...files,
    ]);
  const head = () => w.git(["rev-parse", "HEAD"]);
  const files = () => w.git(["show", "--name-only", "--format=", "HEAD"]).split("\n").sort();
  const tasks = () => w.read(join(folder, `tasks/${pr.id}.md`));
  const status = () => w.read(join(folder, "status.md"));
  return { ...w, folder, today, done, head, files, tasks, status };
}
export const both = ["shop.py", "tests/test shipping.py"];
