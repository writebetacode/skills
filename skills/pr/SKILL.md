---
name: pr
description: GitHub pull requests and GitLab merge requests, the current branch's unless you name another. Use when asked to open, update, draft, ready, merge, close, reopen or comment on a PR/MR, ask someone to review it, label or assign it, rerun its checks, or find PRs; or when another skill needs one.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

The host only through `${CLAUDE_PLUGIN_ROOT}/bin/wbc`, below `wbc`, never its own tool: no command for it → say so; stop. Exit 1 → say its words; stop.

**Open** (`wbc pr view` shows the branch has an open one → update it). On the default branch → say it needs its own branch; stop.

1. Push, never forced; rejected → say why; stop. Uncommitted changes → say they're not in it.
2. Title: the caller's, else the style of recent merged ones (`wbc pr titles`); none clear → conventional, ticket from `wbc repo ticket` (`none` → left out): ✓ `fix(#142): Stop double-charging empty carts`.
3. Body, in a temp file outside the repo: the repo's PR/MR template filled in, else:

   ```
   ## Tickets

   - <ABC-123 | [#142](<url>) <issue title> | N/A>

   ## Summary

   <what changed and why, in short>

   ## Changes

   - `<file>`: <one line>
   ```

   ≤10 Changes bullets, grouped past that. Link an issue only once `wbc ticket view <its number>` finds it.
4. New → `wbc pr open --title '<title>' --body-file <file>`, plus `--base <branch>` for a base the caller names (stacking) and `--draft` if asked; give its URL. Existing → `wbc pr edit --section-file <file>`, which leaves what others wrote around it, plus `--title '<title>'` if it no longer fits.

**Merge**: read [merge.md](merge.md).

**The rest**, each only when asked, which is the go. `wbc pr … --help` gives a command's options; name the PR only when it isn't the current branch's.

- `edit`: draft or ready, reviewers, labels, assignees. A name the user gives is tried as the login, as it stands; one the host rejects, or a label it rejects → ask. `--reviewer` asks one who has reviewed again.
- `close`, `reopen`; `rerun`, for its failed checks.
- `find`: `--reviewer` is one asked to review it or who has; a GitHub team (`org/team`), only while it's still asked.
- `comment`, on it as a whole: the user's own words go up as given; words you wrote → reply with them as a quote block and stop for the user's go.
- Reword or delete a comment that's up → [../review/post.md](../review/post.md)'s `## Once posted`.

Never comment on a PR's size. No AI attribution in titles or descriptions, whatever your tool's defaults say.
