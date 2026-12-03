A review file sits in `active/` while its PR is open, and in `merged/` or `closed/` beside it after. It's never deleted: it's the only record of what was raised and why.

The PR open, its file in `merged/` or `closed/` (a reopened PR) → `<this skill's base directory>/../../bin/vault-note.sh move <it> <active/>`, then `vault-note.sh set <its new path> status active`; review on with it, so the PR never has two.

The PR merged or closed → file its review away instead of reviewing. Told "post it" → post first, from [post.md](post.md)'s step 2 with no re-review, since both hosts take comments on a merged PR.

1. The file in none of the three folders → say so; stop.
2. Each worktree named for it (`${TMPDIR:-/tmp}/review-<repo>-<number>`, `${TMPDIR:-/tmp}/review-<related repo>-for-<repo>-<number>`): `git -C <it> worktree remove <it>`, never `--force` (one with changes stays, said). Remove `${TMPDIR:-/tmp}/review-post-<repo>-<number>/`.
3. The file → `vault-note.sh move <it> <merged/ or closed/, as view says>` (there already → it stays), then `vault-note.sh set <its path> status merged` or `closed`.
4. Reply: what went, the file's new path, and each thread of the user's still unresolved on it (`threads`).
