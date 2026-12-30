The host only through `<this skill's base directory>/../../bin/wbc`, below `wbc`, never its own tool; `<pr>` is the PR's number, URL or branch. A URL in another repo → work in its checkout, each command starting `cd <it> &&`: the path `wbc repo related --origin <url>` prints (exit 1 → ask its path).

- File: `<wbc vault records reviews>/active/<repo>-<number>.md` (exit 1 → its words; stop), `<repo>` that folder's name; not there → `wbc vault new review <number>` makes it, per [file.md](file.md).
- Each `.md` file you write or edit → `wbc lint <file>…`, fixed until clean.
- Code: `wbc pr fetch <pr>` checks its head out in a copy of its own; read code only in the `code:` folder it prints.

Each save hands `vault` the file, its repo, the ticket as a full link, and for `about` the research read and the plan whose note lists the PR's exact branch as its own, not after a `from`, which can be another plan's (several → the `active` one, else none), the branch in a quoted heredoc:

```sh
wbc vault find --type plan "$(cat <<'EOF'
<branch>
EOF
)"
```

No finding goes to a hub while the PR is open: the next review reads the hub.

## Filing away

The file sits in `active/` while its PR is open, then in `merged/` or `closed/` beside it, never deleted; an open PR's file found there → moved back, `status` `active`. Merged or closed → file it away instead of reviewing (told "post it" → post.md's step 2 first): no file in any of the three → say so; stop; already filed → it stays. Else `wbc review file <file> merged|closed`: it removes the review's copy of the code (never by force: a `kept` line says why), moves the file, sets its `status` and saves it. Reply: what went, its new path, and the user's threads still unresolved.

## Review

Head = `reviewed_at` → steps 3–5 only, for thread changes the file lacks; none → refresh Goal, Fit and Status per file.md and reply with them, saying it's current, then step 5 unless posting. Else every step:

1. Context: the lookup; then `wbc pr view <pr>` and `wbc pr threads <pr>`: the ticket, from its `tickets:` line, which can hold words only shaped like a key (`ticket` skill); the description; general comments but ours; each thread.
2. Draft, per SKILL.md's Draft: the `code:` folder, `base:` and `permalink:` form `wbc pr fetch` printed (a related repo's: at its `origin/<default>` sha, under its `origin`'s web URL); the ticket, description and those comments; the file's `reviewed_at`, if set, as the commit last reviewed.
   Into an existing file: a draft making a finding's point is that finding, keeping its number, wording, note lines and `posted:`, updated only for what the head changed; one matching `## Withdrawn` → dropped. A finding no draft repeats, fixed at the head → `## Resolved`, with `resolve: <thread url>` while our thread on it is open and no later reply awaits an answer; else kept.
3. Threads: each unresolved one a finding, per post.md's Threads.
4. Write the file, findings blocking first; a re-review numbers on from the file's highest: posted comments carry their number. Reply: Goal, Fit and Status, the file's path and the PR's URL, then step 5.
5. The user's own to fix, per SKILL.md's What follows → [fix.md](fix.md), its reply in place of step 4's. Else walk: post.md's `## Walk`, its first entry in this reply. Only when posting, given `no walk`, or run by another skill: end with `/wbc:review <url>` to go through it instead.

"Post it" → post.md.
