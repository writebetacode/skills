A PR review: SKILL.md's Draft and Prove, with what only a PR needs around them. A URL in another repo → that repo's checkout is the repo for everything here: the `<this skill's base directory>/../../bin/related-repos.sh` path whose `origin` is it (none → ask its path), each command one call starting `cd <it> &&` (the shell's folder resets).

- Host: `<this skill's base directory>/../../bin/host.sh` (exit 2 → say the repo has no `origin` remote; stop; exit 1 → ask) → [github.md](github.md) or [gitlab.md](gitlab.md); remote commands only from its table.
- File: `<<this skill's base directory>/../../bin/record-dir.sh --write reviews>/active/<repo>-<number>.md` (exits 2 → stop), `<repo>` from `<this skill's base directory>/../../bin/repo-name.sh`, made by `<this skill's base directory>/../../bin/vault-note.sh new review <repo>-<number> <active/>`, in [file.md](file.md)'s form.
- After writing or editing a `.md` file: `<this skill's base directory>/../../bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.
- Code: `fetch-ref`, then `git worktree add --detach ${TMPDIR:-/tmp}/review-<repo>-<number> <head sha>` (exists → `git -C <it> checkout --detach <head sha>`); read code only there. Never `--force`.

The lookup, for SKILL.md's vault line: the PR's ticket or feature and its repo; read the feature's hub and the research notes it links, never this PR's review file or a hub line linking it. Each save (step 5's write, each filing away) hands `vault` the file, its repo, the ticket as a full link, and for `about` the research notes read and the plan whose note lists the PR's exact branch (several → the `active` one; none, or still several → none), found with the branch in a quoted heredoc, since its author picks the name and the shell would run a `$( )` in it:

```sh
<this skill's base directory>/../../bin/vault-find.sh --type plan "$(cat <<'EOF'
<branch>
EOF
)"
```

No claim from its findings goes to a hub while the PR is open: the next review reads the hub. A merge hands the feature's hub one line: what merged, the PR's full link, the date (an `opened` line for that PR → updated in place).

## Filing away

The file sits in `active/` while its PR is open, then in `merged/` or `closed/` beside it, never deleted: it's the only record of what was raised and why. `view` says open but the file is in `merged/` or `closed/` → `vault-note.sh move <it> <active/>`, `vault-note.sh set <new path> status active`; review on. Merged or closed → file it away instead of reviewing; told "post it" → post first, from post.md's step 2, since both hosts take comments on a merged PR:

1. No file in any of the three → say so; stop.
2. Its worktree (`${TMPDIR:-/tmp}/review-<repo>-<number>`) → `git -C <it> worktree remove <it>`, never `--force` (one with changes stays, said); remove `${TMPDIR:-/tmp}/review-post-<repo>-<number>/`.
3. `vault-note.sh move <file> <merged/ or closed/>` (there already → stays), then `vault-note.sh set <its path> status merged` or `closed`.
4. Reply: what went, the file's new path, and each of the user's threads still unresolved (`threads`).

## Review

Head = the file's `reviewed_at` → steps 3–6 only, for thread changes the file lacks; none → rewrite Goal, Fit and Status per file.md, reply that it's current with them, then step 6 unless posting. Else every step:

1. Context: the lookup; the ticket named in the title, body or branch (`ticket` skill: view); the description; general comments (`comments`), less ours (`<!-- review:<N> -->`); the diff.
2. Draft, per SKILL.md's Draft: the checkout is the worktree; the base `git merge-base <head sha> origin/<base branch>`, fetched first; the temp files are the ticket, description and those comments; the spec folders are the worktree's; also the host's `permalink` form at the head sha (a related repo's: its `origin/<default>` sha, under `origin`'s web URL); the notes are those step 1 read.
   A file already there → merge into it: a draft making a finding's point → that finding, keeping its number, wording (the user may have edited it), note lines and `posted:`, updated only for what the head changed, and dropping `walked:` if what it posts changed (lines or sha alone → not a changed finding). A draft matching a `## Withdrawn` entry → dropped. A finding no draft repeats → checked at the head: fixed → `## Resolved`, plus `resolve: <thread url>` when we posted it on a thread still open, unless a reply after ours there still needs an answer: then step 3 drafts it and the thread stays open; else kept.
3. Threads, per [post.md](post.md).
4. Prove, per SKILL.md's Prove. Thread findings are never dropped, a disproven one included: correct `Thread:`, and on a posted thread judge only it and the Reply draft; a failing Reply draft → `Nothing to add: <why>`.
5. Write the file: Goal, Fit and Status, then findings numbered blocking first; a re-review numbers on from the file's highest, never renumbering, since posted comments carry their number. Reply: Goal, Fit and Status, then the file's path and the PR's URL.
6. Walk, per post.md. `no walk` in your arguments, or another skill running you → none: end with `/wbc:review <url>` to go through it.

"Post it" → post.md.
