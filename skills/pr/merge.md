1. `checks`; any failure → report; stop. Fetch; the local branch has commits `origin/<branch>` lacks → report; stop (merging deletes it).
2. Squash unless the caller asks for a merge commit. Squash message:
   - Subject: the PR title, plus `(#<n>)` on GitHub when `origin/<base>`'s latest commits end that way (its default, which people and tools find the PR by).
   - Body: the ≤5 most important why-bullets from the squashed commits.
   - Trailers (this message replaces the credit lines the host would add): for squashed `Co-Authored-By` lines with `<email>`, the newest line per email, copied exactly; for model `Co-Authored-By` lines without an email, the newest line per model name (everything before `(`), copied exactly; then `Co-Authored-By: <name> <email>` for each other author of a squashed commit (`git log --no-merges --format='%an <%ae>' origin/<base>..origin/<branch>`) not yet credited, never you (`git config user.email`). None → no trailer.
3. `merge`, deleting the remote branch; refused → report why; stop.
4. `<this skill's base directory>/../../bin/prune-merged.sh <branch>`; say what it kept and why.
