# Commit

`commit` turns what you've staged, or what the session just changed when nothing is staged, into a conventional commit explaining why, tagged with the branch's ticket. You can run it yourself, and `build` commits through it.

## Why

A history that says what changed repeats the diff and tells the next reader nothing. The why is the part worth writing, and the part that gets skipped by hand.

## Behaviour

- When you've staged something, it commits only that and adds nothing.
- With nothing staged, it stages the files this session changed, by path, and says which. Other changes stay out, named. A file holding both goes in whole, named as carrying changes the session didn't make. If the session changed nothing, it says so and stops.
- The subject reads `<type>(<ticket>): <Summary>`, 80 characters at most, starting the summary with a capital. The ticket comes from the branch name, at its start or right after its type; with none, it's omitted.
- The body holds up to five short bullets saying why the change was made.
- A change to a skill, agent or prompt counts as code: `feat` or `fix`, never `docs`.
- A commit is marked breaking, with `!` and a bullet saying what breaks, only when it removes or renames something the last release has.
- Each commit ends with one co-author line naming the model, its effort level when known, and the date, with no email address and no other trailer.
- When a hook fails the commit, it shows the hook's output and each file the hook rewrote, and never skips hooks. If you staged the files, it stops and never restages. If it staged them itself and the hook rewrote them, it stages them again and tries once more; if that fails or nothing was rewritten, it unstages them and stops.

## Sketch

```text
fix(ABC-123): Retry orders the payment API drops

- Survive the payment API's 502s mid-deploy

Co-Authored-By: <model> (<effort> effort, <date>)
```

## Decisions

- **With nothing staged, it stages the session's own changes**: Why: "commit this" right after edits means those edits, and agents staged them before the skill loaded anyway, so the skill owns it consistently. Untouched changes stay out; a mixed file goes in whole, named, so nothing asked for is dropped and hook retries stay safe. Not stopping: that only sent you off to stage what you just asked for.
- **Bullets say why, never what**: Why: the diff already shows what changed.
- **Skill, agent and prompt changes are code**: Why: they change what an agent does, and a `docs` commit wouldn't call for a release.
- **Breaking only against the last release**: Why: nobody relies yet on something no release has.
- **No email on the model's co-author line**: Why: a vendor email like `noreply@anthropic.com` credited Anthropic even on commits written by other models, and you want commit credit to stay yours while git history still records the model, effort level and date. Not your own git email: labeling a model with your address is misleading and adds nothing hosts don't already show from the author.
- **A failed hook stops it, with no restaging of what you staged**: Why: hooks are the repo's rules, and restaging a partly staged file adds unstaged hunks. Whole files `commit` staged itself are safe to restage once after a hook rewrite, and are unstaged on failure so a later fix joins the next commit.

## Out of scope

- Choosing among changes the session didn't make, and pushing.
- Stopping with nothing staged when the session has changes of its own.
- Vendor email addresses in model `Co-Authored-By` trailers.
