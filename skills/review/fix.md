The user's own change: asking for the review was the go to fix what it found, commit, push, and answer and resolve each thread the push fixed. Opening a PR, merging and any other reply still wait for theirs. `wbc`: `<this skill's base directory>/../../bin/wbc`. Each `.md` file you write or edit → `wbc lint <file>…`, fixed until clean.

Fix every finding, and every thread's point that holds, but these, left for the reply:

- `possibly withdraw:`, or one you think wrong
- one only the user can settle: which behaviour they want, a fact only they have, or what the ticket and the PR's description disagree on, since either can be wrong
- one outgrowing this PR, `plan`'s to take on

1. Where: the checkout that has the branch out, never switching one to it. None has → the `code:` folder, `git switch <branch>` there, and `git switch --detach` once pushed, so the branch isn't held by a copy. A PR's: `git pull --ff-only` first; it can't → say so; stop.
2. A code change here: a test failing for the reason, then the least code that passes, the way the repo already does it (its rules, helpers, names and places), and docs in the fewest words that read easily, each doc it makes untrue fixed; read the fix's own diff against the repo's rules and the code around it, and change what's unlike them or more than it needs; then the full suite, the formatter on its files and the linter. Never weaken a test. A finding's own repro is its test; a finding no test can fail for (a convention, smaller code, wording) → the suite passes before and after.
3. What the fixes make untrue outside the repo, or a finding shows wrong there, changed in that part only:
   - The branch's plan (`wbc vault find --type plan '<branch>'`, the one listing that branch as its own): its ticket file and its unbuilt tasks, by hand. Never through `plan`: its revision unapproves the plan and asks the user again.
   - The ticket as filed: `ticket` skill, edit.
4. `commit` skill, one commit, staging by path only what the fixes changed. Anything staged before you started, or uncommitted changes from then in a file a fix touches → leave the fixes uncommitted, since a commit would take that unfinished work in.
5. `git push`, never forced. Not pushed, and the reply says why: a check still failing, a branch not on `origin` yet, the default branch, or commits there the PR lacked, which nobody reviewed. Pushed, with a PR → `pr` skill: update its title and description where the fixes made them untrue.
6. Pushed → each thread whose whole point it fixed, whoever opened it: `wbc thread reply <thread's URL> --body-file <file>`, saying what changed and in which commit, then `wbc thread resolve <thread's URL>` (a general comment has nothing to resolve). Not pushed, or part of its point open → its `Reply draft:` says where it stands, and the thread stays open.
7. A PR's review file: each finding fixed → `## Resolved`, a thread's with its reply's `posted:`. `reviewed_at` stays at the commit reviewed, so the next review covers the fixes.

Reply: a PR's Goal, Fit and Status, its file's path and URL; each finding fixed, with what was wrong, what changed and its test, if any, as `path:line`; the commit, and whether it's pushed; each thread answered and resolved, linked; what changed in the description, plan and ticket; each finding left, with its `proof:` and why; each `Reply draft:` word for word, saying a go posts them; `## Not checked`. Last, the first of those only the user can settle, through `same-page`, the ticket's words and the description's both quoted where they disagree; their answer → fixed the same way.

A go for the drafts → `wbc thread reply <thread's URL> --body-file <file>` each, then its `posted:` line, and no resolving: whoever asked says when those are settled.
