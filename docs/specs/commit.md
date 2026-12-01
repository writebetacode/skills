# Commit

`commit` turns what you've staged, or what the session just changed when nothing is staged, into a conventional commit whose message says why, tagged with the ticket from your branch name. You can run it yourself, and `build` commits through it.

## Why

A history that says what changed repeats the diff and tells the next reader nothing. The why is the part worth writing, and the part that gets skipped by hand.

## Behaviour

- When you've staged something, it commits only that and adds nothing to it.
- With nothing staged, it stages the files this session changed, by path, and says which. Changes the session didn't make stay out, and it names them. A file that holds both goes in whole, and it says that file carries changes it didn't make. If the session changed nothing, it says so and stops.
- The subject reads `<type>(<ticket>): <Summary>`, 80 characters at most, the summary starting with a capital.
- The ticket comes from the branch name, at its start or right after its type. With none, the subject has no ticket.
- The body is up to five short bullets saying why the change was made.
- A change to a skill, agent or prompt counts as code: `feat` or `fix`, never `docs`.
- A commit is marked breaking, with `!` and a bullet saying what breaks, only when it removes or renames something the last release has.
- Each commit ends with one co-author line naming the model, its effort level and the date, and no other trailer.
- When a hook fails the commit, it shows the hook's output and each file the hook rewrote. It never skips hooks. If you staged the files, it stops there and never restages. If it staged them itself and the hook rewrote them, it stages them again and tries once more. If that fails too, or the hook rewrote nothing, it unstages them and stops, so a fix you make next is in the next commit.

## Sketch

```text
fix(ABC-123): Retry orders the payment API drops

- Survive the payment API's 502s mid-deploy

Co-Authored-By: <model> (<effort> effort, <date>) <noreply@anthropic.com>
```

## Decisions

- **With nothing staged, it stages the session's own changes**: Why: "commit this" right after Claude's edits means those edits, and Claude was already staging them before the skill loaded, so the skill owns it and it happens the same way every time. Not everything in the tree: a change the session didn't make may not be meant for this commit. A file with both still goes in whole, named, since leaving it out would drop what you asked to commit, and whole files are what a hook retry counts on. Not stopping, as it used to: that only sent you off to stage what you'd just asked for.
- **Bullets say why, never what**: Why: the diff already shows what changed.
- **Skill, agent and prompt changes are code**: Why: they change what an agent does, and a `docs` commit wouldn't call for a release.
- **Breaking only against the last release**: Why: nobody relies yet on something no release has.
- **The co-author line keeps its email**: Why: it's what lets GitHub and GitLab show Claude as a co-author.
- **A failed hook stops it, with no restaging of what you staged**: Why: hooks are the repo's rules, and restaging a partly staged file would add changes nobody staged. Files staged whole are safe to stage again, so once a hook has rewritten them `commit` does that for the ones it staged itself, as `build` does for the ones it staged. What it staged and couldn't commit it unstages, so the next commit doesn't take them for your own choice and leave a later fix out.

## Out of scope

- Choosing among changes the session didn't make, and pushing.
- Stopping with nothing staged when the session has changes of its own.
