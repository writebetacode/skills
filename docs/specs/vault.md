# Vault

`vault` is the skill that saves to your knowledge vault and looks things up in it, for every other skill and for any session with no skill running. It files each note where its kind lives, links it to its day and to the hubs it's about, and keeps those hubs saying what's true now. It also keeps your to-dos and ideas, and when you ask, it looks the whole vault over and tidies it.

You can ask it directly: "save this in the vault", "add a to-do", "what to-dos do I have", "that's done", "save this as an idea", "tidy the vault". Claude also starts it on its own whenever something worth keeping comes up. `plan`, `research`, `review` and `build` hand it the records they write, and `plan`, `research` and `review` ask it what the vault already knows before they read any code. `setup` builds the vault and tells every session where it is. What the vault holds and how it's laid out belongs to the knowledge vault's own spec, and the shared scripts do the file work underneath.

## Why it exists

Most of what a session works out (a bug's cause, why a choice was made, how two parts of the system fit) ends with the session unless something keeps it. Without one skill for it, each skill that keeps records would carry its own copy of the vault's rules, and copies drift: one links a record to its hub, another forgets. A plain session, with no skill running, would have no way to keep anything at all. The fallback is rules pasted into `CLAUDE.md`, which load into every session whether it saves anything or not.

So there's one skill, and Claude can start it, unlike `setup`, because it's how every agent saves. The rules live in one place, every session can reach them, and they load only when something is saved or looked up. The cost is its description, which sits in every session's context, so it's kept short.

## Saving

A save needs no go from you. Agents never delete a note or change your words, so a save you didn't want costs you one note to delete, while asking every time would let most of what's learned end with the session.

Worth keeping means later work would rest on it: a cause, a decision, how something works. A fact read straight off one file isn't, since anyone can read it again, and a vault full of one-line facts hides the notes that matter. Anything you ask it to keep is worth keeping.

A record another skill wrote, like a plan or a review, becomes a note where its kind lives, under a name no other note has, linked to the day it was worked on and to the hubs of what it's about. Something worth keeping that isn't a record gets no note of its own: its facts go straight onto the hubs they change, each linked to the day it was learned. That keeps the vault to hubs, which say what's true now, and records, which say what happened.

Before making a hub, it looks for one under any name the thing goes by, so one thing doesn't end up with two. A hub a tidy marked as repeating another leads it to the one that stayed. Each fact that changes what a hub says becomes one dated line linking where it came from. An event isn't such a fact: a PR merged or a version released is already on your host, and changes nothing the hub says. Lines like that kept coming back while only the vault's own rules ruled them out, so the save says it where the line is written. A line the fact overturns is corrected in place, unless you wrote that line: then yours stays, and the correction goes below it.

Every save checks that its links lead somewhere and that the note hangs on at least one hub, so nothing sits where no lookup would find it. A link that leads nowhere is pointed at the note it clearly meant. Failing that, in a record this save just made, it gets a hub for what it names; in an older note, it asks you first, since the link may point at an idea you deleted on purpose. It replies in a line: where the record is, which hubs changed, and any link still unresolved.

Nothing it writes into a note is ever run by the shell on the way there, since claims often quote code in backticks.

The parts of a save that are the same every time run as one script call: today's day note made and linked, the note's `updated` date, and a plan's, research's or idea's list of its own files. By hand, or as a call of its own, a step got skipped now and then, and file names with spaces broke their links. The list rewrites only links to the folder's own files, so a link you add there, like one to a design doc elsewhere, stays.

## Looking things up

A lookup finds the hubs for each name it's asked about, then the records they link that bear on the question, and hands back each one's path, what it says and its date, hubs first. These are leads, not facts: a note can go stale, so the caller checks against the code whatever it's going to rely on. A lookup says where to start, never where to stop. Called from another skill's step, it hands its list back and that skill goes on, both the lookup and the caller's vault line saying so: Haiku otherwise took the list for its whole reply and stopped a plan or a review there. A save called that way adds no reply of its own, for the same reason: its one line had become a plan's last word.

A lookup never checks whether a hub's claims still hold, and never marks a hub as checked. Callers already check what they rely on, and checking on every lookup cost a fetch and a log per hub on every run. Checking is the tidy's job.

Answering a question from what the vault holds is `research`'s job; `vault` only hands over what's there. A skill that already has `vault`'s rules loaded in its session follows them again rather than loading them a second time, since each reload costs the same words for nothing. It still reads the file they name for the step at hand: a plan that saved from memory of a lookup skipped every step of the save.

## To-dos and ideas

A to-do is something you want to tackle later: a longer-term task, improvement or follow-up. Each is a note of its own, in your words, open until you say it's done. To-dos stay out of `daily`'s standup, which is about today. Dropping them was considered, since one of the maintainer's vaults held none, and turned down: they're used at work.

An idea is something you might build someday. It gets a folder of its own, its note in your words, and beside it any docs you ask to keep with it. It starts out as exploring, and moves to building or dropped when you say so. Every day you work on an idea or its docs shows up on that day's note.

Before adding a to-do or an idea, it looks for one that already says the same, and points you to that one instead of making a second.

An idea says what might be, not what's true, so it changes no hub and no hub links to it. That's what lets you delete a dropped idea, folder and all, without leaving a hub pointing at nothing. A to-do or record about an idea links to the idea instead. Agents never delete one: asked to, `vault` tells you it's yours to delete. An idea's docs are linked from its note by where they sit, never by name, since two ideas' docs can share a name. A vault built before ideas existed has no place for them yet, so `vault` saves none there and says a `setup` rerun adds it.

## Tidying

`/wbc:vault tidy` runs only when you ask, because it reads the whole vault and can change many notes. It's the only thing that cleans the vault, and it costs nothing until you ask, so it stayed even though it's rarely run.

It looks for links that lead nowhere, notes with no links in or out, two hubs for the same thing, a tag spelled two ways, hubs whose claims about code haven't been checked in 90 days, and hub lines a newer record contradicts. It fixes what agents wrote. Before each change to a line of yours it asks you, and a note with no My notes section counts as all yours. It never writes in My notes.

When two hubs cover the same thing, you pick which stays. The other's lines join it, and the other is marked as replaced and points to it, never deleted. A link that leads nowhere, and clearly meant no other note, gets one question however many notes hold it: does what it names need a hub, or was it deleted? Deleted, the link becomes plain text, so each note still says what it was about and the next tidy doesn't ask again.

A claim about code holds while its files haven't changed since the hub was last checked. Where they have, the tidy reads the code and corrects the claim, or says it couldn't check. The hub is marked as checked only once every claim about code on it holds, since one date covers the whole note. A hub grown long loses the agents' lines about what happened, which its records already hold.

## What it always keeps to

- It never deletes a note.
- It never writes in a note's My notes section, and never deletes or rewords your words.
- It changes a note a line or a property at a time, never rewriting it whole, so nothing you or another session wrote in the meantime is lost.
- A secret goes in only by its name and where it's kept, never its value.
- A person's hub holds only work facts drawn from records: never an opinion, anything about performance, or anything personal.
- With no vault set, or one it can't reach, it stops and writes nowhere else, pointing you to `/wbc:setup` or saying what's wrong. A save written anywhere else would be lost from view.
- It follows the guide at the vault's root, which you can change. Where each kind of note lives is the one part that stays the plugin's.

## What it leaves out

It works only with the knowledge vault. A code index that could find every caller of a name across repos is on hold; if one comes, it joins through `vault`, so no other skill has to change.
