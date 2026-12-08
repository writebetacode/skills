Drafting in fresh subagents: a large PR, or a session that already read or wrote the review file.

- A large PR → split its changed files into areas (a directory or feature each) and draft each in a fresh subagent, all in one message, since one context can't hold every area well. What crosses areas, and breakage in related repos, stays yours.
- This session already read or wrote the file → it drafts nothing, since the old findings would steer it: one fresh subagent for the whole diff, or for a large PR one per area plus one, given the whole diff, for what crosses areas and breaks related repos.
- Each gets none of the file's findings and a diff of only its files, briefed: `Invoke the wbc:review skill for a local review of <paths> in <worktree>, diff in <temp diff file>, against <ticket, description and spec temp paths, plus the feature hub and research notes step 1 read>; ACs: <names>; related repos read: <worktree paths>.`
- Check each candidate it returns against the code yourself; those that hold go to step 4, then step 6 verifies them with the rest.
