A URL in another repo → work in its checkout, each command starting `cd <it> &&`: the path `<this skill's base directory>/../../bin/related-repos.sh --origin <url>` prints (exit 1 → ask its path).

- Host: `<this skill's base directory>/../../bin/host.sh` (exit 2 → say the repo has no `origin` remote; stop; exit 1 → ask) → [github.md](github.md) or [gitlab.md](gitlab.md); remote commands only from its table.
- File: `<<this skill's base directory>/../../bin/record-dir.sh --write reviews>/active/<repo>-<number>.md` (exits 2 → stop), `<repo>` from `<this skill's base directory>/../../bin/repo-name.sh`, made by `<this skill's base directory>/../../bin/vault-note.sh new review <repo>-<number> <that active/ folder's full path>`, per [file.md](file.md).
- After writing or editing a `.md` file: `<this skill's base directory>/../../bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.
- Code: `fetch-ref`, then `git worktree add --detach ${TMPDIR:-/tmp}/review-<repo>-<number> <head sha>` (exists → check out the head there); read code only there. Never `--force`.

Each save hands `vault` the file, its repo, the ticket as a full link, and for `about` the research read and the plan whose note lists the PR's exact branch (several → the `active` one, else none), the branch in a quoted heredoc:

```sh
<this skill's base directory>/../../bin/vault-find.sh --type plan "$(cat <<'EOF'
<branch>
EOF
)"
```

No finding goes to a hub while the PR is open: the next review reads the hub.

## Filing away

The file sits in `active/` while its PR is open, then in `merged/` or `closed/` beside it, never deleted; an open PR's file found there → moved back, `status` `active`. Merged or closed → file it away instead of reviewing (told "post it" → post.md's step 2 first): no file in `active/`, `merged/` or `closed/` → say so; stop; already filed → it stays. Else `<this skill's base directory>/../../bin/file-review.sh <file> merged|closed`: it removes the review's worktree (never by force: a `kept` line says why) and post folder, moves the file and sets its `status`. Reply: what went, its new path, and the user's threads still unresolved.

## Review

Head = `reviewed_at` → steps 3–6 only, for thread changes the file lacks; none → refresh Goal, Fit and Status per file.md and reply with them, saying it's current, then step 6 unless posting. Else every step, a small change too:

1. Context: the lookup; then `view`, `comments` and `threads`, each run, a new PR's too: the ticket the title or body names, else `<this skill's base directory>/../../bin/branch-ticket.sh <branch>` (`ticket` skill); the description; general comments but ours; each thread.
2. Draft, per SKILL.md's Draft: the worktree; the base `git merge-base <head sha> origin/<base branch>`, fetched; the ticket, description and those comments; the host's `permalink` form at the head sha (a related repo's: at its `origin/<default>` sha, under its `origin`'s web URL).
   Into an existing file: a draft making a finding's point is that finding, keeping its number, wording, note lines and `posted:`, updated only for what the head changed; one matching `## Withdrawn` → dropped. A finding no draft repeats, fixed at the head → `## Resolved`, with `resolve: <thread url>` while our thread on it is open and no later reply awaits an answer; else kept.
3. Threads: each unresolved one a finding, per post.md's Threads.
4. Prove, per SKILL.md's Prove, a thread finding's claim being its thread's about the code. Thread findings are never dropped: a disproven one → correct `Thread:`; on a posted thread, judge only it and the Reply draft; a failing Reply draft → `Nothing to add: <why>`.
5. Write the file, findings blocking first; a re-review numbers on from the file's highest: posted comments carry their number. Reply: Goal, Fit and Status, the file's path and the PR's URL, then step 6 in that same reply.
6. Walk now, unasked: post.md's `## Walk`, its first entry in that same reply, in that format. Only when posting, given `no walk`, or run by another skill: end with `/wbc:review <url>` to go through it instead.

"Post it" → post.md.
