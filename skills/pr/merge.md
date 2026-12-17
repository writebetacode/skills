1. `checks` fail, or after a fetch the local branch has commits `origin/<branch>` lacks → report; stop (merging deletes it).
2. Squash unless the caller asks for a merge commit. Squash message:
   - Subject: the PR title, plus `(#<n>)` on GitHub when `origin/<base>`'s recent subjects end that way.
   - Body: the ≤5 most important why-bullets from its commits.
   - Trailers (this message replaces the host's credit lines): its commits' `Co-Authored-By` lines, copied exactly, newest per email (no email → per model); then `Co-Authored-By: <name> <email>` for each other author of a squashed commit (merges aside) not yet credited; never you (`git config user.email`).
3. `merge`; refused → say why; stop.
4. `<this skill's base directory>/../../bin/prune-merged.sh <branch>`; say what it kept and why.
