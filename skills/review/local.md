Local review of uncommitted changes, or of a branch's commits when nothing is uncommitted: no PR, host commands, worktree, file, threads or posting.

- Diff: `git diff HEAD` plus untracked files; nothing uncommitted → the branch's commits, `git diff origin/<default>...HEAD` (`<default>`: `<this skill's base directory>/../../bin/default-branch.sh`), unless a skill asked for the uncommitted changes: then `No findings.` Code and specs from the current checkout.
- Review steps 1–4, the spec, ticket and task files and caller's ACs (else the request) standing in for ticket and description; score nothing: every finding goes to the checker, which decides what's worth raising. With a spec, ticket or task, also: each AC has a test failing without the change; the code follows the spec's Decisions and the task's how.
- Step 6, the checkout as worktree; as a subagent → skip it: your caller runs the checker.
- Reply with only the survivors (as a subagent: every finding) in [file.md](file.md)'s form (heading, The ask, context, Example; citations plain `file:line`), numbered blocking first, or `No findings.`; then each related repo's worktree or clone read, one path per line.
