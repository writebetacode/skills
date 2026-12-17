1. `checks` fail, or after a fetch the local branch has commits `origin/<branch>` lacks → report; stop (merging deletes it).
2. Squash unless the caller asks for a merge commit. Its message: `<this skill's base directory>/squash-message.sh --bullets <base> <branch>` prints the commits' why-bullets; pick the ≤5 most important and pipe them, in a quoted heredoc, into `<this skill's base directory>/squash-message.sh <base> <branch> <PR title> <body file> [<n>, GitHub only]`. It prints the subject and writes the body: those bullets, then one credit line per co-author and other author, never you, in place of the host's. Exit 1 or 2 → its words; stop.
3. `merge`; refused → say why; stop.
4. `<this skill's base directory>/../../bin/prune-merged.sh <branch>`; say what it kept and why.
