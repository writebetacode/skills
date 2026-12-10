EOD, always in this format: every section, in this order, an empty one holding `- None`.

```
### Done

- <thing done or decided: past tense, ≤15 words>

### Still to do

- <what's left, ≤15 words>

### Blockers

- <what's stuck, and who or what it waits on>
```

1. With a vault, first `<this skill's base directory>/../../bin/vault-find.sh --day <YYYY-MM-DD>`: the records it lists (not to-dos) were that day's work. Then `<this skill's base directory>/sessions.sh <YYYY-MM-DD>`: each Claude Code and Antigravity CLI session that day, by start time (folder, branch or model, title, PRs, skills run, the user's prompts, last reply), then the user's commits that day across session repos, active repos and the current checkout even on days with no sessions. Plus each source's activity that day. Leave out daily's own runs.
2. Done:
   - One bullet per thing done or decided, not per session, prompt or source; merge what several say about the same thing. Commits say what shipped; prompts only what was asked.
   - The repo when there's more than one; PR and ticket numbers when known.
   - Dead ends and chit-chat → left out. No secrets, paths or code, in any section.
   - ✗ `- Ran the build skill on .ai/plan/empty-cart-total; the review found 0 issues`
   - ✓ `- Fixed the empty-cart total in shop ([PR #142](https://github.com/acme/shop/pull/142))`
3. Still to do: each Today item of that day's standup (its note's `Standup` section) no Done bullet covers; then work started and not finished, saying what's left.
4. Blockers: what the day's work now waits on someone or something else for (a PR opened and waiting on review, a question asked and unanswered), and the standup's Blockers nothing cleared.
5. Where: as asked; else the day's note, per SKILL.md's Notes, as `EOD`; else the terminal.
6. Reply: the EOD; written to a file → its path too.
