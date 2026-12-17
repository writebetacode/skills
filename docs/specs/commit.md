# Commit

`commit` turns what you've staged, or what the session just changed when nothing is staged, into a conventional commit explaining why, tagged with the branch's ticket. You can run it yourself, and `build` and `release` commit through it.

## Why

A history that says what changed repeats the diff and tells the next reader nothing. The why is the part worth writing, and the part that gets skipped by hand. The model already stages and commits carefully on its own, so the skill holds only your conventions.

## What

One commit, written your way: a ticket-scoped subject, why-only bullets and a model trailer that keeps commit credit yours.

## Decisions

- **Only your conventions**: Why: the model and Claude Code's own git guidance already stage by path, never skip hooks and never amend; repeating them cost words on every commit. Not a ten-line version like Anthropic's: it drops the ticket, the why and the trailer.
- **With nothing staged, it stages the session's own changes**: Why: "commit this" right after edits means those edits. Untouched changes stay out; a mixed file goes in whole, named.
- **Bullets say why, never what**: Why: the diff already shows what changed.
- **Skill, agent and prompt changes are code**: Why: they change what an agent does, and a `docs` commit wouldn't call for a release.
- **Breaking only against the last release**: Why: nobody relies yet on something no release has.
- **No email on the model's co-author line**: Why: a vendor email credited the vendor even on commits other models wrote, and you want credit to stay yours while history still records the model, effort level and date. Release commits go through `commit` too, so they carry the same line.
- **A failed hook never restages what you staged**: Why: restaging a partly staged file adds hunks nobody staged.

## Acceptance criteria

- On `feat/abc-123-login-lockout`, "commit this" gives a subject like `feat(ABC-123): Lock out logins after five failed attempts`, at most 80 characters.
- The body has at most five bullets, each saying why.
- The commit ends with one `Co-Authored-By: <model> (<effort> effort, <date>)` line, with no email and no other trailer.
- A change that removes or renames something the last release has gets `!` and a bullet saying what breaks.
- What you staged is committed as staged; with nothing staged, only the session's own files go in, named.

## Out of scope

- Choosing among changes the session didn't make, and pushing.
- Vendor email addresses in model `Co-Authored-By` trailers.
