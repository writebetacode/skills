# Commit

`commit` makes one commit from what you've staged, or, when nothing is staged, from what the session just changed. The message is a conventional commit tagged with the ticket from your branch name, its body says why, and it ends with a line crediting the model. You can run it yourself, and other skills commit through it: `build`, for the fixes it makes while landing a pull request, and `review`, for those it makes to your own change. The commit itself is made by `wbc`, which also makes `build`'s task commits and `release`'s, so every commit the skills make reads the same way.

## Why it exists

A history that says what changed repeats the diff and tells the next reader nothing. The why is the part worth writing, and it's the part that gets skipped by hand.

The conventions do more than look tidy. The type and the breaking mark are what `release` reads to work out the next version and sort the changelog, and the ticket ties each commit back to the work it was for.

## The model writes, `wbc` holds the format

The model decides what goes in and writes the summary and the whys. `wbc` puts in the ticket and the credit line, refuses a message that breaks the format, saying what to fix, and makes the commit. The format used to be prose the model carried out, so every commit cost the words to explain what comes out the same each time. A generic commit recipe was the other option, but it drops the ticket, the why and the credit line.

## What goes in

What you staged is committed exactly as staged, with nothing added.

With nothing staged, it stages the files this session changed, by name, and tells you which, because "commit this" right after some edits means those edits. Changes the session didn't make stay out and are named, so you know they're still waiting. A file holding both goes in whole, named as carrying changes the session didn't make, so nothing you asked for is dropped. If the session changed nothing, it says so and stops. Stopping to ask you to stage was the other option, but that only sent you off to stage what you'd just asked it to commit, and agents staged it themselves before the skill loaded anyway.

## The message

The subject reads `<type>(<ticket>): <Summary>`, 80 characters at most, with the summary starting on a capital. The ticket comes from the branch name, only from its start or right after its type: `feat/abc-123-login-lockout` gives `ABC-123`, `feat/123-login-lockout` and `feat-123` give `#123`, and `fix/login-timeout` gives none, so the ticket part is left out. Any 2 to 10 letters, a dash and digits count as a key, since 10 letters is Jira's own limit and some teams use five-letter keys; that means `fix/login-142` gives `LOGIN-142`, and a name like `fix/http-500-retries` reads as a ticket too. A leading word that's a commit type, like `feat`, stays the type, so `feat-123` never becomes `FEAT-123`. One shared command reads it, the same one `pr`, `ticket` and `review` use, so a branch gives every skill the same ticket. Written out in each skill, the rule read differently from one model to the next. A skill calling `commit` can hand over its own subject and bullets, which are used as given.

The body holds at most five short bullets, each saying why, never what, since the diff already shows what. Not "Add retry to fetchOrders", but "Survive the payment API's 502s mid-deploy".

A change to a skill, agent or prompt counts as code, so it's a `feat` or `fix`, never `docs`. It changes what an agent does, and a `docs` commit wouldn't call for a release.

A commit is marked breaking, with `!` and a bullet saying what breaks, only when it removes or renames something the last release has. Nobody relies yet on something no release has, and a breaking mark is what makes `release` bump the major version.

## Credit

Each commit ends with one line crediting the model: its name, its effort level when that's known, and the date, with no email address and nothing after it.

A vendor's email on that line once credited that vendor even on commits other models wrote. You want commit credit to stay yours on GitHub and GitLab, while the history still records which model did the work, at what effort and when. Your own email was the other option, but labelling a model with your address is misleading and adds nothing the commit's author doesn't already show.

Because it's your rule, this line replaces any credit or attribution line the harness's own instructions ask for. Release commits carry the same line. Since `wbc` writes it, a line the harness asks for has no way in.

## Hooks

When a hook fails a commit, `commit` shows the hook's output. Files it staged itself, and the hook rewrote, are taken in and tried once more; refused again, they're unstaged, so a fix joins the next commit. What you staged yourself is never restaged: it stops there, since restaging a partly staged file would add hunks nobody staged.

## What it leaves out

- Choosing among changes the session didn't make.
- Pushing.
- An email address on the model's credit line.
