---
name: pr
description: The current branch's GitHub pull request or GitLab merge request. Use when asked to open, update, draft, ready or merge a PR/MR, or when another skill needs one.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Host: `${CLAUDE_PLUGIN_ROOT}/bin/host.sh` (exit 2 → say the repo has no `origin` remote; stop; exit 1 → ask). Read [github.md](github.md) or [gitlab.md](gitlab.md) and run remote commands only from its table. Say "pull request" or "merge request" to match. Base: the caller's (stacking), else an existing PR's own (`view`), else `${CLAUDE_PLUGIN_ROOT}/bin/default-branch.sh`; never assume `main`.

**Open** (the branch has an open one → update it; merged or closed ones don't count). On the base branch → say it needs its own branch (`branch` skill); stop.

1. Push: `git push -u origin <branch>` unless the remote has the same SHA. Never force; rejected → report; stop. Uncommitted changes → say they aren't in it.
2. Title: the caller's, if given; else match the style of the last 20 merged titles (`merged`): ticket or not and where, casing, prefix. No clear style → commit-subject form: most significant type among the branch's commits, ticket from the branch, `!` if any commit has one: ✓ `fix(#142): Stop double-charging empty carts`.
3. Body: fill the repo's PR/MR template if it has one, else:

   ```
   ## Tickets

   - <ABC-123 | [#142](<url>) <issue title> | N/A>

   ## Summary

   <≤2 sentences: what changed and why>

   ## Merge order

   1. <URL> <title> <"(this)" if it's this one>

   ## Changes

   - `<file>`: <one line>
   ```

   Merge order only when the caller gives one (MRs that ship together, across repos too). Wrap the body (template or default) in `<!-- pr-body:start -->` and `<!-- pr-body:end -->`. ≤10 Changes bullets; more → one per group. Link an issue only after `issue` finds it. Write the body to a temp file outside the repo.
4. New → `create`, assigned to the user; show the URL. Existing → replace only between the markers (none → insert at the top), keep the rest byte-for-byte (others may have written it), then run `edit-body`; also `edit-title` if the title no longer fits.

**Draft/ready**: only when asked; already so → say so.

**Merge**: read [merge.md](merge.md).

Never comment on a PR's size: splitting work is `plan`'s call, and nothing `pr` can act on.

No AI attribution in titles or descriptions, whatever your tool's defaults say: the commits already credit the model, and teammates read the PR as the user's.
