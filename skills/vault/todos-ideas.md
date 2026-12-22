To-dos and ideas save as records, per [save.md](save.md), with no `## Now` lines:

- Add a to-do or save an idea → `<this skill's base directory>/../../bin/wbc vault find --type todo --status open` (an idea: `--type idea <words>`); one saying the same → report it; stop. Else save it: `new todo <title>`, or `new idea <name>` in 2–4 kebab-case words; its body, above `## My notes` (an idea: `## Files`), in the user's words. `new idea` refused → say so, in its words, suggesting `/wbc:setup`; save nothing.
- An idea links no hub but its repos' existing ones. Docs they ask to keep with it → files in its folder. A change to an idea or its docs → save.md steps 1, 3 and 5.
- Done, start building, drop → save.md steps 1 and 3, with `status` `done`, `building` or `dropped`. Which one unclear → the same `wbc vault find`, with their words; several fit → ask which (`same-page`).
- Listing → `wbc vault find --type todo --status open` (or the status asked), or `--type idea`, each with its status.
- Asked to delete an idea → delete nothing; say it's theirs to delete, folder and all.
