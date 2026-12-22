Each tool they use gets a `topic` hub saying how to reach it, read only when it's used, and a line pointing there.

1. Start from the tools already named in the instructions, the lines to add to them and each repo's `CLAUDE.md` and `CLAUDE.local.md`, and step 4's Debug tools lines, never asking about them again; then, unless an `other:` file has `## Tools`, ask which others they use (logs, traces, databases, chat, trackers, anything else).
2. Per tool, the best way in from what's here, checked with one read-only call; fails → what failed and the fix. Environment variables by name, never printing values.
3. Its hub, a fact a line: how agents reach it; logging in, and expired logins; secrets by name and where they're kept; what it holds and how to query it well; step 2's check.
4. Its pointer: a line already there for it (a repo's `CLAUDE.local.md`, `## Tools`), its facts moved to the hub and its rules kept word for word, since a session may never open the hub; else a line under the repo's `## Debug tools` in `CLAUDE.local.md` when it serves one repo, else `## Tools`. Never edit a repo's `CLAUDE.md`: copy its facts to the hub; point from `CLAUDE.local.md`.
   - ✓ `- Errors: Sentry. How to reach it is in its vault hub, [[Sentry]]; read that before using it. Never resolve or mute an issue.`

Written at SKILL.md step 9: each hub through the `vault` skill, save (its facts and the repos it serves, as its `topic` hub), then, once that hub holds what a replaced line said, its pointer, written as at step 9.2, naming the hub `vault` replied with; refused → its lines to paste. No vault set → neither; say so.
