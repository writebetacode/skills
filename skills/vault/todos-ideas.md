- Add a to-do or save an idea, in the user's words, one call:

  ```sh
  <this skill's base directory>/../../bin/wbc vault save --todo '<title>' --repo <a checkout's path> --about <hub or idea> - <<'EOF'
  <the rest of what they said>
  EOF
  ```

  An idea: `--idea <2–4 kebab-case words>` for `--todo`. `--repo` and `--about` only where it's about one. Exit 1, others may say the same → read them: one does → point to it; stop; else again with `--anyway`. No idea kind → say so, in its words; save nothing.
- Docs they ask to keep with an idea → files in its folder. It or its docs changed → `<this skill's base directory>/../../bin/wbc vault save <idea>`.
- Done, start building, drop → `<this skill's base directory>/../../bin/wbc vault save '<its name>' --status done|building|dropped`. Which one unclear → `<this skill's base directory>/../../bin/wbc vault find --type todo --status open <their words>` (an idea: `--type idea`); several fit → ask which (`same-page`).
- Listing → `<this skill's base directory>/../../bin/wbc vault find --type todo --status open` (or the status asked), or `--type idea`, each with its status.
- Asked to delete an idea → delete nothing; say it's theirs to delete, folder and all.
