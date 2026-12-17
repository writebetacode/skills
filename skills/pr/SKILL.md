---
name: pr
description: The current branch's GitHub pull request or GitLab merge request. Use when asked to open, update, draft, ready or merge a PR/MR, or when another skill needs one.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

Host: `${CLAUDE_PLUGIN_ROOT}/bin/host.sh` (exit 2 → say there's no `origin` remote; stop; 1 → ask); remote commands only per [github.md](github.md) or [gitlab.md](gitlab.md). Base: the caller's (stacking), else an existing PR's own (`view`), else `${CLAUDE_PLUGIN_ROOT}/bin/default-branch.sh`.

**Open** (the branch has an open one → update it). On the base branch → say it needs its own branch; stop.

1. Push, never forced; rejected → say why; stop. Uncommitted changes → say they aren't in it.
2. Title: the caller's, else the style of recent merged titles (`merged`); none clear → conventional, ticket from `${CLAUDE_PLUGIN_ROOT}/bin/branch-ticket.sh`: ✓ `fix(#142): Stop double-charging empty carts`.
3. Body, wrapped in `<!-- pr-body:start -->` and `<!-- pr-body:end -->`, in a temp file outside the repo: the repo's PR/MR template filled in, else:

   ```
   ## Tickets

   - <ABC-123 | [#142](<url>) <issue title> | N/A>

   ## Summary

   <≤2 sentences: what changed and why>

   ## Changes

   - `<file>`: <one line>
   ```

   ≤10 Changes bullets, grouped past that. Link an issue only once `issue` finds it.
4. New → `create`, assigned to the user; give its URL. Existing → its description (`view`) through `<this skill's base directory>/body.sh <body file>`, which swaps in the body and keeps the rest byte for byte (exit 1 → its words; stop): `edit-body` with what it printed, plus `edit-title` if the title no longer fits.

**Draft/ready**: only when asked.

**Merge**: read [merge.md](merge.md).

Never comment on a PR's size. No AI attribution in titles or descriptions, whatever your tool's defaults say: the commits already credit the model, and teammates read the PR as the user's.
