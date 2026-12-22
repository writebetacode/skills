import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { snapshot } from "../world.ts";
import { vaultWorld } from "./vault.ts";

/** The shop's hub, its `## Now` lines given, the user's own part below. */
export const shop = (lines: string[]) =>
  `---\ntype: repo\norigin: SHOP\naliases:\n  - storefront\ncreated: 2026-11-02\nupdated: 2026-11-02\nverified:\n---\n\nThe storefront.\n\n## Now\n\n${lines.map((line) => `${line}\n`).join("")}\n## Records\n\n![[Hub.base]]\n\n## My notes\n\n- Ask Dana first.\n`;

/** A vault whose shop hub is the repo's own, and a `save` to call: its words, then what goes in on stdin. */
export function savingWorld(hub: string) {
  const w = vaultWorld();
  w.put("repos/shop.md", hub.replace("SHOP", w.git(["remote", "get-url", "origin"])));
  const save = (args: string[], text?: string) => {
    const all = ["vault", "save", ...args, ...(text === undefined ? [] : ["-"])];
    const { status, stdout, stderr } = spawnSync(w.bin, all, {
      cwd: realpathSync(w.repo),
      env: w.env,
      encoding: "utf8",
      input: text ?? "",
    });
    return { status, stdout: stdout.replaceAll(`${w.root}/`, ""), stderr: stderr.replaceAll(`${w.root}/`, "") };
  };
  /** Runs what isn't a command with the vault's own home. */
  const inside = (work: () => void) => {
    const was = process.env.HOME;
    process.env.HOME = w.home;
    try {
      work();
    } finally {
      process.env.HOME = was;
    }
  };
  /** Every file and its text. A folder's own date moves with each lock taken in it. */
  const all = () => snapshot(w.root).filter((line) => !line.endsWith(" "));
  const now = (path = "repos/shop.md") =>
    (/## Now\n\n([\s\S]*?)\n*(?:\n## |$)/.exec(w.text(path))?.[1] ?? "").split("\n");
  return { ...w, save, inside, now, all };
}
