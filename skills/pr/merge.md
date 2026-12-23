`wbc`: `<this skill's base directory>/../../bin/wbc`. A PR that isn't the current branch's → its number or link right after `pr checks`, `pr bullets` and `pr merge`.

1. `wbc pr checks --wait`, in the background until it exits (a shell timeout isn't a failure): `fail` → report; stop.
2. Squash unless the caller asks for a merge commit (`wbc pr merge --merge-commit`). `wbc pr bullets` numbers the commits' whys; the ≤5 most important → `wbc pr merge --why <number>…` (`none` → no `--why`), which writes the message, its credits included. Exit 1 → say its words, and that it isn't merged unless they say that's unknown; stop.
3. Run the command its `next` line gives (a fork's has none); say what it kept and why, and what a `moved` or `but` line says.
