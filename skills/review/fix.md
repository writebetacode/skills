The user's own change: asking for the review was the go to fix what it found, commit, push, and answer and resolve each thread the push fixed. Opening a PR, merging and any other reply still wait for theirs. `wbc`: `<this skill's base directory>/../../bin/wbc`. Each `.md` file you write or edit → `wbc lint <file>…`, fixed until clean.

Fix every finding, and every thread's point that holds, but these, left for the reply:

- `possibly withdraw:`, or one you think wrong
- one only the user can settle: which behaviour they want, a fact only they have, or what the ticket and the PR's description disagree on, since either can be wrong
- one outgrowing this PR, `plan`'s to take on

1. Where: the checkout that has the branch out, never switching one to it. None has → the `code:` folder: `git switch <branch>`, then `git switch --detach` once pushed, so a copy doesn't hold the branch. A PR's: `git pull --ff-only` first; it can't → say so; stop.
2. A code change here: a test failing for the reason, then the least code that passes, the way the repo already does it (its rules, helpers, names and places), and docs in the fewest words that read easily, each doc it makes untrue fixed; reread the fix's own diff for anything unlike the repo's rules or code, or more than it needs, and change it; then the full suite, the formatter on its files and the linter. Never weaken a test. A finding's own repro is its test; a finding no test can fail for (a convention, smaller code, wording) → the suite passes before and after.
3. What the fixes make untrue outside the repo, or a finding shows wrong there, changed in that part only:
   - The branch's plan (a PR's: `wbc review start`'s `plan:`; local: `wbc vault find --type plan '<branch>'`, the one listing that branch as its own): its ticket file and unbuilt tasks, by hand: `plan`'s revision would unapprove it and ask the user again.
   - The ticket as filed: `ticket` skill, edit.
4. `commit` skill, one commit, naming only the files the fixes changed. Something staged before you started, or a file a fix touches changed already then → leave the fixes uncommitted: a commit would take that work in.
5. `git push`, never forced. Not pushed, and the reply says why: a check still failing, a branch not on `origin` yet, the default branch, or commits there the PR lacked, which nobody reviewed. Pushed, with a PR → `pr` skill: its title and description, where the fixes made them untrue.
6. Pushed → each thread whose whole point it fixed, whoever opened it: `wbc thread reply <thread's URL> --body-file <file>`, saying what changed and in which commit, then `wbc thread resolve <thread's URL>`. Not pushed, or part of its point open → its `Reply draft:` says where it stands; the thread stays open.
7. A PR's review file: each finding fixed → `## Resolved`, a thread's with its reply's `posted:`. `reviewed_at` stays at the commit reviewed, so the next review covers the fixes.

Reply: a PR's Goal, Fit and Status, its file's path and URL; each finding fixed (what was wrong, what changed, its test as `path:line`), and what else changed (description, plan, ticket); the commit, pushed or not; each thread resolved, linked; each finding left, with its `proof:` and why; each `Reply draft:` word for word, saying a go posts them; `## Not checked`. Last, through `same-page`, the first of those only the user can settle, the ticket's words and the description's both quoted where they disagree; their answer → fixed the same way.

A go for the drafts → `wbc thread reply <thread's URL> --body-file <file>` each, then its `posted:` line, and no resolving: whoever asked says when those are settled.
