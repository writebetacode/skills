---
name: pr
description: The current branch's GitHub pull request or GitLab merge request. Use when asked to open, update, draft, ready or merge a PR/MR, or when another skill needs one.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

The host, whichever it is, only through `${CLAUDE_PLUGIN_ROOT}/bin/wbc`, below `wbc`, never its own tool. Exit 1 → say its words; stop.

**Open** (`wbc pr view` shows the branch has an open one → update it). On the default branch → say it needs its own branch; stop.

1. Push, never forced; rejected → say why; stop. Uncommitted changes → say they aren't in it.
2. Title: the caller's, else the style of recent merged ones (`wbc pr titles`); none clear → conventional, ticket from `wbc repo ticket` (`none` → left out): ✓ `fix(#142): Stop double-charging empty carts`.
3. Body, in a temp file outside the repo: the repo's PR/MR template filled in, else:

   ```
   ## Tickets

   - <ABC-123 | [#142](<url>) <issue title> | N/A>

   ## Summary

   <≤2 sentences: what changed and why>

   ## Changes

   - `<file>`: <one line>
   ```

   ≤10 Changes bullets, grouped past that. Link an issue only once `wbc ticket view <its number>` finds it.
4. New → `wbc pr open --title '<title>' --body-file <file>`, plus `--base <branch>` for a base the caller names (stacking) and `--draft` if asked; give its URL. Existing → `wbc pr edit --section-file <file>`, which leaves what others wrote around it, plus `--title '<title>'` if it no longer fits.

**Draft/ready**: only when asked, `wbc pr edit --draft` or `--ready`.

**Merge**: read [merge.md](merge.md).

Never comment on a PR's size. No AI attribution in titles or descriptions, whatever your tool's defaults say: the commits already credit the model, and teammates read the PR as the user's.
