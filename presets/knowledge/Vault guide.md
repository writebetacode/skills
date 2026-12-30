This vault is where the skills and you keep what's worth knowing about your work: plans, research, reviews, to-dos, ideas and a note for each day, plus a short hub for each repo, feature, topic and person. This guide is for you: it says how the vault works.

To have it work differently, write what you want under Your rules, at the end. Agents follow that over what the skills say, and it's the only part of this guide they read. The rest is the plugin's: `/wbc:setup` brings it up to date, moving any line you've added there under Your rules. Where each kind of note lives is the one part no rule changes.

## Kinds of note

Hubs say what's true now. Records say what happened, and stop changing once their work is done. An idea says what might be, and changes no hub. A history says what a hub used to, never what's true.

| Kind | Folder | Template | What it is |
| --- | --- | --- | --- |
| `repo` | `repos/` | `templates/repo.md` | A hub for one repo |
| `feature` | `features/` | `templates/feature.md` | A hub for one piece of work tracked by a ticket: that ticket's parent when it has one, else the ticket itself. Named for that ticket's key and title. Work with no ticket has no feature hub, and hangs on its repos' hubs |
| `topic` | `topics/` | `templates/topic.md` | A hub for a part of the system, a service, an environment or a tool |
| `person` | `people/` | `templates/person.md` | A hub for someone you work with, holding only work facts drawn from records: never an opinion, anything about performance, or anything personal |
| `todo` | `todos/` | `templates/todo.md` | Something you want to tackle later: a longer-term task, improvement or follow-up, kept separate from `daily` |
| `day` | `daily/<YYYY>/<MM>/` | `templates/day.md` | One day: its standup and EOD, and the records that link to it |
| `plan` | `plans/<name>/`, or `ideas/<idea>/<name>/` when you ask for it there | `templates/plan.md` | A plan's own note, beside its working files |
| `research` | `research/<name>/`, or beside an idea's docs | `templates/research.md` | A research run's own note, beside its working files |
| `idea` | `ideas/<name>/` | `templates/idea.md` | Something you might build someday: its own note, beside your docs about it, which aren't notes. Its status is `exploring`, `building` or `dropped`. It needs no hub and changes none, and a to-do or record about it links to it in `about` instead. Agents never delete one; you may, folder and all |
| `review` | `reviews/<repo>/active/` | `templates/review.md` | A review of one pull request, moved to `merged/` or `closed/` beside `active/` when it's done |
| `history` | `history/` | `templates/history.md` | What one hub used to say: each line that left it, word for word, under the day it left. Agents only ever add to it, and a lookup shows it only when it's asked for |

A finished plan moves to `plans/completed/<date>-<name>/` (one in an idea's folder stays there), and a day's note to `daily/past-years/<YYYY>/<MM>/` once its year is over, so `daily/` holds only this year and `past-years/`. The lists in a day's note and a hub come from `bases/Day.base` and `bases/Hub.base`. A plan or research folder's other files (its request, status, tickets, tasks and findings) are the skills' working files, not notes: they keep the names and formats the skills read. An idea's other files, plans and research kept there aside, are your docs about it, not notes, and no skill reformats them.

## Properties

Each template starts a note with the properties its kind uses:

- `type`: its kind, from the table.
- `status`: where it stands. A to-do is `open` or `done`, a plan `active` or `completed`, research `current` or `replaced`, a review `active`, `merged` or `closed`, and an idea `exploring`, `building` or `dropped`. A hub has none, unless a tidy found it repeats another hub and marked it `replaced`.
- `repos`: links to the hubs of the repos it touches.
- `tickets`: the full links of its tickets.
- `day`: links to the days it was worked on.
- `about`: links to the feature, topic and person hubs it's about, or to the idea it's about. A history links to its hub.
- `aliases`: other names a hub goes by, so it's found under any of them.
- `created` and `updated`: dates, as `YYYY-MM-DD`.
- `verified`: when a tidy last checked its claims about code.
- `condensed`: when a hub that had grown long was last cut down.
- `origin` on a repo hub: its remote's URL. `cli` on an AI tool's hub: the command it's run by. `reviewed_at` on a review: the commit it reviewed.

A link in a property is quoted, as in `about: ["[[checkout]]"]`, and counts as a link everywhere: in backlinks, the graph and the lists. A review's verdict is the `Status:` line in its text, never its `status` property.

## Names and links

- No two notes share a name, whatever the case, so a link by name finds its note wherever it moves. Link by name, as in `[[checkout]]` or a feature hub's whole name, key and title, never by path.
- A name holds none of `/ \ : # ^ | [ ] * " < > ?`, since links can't: each becomes a space. A GitHub or GitLab issue's key is `<repo>-<number>`.
- A pull request, ticket or thread is always a full link, never a bare `#142`.
- A claim about code names its repo, files and names, never line numbers, which drift as the code changes.
- Every record links to its day, and every note but a hub, a day or an idea links to at least one hub. A to-do or record about an idea links to the idea instead, which counts as its hub. A day's links come from the notes that link to it.

## Tags

Use few, since `type` and `status` already say what a note is, and give each one spelling: `checkout`, never `Checkout` in one note and `check-out` in another.

## Style

Plain, friendly sentences, as you'd say them to a teammate. Each note opens with a sentence or two on what it is; a day's template holds its own. A hub stays short: each claim under `## Now` is one line that links the record it came from, with its date. What it no longer says moves to its history, so a hub is cut down without losing anything.

## Where agents write

Agents add to and correct what they wrote, anywhere above `## My notes`. Everything under `## My notes` is yours, and agents never write there. In a note you wrote, an agent adds a link or a line and never deletes or rewords yours. In a day's note, agents write only the standup and the EOD.

Agents never delete a note. A finished review or plan moves aside, and research that newer research replaces says so and links to it. An idea is the one note you might delete yourself, folder and all, once you drop it; a tidy then points out anything still linking to it.

## How fresh a note is

A lookup hands a note's claims over as leads, never facts: whatever work relies on gets checked against the code, whatever a note says. Other claims show their date, so you can judge them. A tidy checks each hub not verified in 90 days: a claim about code holds while its files haven't changed since the `verified` date, and once every one holds, `verified` moves forward.

## Secrets

Never in a note. Name a token, password or key and say where it's kept, never its value.

## Your rules
