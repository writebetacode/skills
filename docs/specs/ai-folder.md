# The .ai folder

Without a knowledge vault, skills keep the files they make for you (plans, research findings, reviews) in one gitignored `.ai/` folder in each repo's main checkout, so you always know where to look and removing a worktree loses nothing. With a vault, those files go there instead.

## Why

A repo can have a main checkout and many worktrees. Files kept in a worktree vanish with it, unseen by other sessions, so a plan written in one couldn't be built from another.

## What

`plan` keeps each plan in `.ai/plan/<name>/`, `research` its findings in `.ai/research/<name>/`, and `review` one file per pull request under `.ai/reviews/`, in `active/`, then `merged/` or `closed/`. Only specs leave `.ai/`, when `build` commits them.

## Behaviour

- From any worktree, files land in the main checkout's `.ai/`; a removed Claude Code worktree's folder still maps to its repo.
- With a vault set, new files go to the vault. A repo whose `.ai/` still holds records stops the skill needing them, which says `/wbc:setup` moves them in.
- A submodule gets its own `.ai/`; a bare repo's worktree, or a repo whose git folder lives elsewhere, keeps it in its own top folder; outside a repo, in the folder itself.
- Skills refuse to write `.ai/` in a git folder, saying why.
- The first write adds `.ai/.gitignore` holding `*`; a lookup creates nothing.
- In a worktree session, where Claude Code refuses file tools in the main checkout, skills write there with shell commands; refused too, the skill says it can't reach the main checkout and stops.
- `main-checkout.sh [path]` prints a folder's main checkout, `ai-dir.sh [--write] <area> [path]` its `.ai/<area>/` folder, and `record-dir.sh [--write] <area> [path]`, the one skills ask, the vault's folder when one is set, else `ai-dir.sh`'s.

## Sketch

```text
~/code/shop/.ai/
  .gitignore                  *
  plan/empty-cart-total/      request.md, status.md, specs/, research/, tickets/, tasks/
  research/flaky-cart-test/   findings.md
  reviews/active/shop-142.md
  reviews/merged/shop-131.md
```

## Decisions

- **`.ai/` lives in the main checkout, even when only a shell can reach it**: Why: one place per repo, and worktrees take their copies with them.
- **Only a write adds the ignore file**: Why: a lookup must leave the repo as it was.
- **A bare repo falls back to its own checkout, and outside a repo `.ai/` goes in the folder itself**: Why: there's no main checkout, `.ai/` must never land in a git folder, and skills work in folders that aren't repos too.
- **A done review is moved, never deleted**: Why: it's the only record of what was raised and why.
- **Nothing under `.claude/` or `.git/`**: Why: Claude Code protects them, so every write prompts or is denied.
- **Only specs leave `.ai/`**: Why: a spec is the team's record; plans, findings and reviews are your working files.
- **Reviews laid out as the vault lays them out**: Why: turning the vault on or off moves each file one for one.
- **Files left in `.ai/` stop a skill once there's a vault**: Why: carrying on would start a second copy.
- **One script says where files go**: Why: whether there's a vault is decided in one place.

## Out of scope

- Throwaway worktrees for reviews and research, where a repo keeps its specs, and the vault's layout.
- Review files from before reviews had `active/`, `merged/` and `closed/`.

## Questions

- Over 600 words before. Cut it? → Yes, with the lean-skills request.
