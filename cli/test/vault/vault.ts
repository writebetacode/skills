import { existsSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { localDay } from "../../src/vault/check.ts";
import { type Running, world } from "../world.ts";

export const today = localDay();

/** A stand-in for Obsidian's command-line tool, which does what `$HOME/obsidian` says: work, wait, fail, or hang. */
const OBSIDIAN = `#!/bin/sh
echo "$*" >> "$HOME/obsidian-said"
case $(cat "$HOME/obsidian") in
  hang) trap '' TERM; sleep 30 ;;
  wait) sleep 1 ;;
  fail) echo "Error: it didn't work"; exit 0 ;;
esac
value() { printf '%s' "\${1#*=}"; }
case $1 in
  vault) pwd ;;
  folders) find . -type d | sed 's|^\\./||' ;;
  plugins:enabled) echo bases ;;
  move) mv "$(value "$2")" "$(value "$3")" ;;
  create) sed "s/{{title}}/by the app/" "templates/$(value "$3").md" > "$(value "$2")" ;;
  property:set) sed "s|^$(value "$3"):.*|$(value "$3"): $(value "$4")|" "$(value "$2")" > "$HOME/note" && cat "$HOME/note" > "$(value "$2")" ;;
  unresolved) printf 'ghost\\t1\\trepos/shop.md\\n' ;;
  orphans | deadends) echo repos/shop.md ;;
esac
`;

/** A vault with ideas on and the shop's hub, and `wbc vault` to call: what it printed, or `<status>: <why>`. */
export function vaultWorld(app?: "work" | "fail" | "hang", running?: Running[]) {
  const made = world(running ? { running } : {});
  const w = { ...made, vault: realpathSync(made.vault), repo: realpathSync(made.repo) };
  const put = (path: string, text: string) => w.write(path, text, w.vault);
  const note = (path: string, type: string, more = "", body = "Some text.\n") =>
    put(path, `---\ntype: ${type}\n${more}---\n\n${body}`);
  put("Vault guide.md", "Guide.\n");
  note("templates/idea.md", "idea");
  note("repos/shop.md", "repo", "aliases:\n  - storefront\n");
  if (app) {
    writeFileSync(join(w.home, "obsidian"), app);
    writeFileSync(join(w.top, "tools/obsidian"), OBSIDIAN, { mode: 0o755 });
    writeFileSync(
      join(w.home, ".claude/CLAUDE.md"),
      "## Vault\n- Knowledge: ~/my vault (Obsidian, with its command-line tool)\n",
    );
    put(".obsidian/app.json", '{ "alwaysUpdateLinks": true }');
    put(".obsidian/templates.json", '{ "folder": "templates" }');
  }
  const vault = (args: string[], cwd = w.repo) => {
    const { status, stdout, stderr } = w.wbc(["vault", ...args], cwd);
    const answer = status ? `${status}: ${stderr.trimEnd().split("\n")[0]}` : stdout.trimEnd();
    return answer.replaceAll(`${w.vault}/`, "");
  };
  const text = (path: string) => w.read(join(w.vault, path));
  const has = (path: string) => existsSync(join(w.vault, path));
  const said = () => (existsSync(join(w.home, "obsidian-said")) ? w.read(join(w.home, "obsidian-said")) : "");
  return { ...w, root: w.vault, put, note, vault, text, has, said };
}
